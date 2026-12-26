import {
  EDICT_CALLER,
  EDICT_WHITESPACE,
  EDICT_WIRE_INTEGER,
  EDICT_WIRE_INTEGER_PREFIX,
  EDICT_FIXED_BYTES,
  EDICT_NUMERIC_PREFIX,
  EDICT_UNKNOWN_TYPE
} from '../constant/edict.ts';
import type { EdictDocument, EdictNode, EdictSymbol, EdictType } from '../model/edict.ts';
import { child, children, fieldName, terminals, unquote } from '../language/edict/parser.ts';
import nativeCallTypes from '../constant/edict-native-call-types.json' with { type: 'json' };
import nativeTypes from '../constant/edict-native-types.json' with { type: 'json' };
import nativeNamedTypes from '../constant/edict-native-named-types.json' with { type: 'json' };
import { edictExpressionNode, edictRecordValues, edictValueNode } from './edict-record.ts';
import { parseEdictWire, readEdictWireStruct } from './edict-wire.ts';
import type { EdictWireShape, EdictWireStruct } from '../model/edict-interface.ts';
import { edictFunctions, edictPdpFunctions } from './edict-functions.ts';
import { EDICT_ABI_MODULES, EDICT_NATIVE_MODULES } from '../constant/edict-wire.ts';

export function edictTypeName(type: EdictType): string {
  if (type.kind === 'List') return `List<${edictTypeName(type.element ?? EDICT_UNKNOWN_TYPE)}>`;
  if (type.kind === 'Map') return `Map<Text, ${edictTypeName(type.element ?? EDICT_UNKNOWN_TYPE)}>`;
  if (type.kind === 'Optional') return `${edictTypeName(type.element ?? EDICT_UNKNOWN_TYPE)}?`;

  return type.kind;
}

export function edictSourceType(source: string, document: EdictDocument, symbols: EdictSymbol[]): EdictType {
  const node = edictExpressionNode(source);

  return node
    ? edictExpressionType(node, Object.fromEntries(symbols.map((symbol) => [symbol.name, symbol.type])), document)
    : EDICT_UNKNOWN_TYPE;
}

export function edictTypesMatch(expected: EdictType, actual: EdictType): boolean {
  if (expected.kind === 'Unknown' || actual.kind === 'Unknown') return true;
  if (expected.kind === 'Number' && actual.kind === 'Integer') return true;
  if (expected.kind === 'Optional')
    return (
      actual.kind === 'Null' ||
      edictTypesMatch(expected.element!, actual.kind === 'Optional' ? actual.element! : actual)
    );
  if (expected.kind !== actual.kind) return false;
  if (expected.element) return Boolean(actual.element && edictTypesMatch(expected.element, actual.element));
  if (expected.fields)
    return Boolean(
      actual.fields &&
        Object.keys(expected.fields).length === Object.keys(actual.fields).length &&
        Object.entries(expected.fields).every(
          ([name, type]) => actual.fields?.[name] && edictTypesMatch(type, actual.fields[name])
        )
    );

  return true;
}

export function edictNamedTypes(document: EdictDocument): Record<string, EdictType> {
  const provided = (nativeNamedTypes as Record<string, Record<string, EdictType>>)[document.intent] ?? {};
  const transaction = (nativeCallTypes as Record<string, Record<string, EdictType>>)[document.intent]?.transaction;

  return document.declarations.some((item) => item.kind === 'extensionDeclaration') && transaction
    ? { Transaction: transaction }
    : provided;
}

export function edictType(annotation: string, document: EdictDocument, depth = 0): EdictType {
  if (depth > 32) return EDICT_UNKNOWN_TYPE;

  annotation = annotation.replaceAll(EDICT_WHITESPACE, '');

  if (annotation.endsWith('?'))
    return { kind: 'Optional', element: edictType(annotation.slice(0, -1), document, depth + 1) };
  if (annotation.startsWith('List<'))
    return { kind: 'List', element: edictType(annotation.slice(5, -1), document, depth + 1) };
  if (annotation.startsWith('Map<Text,'))
    return { kind: 'Map', element: edictType(annotation.slice(9, -1), document, depth + 1) };
  if (['Integer', 'Number', 'Text', 'Boolean', 'Bytes', 'Time', 'Duration', 'Approver', 'Null'].includes(annotation))
    return { kind: annotation };

  const provided = edictNamedTypes(document)[annotation];

  if (provided) return provided;

  const struct = document.declarations.find(
    (item) => item.kind === 'dataStructDeclaration' && item.name === annotation
  );

  if (struct)
    return {
      kind: 'Record',
      fields: Object.fromEntries(
        struct.fields.map((field) => [
          field.name,
          { ...edictType(field.type, document, depth + 1), defaultSource: field.defaultSource }
        ])
      )
    };

  const [name, method] = annotation.split('.');
  const native = document.declarations.find((item) => item.kind === 'extensionDeclaration' && item.name === name);
  const signature =
    native &&
    children(native.node, 'extensionItem')
      .map((item) => child(item, 'signatureDeclaration'))
      .find((item) => item && fieldName(child(item, 'memberName')?.text ?? '') === method);

  if (signature && native) {
    const structs = children(native.node, 'extensionItem').flatMap((item) => {
      const struct = child(item, 'structDeclaration');

      return struct ? [readEdictWireStruct(struct)] : [];
    });
    const properties = edictRecordValues(child(signature, 'recordLiteral'));
    const accounts = properties.accounts ? findListItems(properties.accounts) : [];

    return {
      kind: 'Record',
      fields: {
        ...(accounts.length
          ? {
              accounts: {
                kind: 'Record',
                fields: Object.fromEntries(
                  accounts.map((account) => [
                    account.name,
                    {
                      kind: 'Record',
                      fields: { address: { kind: 'Text' }, signer: { kind: 'Boolean' }, writable: { kind: 'Boolean' } }
                    }
                  ])
                )
              }
            }
          : {}),
        ...Object.fromEntries(
          children(signature, 'wireParameter').map((parameter) => [
            fieldName(child(parameter, 'memberName')?.text ?? ''),
            edictWireType(child(parameter, 'wireType')?.text ?? '', structs)
          ])
        )
      }
    };
  }

  return EDICT_UNKNOWN_TYPE;
}

function findListItems(source: string): Array<{ name: string }> {
  const visit = (node: EdictNode | undefined): EdictNode | undefined =>
    node?.kind === 'listLiteral' ? node : node?.children.map(visit).find(Boolean);

  const list = visit(edictValueNode(source));

  return list
    ? children(list, 'expression').map((item) => ({ name: String(unquote(edictRecordValues(item).name ?? '""')) }))
    : [];
}

function wireShapeType(shape: EdictWireShape, structs: EdictWireStruct[], depth: number): EdictType {
  if (depth > 32) return EDICT_UNKNOWN_TYPE;

  let type: EdictType = EDICT_UNKNOWN_TYPE;
  const struct = structs.find((item) => item.name === shape.name);
  const genericContainer = (shape.name === 'Vec' || shape.name === 'Option') && shape.arguments.length === 1;

  if (genericContainer)
    type = {
      kind: shape.name === 'Vec' ? 'List' : 'Optional',
      element: wireShapeType(shape.arguments[0], structs, depth + 1)
    };
  else if (struct && !shape.arguments.length)
    type = {
      kind: 'Record',
      fields: Object.fromEntries(
        struct.fields.map((field) => [field.name, edictWireType(field.type, structs, depth + 1)])
      )
    };
  else if (EDICT_WIRE_INTEGER.test(shape.name)) {
    const signed = shape.name.startsWith('i');
    const bits = Number(shape.name.replace(EDICT_WIRE_INTEGER_PREFIX, '') || 256);

    if (bits > 0 && bits <= 256) {
      const bound = 1n << BigInt(signed ? bits - 1 : bits);

      type = { kind: 'Integer', minimum: signed ? (-bound).toString() : '0', maximum: (bound - 1n).toString() };
    }
  } else if (shape.name === 'bool') type = { kind: 'Boolean' };
  else if (shape.name === 'bytes' || EDICT_FIXED_BYTES.test(shape.name))
    type = {
      kind: 'Bytes',
      ...(EDICT_FIXED_BYTES.test(shape.name) ? { minimum: shape.name.slice(5), maximum: shape.name.slice(5) } : {})
    };
  else if (['address', 'string', 'symbol', 'pubkey', 'publicKey'].includes(shape.name)) type = { kind: 'Text' };

  for (const dimension of shape.dimensions)
    type = { kind: 'List', element: type, ...(dimension ? { minimum: dimension, maximum: dimension } : {}) };

  return shape.optional ? { kind: 'Optional', element: type } : type;
}

export function edictWireType(type: string, structs: EdictWireStruct[] = [], depth = 0): EdictType {
  const shape = parseEdictWire(type);

  return shape ? wireShapeType(shape, structs, depth) : EDICT_UNKNOWN_TYPE;
}

const grammarChildren = (node: EdictNode) =>
  node.children.filter((item) => item.kind !== 'token' && !['NL', 'comparisonOperator'].includes(item.kind));

export function edictExpressionType(
  node: EdictNode,
  scope: Record<string, EdictType>,
  document: EdictDocument,
  depth = 0
): EdictType {
  if (depth > 64) return EDICT_UNKNOWN_TYPE;

  const descend = (item: EdictNode, nested = scope) => edictExpressionType(item, nested, document, depth + 1);

  const nested = grammarChildren(node);

  if (node.kind === 'whenExpression') return { kind: 'Boolean' };
  if (['orExpression', 'andExpression', 'comparison'].includes(node.kind) && nested.length > 1)
    return { kind: 'Boolean' };

  if (['addition', 'multiplication'].includes(node.kind) && nested.length > 1) {
    const types = nested.map((item) => descend(item));
    const operator = terminals(node)[0]?.text;

    if (operator === '+' && types.every((type) => type.kind === 'Bytes')) return { kind: 'Bytes' };
    if (types.every((type) => type.kind === 'Time') && operator === '-') return { kind: 'Duration' };
    if (types.every((type) => type.kind === 'Duration')) return { kind: 'Duration' };
    if (types.some((type) => type.kind === 'Time') && types.some((type) => type.kind === 'Duration'))
      return { kind: 'Time' };

    return {
      kind:
        terminals(node).some((item) => item.text === '/') || types.some((item) => item.kind === 'Number')
          ? 'Number'
          : 'Integer'
    };
  }

  if (node.kind === 'unary' && terminals(node).some((item) => item.text === 'not')) return { kind: 'Boolean' };
  if (node.kind === 'recordLiteral')
    return {
      kind: 'Record',
      fields: Object.fromEntries(
        children(node, 'recordField').map((field) => [
          fieldName(terminals(field)[0]?.text ?? ''),
          descend(child(field, 'expression')!)
        ])
      )
    };
  if (node.kind === 'listLiteral')
    return {
      kind: 'List',
      element: children(node, 'expression')[0] ? descend(children(node, 'expression')[0]) : EDICT_UNKNOWN_TYPE
    };

  if (node.kind === 'primary') {
    if (nested.length) return descend(nested[0]);

    const token = terminals(node)[0]?.text ?? '';

    if (token.startsWith('b"')) return { kind: 'Bytes' };
    if (token.startsWith('"')) return { kind: 'Text' };
    if (EDICT_NUMERIC_PREFIX.test(token)) return { kind: token.includes('.') ? 'Number' : 'Integer' };
    if (['true', 'false'].includes(token)) return { kind: 'Boolean' };
    if (token === 'null') return { kind: 'Null' };

    return scope[token] ?? EDICT_UNKNOWN_TYPE;
  }
  if (node.kind === 'postfix') {
    const primary = child(node, 'primary');
    let type = primary ? descend(primary) : EDICT_UNKNOWN_TYPE;
    let member = '';

    for (const suffix of children(node, 'suffix')) {
      const field = child(suffix, 'memberName');

      if (field) {
        member = fieldName(field.text);
        type = (type.kind === 'Optional' ? type.element : type)?.fields?.[member] ?? EDICT_UNKNOWN_TYPE;

        continue;
      }
      if (terminals(suffix)[0]?.text === '[') {
        type =
          type.kind === 'Bytes'
            ? { kind: 'Integer', minimum: '0', maximum: '255' }
            : type.kind === 'Text'
              ? { kind: 'Text' }
              : (type.element ?? EDICT_UNKNOWN_TYPE);

        continue;
      }

      const previous = children(node, 'suffix')[children(node, 'suffix').indexOf(suffix) - 1];
      const receiverField = previous && child(previous, 'memberName');

      if (receiverField) {
        const preceding = { ...node, children: node.children.slice(0, node.children.indexOf(previous)) };
        const receiver = edictExpressionType(preceding, scope, document, depth + 1);
        const path = preceding.text.slice(0, previous.from - node.from).replaceAll(EDICT_WHITESPACE, '') + '.' + member;
        const functions = edictFunctions(document.intent);
        const provided =
          functions.find((fn) => !fn.receiver && fn.name === path) ??
          functions.find((fn) => fn.receiver?.kind === receiver.kind && fn.name === member) ??
          edictPdpFunctions(document).find((fn) => fn.name === path);

        if (provided) {
          type = provided.result;

          continue;
        }

        const args = child(suffix, 'argumentList');
        const first = args && children(args, 'expression')[0];
        const lambda = first && terminals(first).find((item) => item.text === '->');
        const result = first
          ? descend(
              first,
              lambda ? { ...scope, [terminals(first)[0].text]: receiver.element ?? EDICT_UNKNOWN_TYPE } : scope
            )
          : (receiver.element ?? EDICT_UNKNOWN_TYPE);

        if (['all', 'any'].includes(member)) type = { kind: 'Boolean' };
        else if (member === 'count') type = { kind: 'Integer' };
        else if (member === 'sum') type = result.kind === 'Integer' ? result : { kind: 'Number' };
        else if (member === 'filter') type = receiver;
        else if (member === 'map') type = { kind: 'List', element: result };
        else if (member === 'keys') type = { kind: 'List', element: { kind: 'Text' } };
        else if (member === 'values') type = { kind: 'List', element: receiver.element };
        else if (member === 'entries')
          type = {
            kind: 'List',
            element: {
              kind: 'Record',
              fields: { key: { kind: 'Text' }, value: receiver.element ?? EDICT_UNKNOWN_TYPE }
            }
          };
      } else {
        const name = primary?.text ?? '';
        const fn = document.declarations.find((item) => item.kind === 'functionDeclaration' && item.name === name);

        type =
          name === 'integer'
            ? { kind: 'Integer' }
            : name === 'divide'
              ? { kind: 'Number' }
              : fn?.type
                ? edictType(fn.type, document)
                : EDICT_UNKNOWN_TYPE;
      }
    }

    return type;
  }

  if (node.kind === 'expression' && terminals(node).some((item) => item.text === '->'))
    return nested.length ? descend(nested.at(-1)!) : EDICT_UNKNOWN_TYPE;

  return nested.length === 1 ? descend(nested[0]) : EDICT_UNKNOWN_TYPE;
}

export function edictSymbols(
  document: EdictDocument,
  native: Record<string, EdictType> = {},
  caret = Number.MAX_SAFE_INTEGER
): EdictSymbol[] {
  const extensions = document.declarations.filter((item) => item.kind === 'extensionDeclaration');

  if (extensions.length) {
    const roots = (nativeCallTypes as Record<string, Record<string, EdictType>>)[document.intent] ?? {};

    native = extensions.some((item) => native[item.name]) ? { ...roots, ...native } : roots;
  } else native = { ...(nativeTypes as Record<string, Record<string, EdictType>>)[document.intent], ...native };

  const symbols: EdictSymbol[] = Object.entries(native).map(([name, type]) => ({
    name,
    type,
    ...(name === 'call' && document.intent === 'evm.transaction'
      ? {
          label: 'Decoded contract call',
          detail:
            'Decoded EVM contract, function signature and arguments. May be null. Declared interfaces expose their own methods, such as token.transfer.'
        }
      : { detail: 'Native input derived from the signed artifact.' })
  }));
  const inputNames = new Set(Object.keys(native));

  if (!document.declarations.some((item) => item.name === EDICT_CALLER.name)) symbols.push(EDICT_CALLER);

  const methodCount = extensions.reduce(
    (count, item) =>
      count + children(item.node, 'extensionItem').filter((item) => child(item, 'signatureDeclaration')).length,
    0
  );

  for (const declaration of document.declarations) {
    if (declaration.kind === 'extensionDeclaration') {
      inputNames.add(declaration.name);

      const methods = children(declaration.node, 'extensionItem').flatMap((item) => {
        const signature = child(item, 'signatureDeclaration');

        if (!signature) return [];

        const name = fieldName(child(signature, 'memberName')?.text ?? '');
        const type = edictType(declaration.name + '.' + name, document);
        const abi = EDICT_ABI_MODULES.has(EDICT_NATIVE_MODULES[document.intent]);
        const method = abi
          ? methodCount > 1
            ? { kind: 'Optional', element: type }
            : type
          : { kind: 'List', element: type };

        return [[name, method]] as Array<[string, EdictType]>;
      });

      symbols.push({
        name: declaration.name,
        type: native[declaration.name] ?? {
          kind: 'Record',
          fields: { address: { kind: 'Text' }, ...Object.fromEntries(methods) }
        },
        detail: 'Decoded native methods.',
        range: declaration
      });
    }
    if (declaration.kind === 'inputDeclaration') {
      inputNames.add(declaration.name);
      symbols.push({
        name: declaration.name,
        type:
          native[declaration.name] ??
          (declaration.fields.length || !declaration.type
            ? {
                kind: 'Record',
                fields: Object.fromEntries(
                  declaration.fields.map((field) => [
                    field.name,
                    { ...edictType(field.type, document), defaultSource: field.defaultSource }
                  ])
                )
              }
            : edictType(declaration.type, document)),
        detail: 'Declared policy input.',
        range: declaration
      });
    }
    if (declaration.kind === 'approverDeclaration')
      symbols.push({
        name: declaration.name,
        type: { kind: 'Approver' },
        detail: 'Eligible approver. A require rule requests their approval.',
        range: declaration
      });
    if (declaration.kind === 'functionDeclaration')
      symbols.push({
        name: declaration.name,
        type: declaration.type ? edictType(declaration.type, document) : EDICT_UNKNOWN_TYPE,
        detail: declaration.node.text.slice(0, declaration.node.text.indexOf('{')).trim(),
        range: declaration
      });
    if (declaration.kind === 'binding' && declaration.from < caret) {
      const expression = child(declaration.node, 'expression');
      const type = declaration.type
        ? edictType(declaration.type, document)
        : expression
          ? edictExpressionType(
              expression,
              Object.fromEntries(symbols.map((symbol) => [symbol.name, symbol.type])),
              document
            )
          : EDICT_UNKNOWN_TYPE;

      symbols.push({
        name: declaration.name,
        type,
        detail: `Constant: ${declaration.value ?? ''}`,
        range: declaration
      });
    }
  }

  const policy = document.policy;
  const insidePolicy = policy && caret >= policy.from && caret <= policy.to;

  if (insidePolicy) {
    if (document.declarations.some((item) => item.kind === 'pdpDeclaration')) {
      const fields = Object.fromEntries(symbols.filter((symbol) => inputNames.has(symbol.name))
        .map(({ name, type }) => [name, type]));

      symbols.push({ name: 'actions', type: { kind: 'List', element: { kind: 'Record', fields } },
        detail: 'Inputs for all actions in this evaluation.', range: policy });
    }

    for (const item of children(policy, 'policyItem')) {
      const binding = child(item, 'binding');

      if (!binding || binding.from >= caret) continue;

      const name = terminals(binding)[1]?.text;
      const value = child(binding, 'expression');

      if (name && value)
        symbols.push({
          name,
          type: edictExpressionType(
            value,
            Object.fromEntries(symbols.map((symbol) => [symbol.name, symbol.type])),
            document
          ),
          detail: `Computed value: ${value.text}`,
          range: binding
        });
    }
  }

  return [...new Map(symbols.map((symbol) => [symbol.name, symbol])).values()];
}

export function flattenEdictFields(symbols: EdictSymbol[], depth = 0): EdictSymbol[] {
  if (depth > 8) return symbols;

  return symbols.flatMap((symbol) => {
    const value = symbol.type.kind === 'Optional' ? symbol.type.element : symbol.type;
    const fields = value?.fields
      ? Object.entries(value.fields).map(([name, type]) => ({
          ...symbol,
          name: `${symbol.name}.${name}`,
          label: undefined,
          type,
          detail:
            symbol.type.kind === 'Optional'
              ? `Check ${symbol.name} against null before reading this field.`
              : symbol.detail
        }))
      : [];

    return [symbol, ...flattenEdictFields(fields, depth + 1)];
  });
}
