import { POLICY_ID } from '../constant/policy.ts';
import {
  EDICT_NEWLINE,
  EDICT_IDENTIFIER_SUFFIX,
  EDICT_PARAMETER_TYPE_POSITION,
  EDICT_RETURN_TYPE_POSITION,
  EDICT_EXPRESSION_PREFIX,
  EDICT_RECEIVER_SUFFIX,
  EDICT_PDP_DECLARATION,
  EDICT_PDP_ENDPOINT,
  EDICT_PDP_REQUEST,
  EDICT_UNKNOWN_FIELD
} from '../constant/edict-editor.ts';
import {
  EDICT_APPROVER_REFERENCE,
  EDICT_DECLARED_INPUTS,
  EDICT_IDENTIFIER,
  EDICT_INTENTS,
  EDICT_KEYWORDS,
  EDICT_METHODS,
  EDICT_PRIMITIVES,
  EDICT_UNKNOWN_TYPE
} from '../constant/edict.ts';
import { EDICT_ABI_MODULES, EDICT_WIRE_TYPES } from '../constant/edict-wire.ts';
import { edictRecordValues } from './edict-record.ts';
import { unquote, child, children, fieldName, parseEdict, terminals } from '../language/edict/parser.ts';
import type {
  EdictAnalysis,
  EdictCompletion,
  EdictCompletionContext,
  EdictDocument,
  EdictNode,
  EdictSymbol,
  EdictType
} from '../model/edict.ts';
import type { PolicyIssue } from '../model/policy.ts';
import { edictExpressionType, edictNamedTypes, edictSymbols, edictType, edictTypeName } from './edict-types.ts';
import { edictDocumentFunctions, edictFunctions, edictPdpFunctions } from './edict-functions.ts';
import { edictInterfaceIssues } from './edict-interface.ts';

export function walkEdict(
  node: EdictNode,
  visit: (node: EdictNode, parents: EdictNode[]) => void,
  parents: EdictNode[] = []
) {
  visit(node, parents);

  for (const item of node.children) if (item.kind !== 'token') walkEdict(item, visit, [...parents, node]);
}

export function analyzeEdict(source: string): EdictAnalysis {
  const result = parseEdict(source);
  const document = result.document;

  if (!document || result.issues.length) return result;

  result.issues.push(...edictInterfaceIssues(document));

  const add = (message: string, node: EdictNode, warning = false, code = 'INVALID_POLICY') => {
    const issue: PolicyIssue = {
      stage: warning ? 'review' : 'policy',
      message,
      from: node.from,
      to: node.to,
      line: node.line,
      column: node.column,
      code,
      severity: warning ? 'warning' : 'error'
    };

    (warning ? result.warnings : result.issues).push(issue);
  };

  if (!POLICY_ID.test(document.id))
    add('Choose a lowercase authority id using letters, numbers and separators (- _ : /).', document.node);
  if (!EDICT_INTENTS.some((item) => item.id === document.intent))
    add('Choose a supported signing intent.', document.node);
  if (!document.version.trim()) add('Add a nonempty text version.', document.node);
  if (!document.policy) add('Add one named policy block.', document.node);

  const policies = document.node.children
    .filter((item) => item.kind === 'authorityItem')
    .flatMap((item) => item.children.filter((item) => item.kind === 'policyDeclaration'));

  if (policies.length > 1) add('An authority has exactly one policy block.', policies[1]);

  const inputs = document.declarations.filter((item) => item.kind === 'inputDeclaration');
  const declared = EDICT_DECLARED_INPUTS[document.intent];
  const invalidDeclaredInputs = declared && (inputs.length !== 1 || inputs[0].name !== declared.name);

  if (invalidDeclaredInputs) add(`This policy needs exactly one input named ${declared.name}.`, document.node);

  const invalidDeclaredInputType =
    declared &&
    inputs[0]?.type &&
    !['Record', 'Map'].includes(edictType(inputs[0].type, document).kind);

  if (invalidDeclaredInputType) add(`Input ${declared.name} must be a record or a map.`, inputs[0].node);

  const names = new Set<string>();

  for (const item of document.declarations.filter((item) => item.name)) {
    if (names.has(item.name)) add(`The name ${item.name} is already declared.`, item.node);

    names.add(item.name);

    if (item.kind === 'approverDeclaration') {
      const values = edictRecordValues(item.node);

      if (unquote(values.type ?? '') === 'reference' && !EDICT_APPROVER_REFERENCE.test(unquote(values.ref ?? '')))
        add('Choose a pinned Keeper approver reference', item.node);
    }

    const fields = new Set<string>();

    for (const field of item.fields) {
      if (fields.has(field.name)) add(`The field ${field.name} appears more than once.`, field.node);

      fields.add(field.name);
    }
  }

  const defaults = document.rules.filter((rule) => rule.effect === 'default');

  if (defaults.length > 1) add('Choose one fallback for this policy.', defaults[1].node);

  const labels = new Set<string>();

  for (const rule of document.rules) {
    if (labels.has(rule.label)) add('Give each rule a different name.', rule.node);

    labels.add(rule.label);

    const deniedFallbackHasApprovals = rule.effect === 'default' && rule.fallback === 'deny' && rule.requirement;

    if (deniedFallbackHasApprovals) add('An approval requirement cannot be attached to default deny.', rule.node);
    if (rule.effect === 'default' && rule.fallback === 'allow')
      add(
        rule.requirement
          ? 'Fallback approvals apply only when no rule matches.'
          : 'The fallback allows requests when no rule matches.',
        rule.node,
        true
      );
  }

  walkEdict(document.node, (node, parents) => {
    if (node.kind === 'suffix' && child(node, 'memberName')?.text === 'all')
      add('all is true for an empty list. Add a count condition when at least one item is required.', node, true);
    if (node.kind === 'multiplication' && terminals(node).some((token) => token.text === '/'))
      add('Division must be exact. Use divide with a scale and rounding mode when the result can repeat.', node, true);

    const mutableTopLevelBinding =
      node.kind === 'binding' &&
      terminals(node)[0]?.text === 'var' &&
      !parents.some((parent) => parent.kind === 'functionDeclaration');

    if (mutableTopLevelBinding) add('Mutable var bindings belong inside a function. Use let here.', node);
  });

  return result;
}

export function edictScope(document: EdictDocument, native: Record<string, EdictType>, caret: number): EdictSymbol[] {
  const inFunction = document.declarations.some(
    (item) => item.kind === 'functionDeclaration' && item.from <= caret && item.to >= caret
  );
  const inputs = new Set([
    ...edictSymbols(document, native)
      .filter((symbol) => !symbol.range)
      .map((symbol) => symbol.name),
    ...document.declarations
      .filter((item) => ['inputDeclaration', 'extensionDeclaration'].includes(item.kind))
      .map((item) => item.name)
  ]);
  const symbols = edictSymbols(document, native, caret).filter((symbol) => !inFunction || !inputs.has(symbol.name));

  const scope = () => Object.fromEntries(symbols.map((symbol) => [symbol.name, symbol.type]));

  walkEdict(document.node, (node, parents) => {
    if (node.from > caret || node.to < caret) return;

    if (node.kind === 'functionDeclaration') {
      for (const param of children(node, 'parameter'))
        symbols.push({
          name: terminals(param)[0]?.text ?? '',
          type: edictType(child(param, 'typeReference')?.text ?? '', document),
          detail: 'Function parameter.',
          range: param
        });

      walkEdict(node, (local, path) => {
        if (local.kind !== 'binding' || local.from >= caret) return;
        if (path.some((item) => item.kind === 'block' && (item.from > caret || item.to < caret))) return;

        const expression = child(local, 'expression');

        if (expression)
          symbols.push({
            name: terminals(local)[1]?.text ?? '',
            type: edictExpressionType(expression, scope(), document),
            detail: 'Local value.',
            range: local,
            mutable: terminals(local)[0]?.text === 'var'
          });
      });
    }
    if (node.kind === 'expression' && terminals(node).some((token) => token.text === '->')) {
      const chain = [...parents].reverse().find((parent) => parent.kind === 'postfix');
      const suffix = [...parents].reverse().find((parent) => parent.kind === 'suffix');

      if (!chain || !suffix) return;

      const end = chain.children.indexOf(suffix) - 1;
      const receiver = edictExpressionType({ ...chain, children: chain.children.slice(0, end) }, scope(), document);
      const collection = chain.children
        .slice(0, end)
        .map((item) => item.text)
        .join('');

      symbols.push({
        name: terminals(node)[0]?.text ?? '',
        type: receiver.element ?? EDICT_UNKNOWN_TYPE,
        label: `Item from ${collection}`,
        detail: `One item from ${collection}, available inside this collection expression.`,
        range: node
      });
    }
  });

  return [...new Map(symbols.map((symbol) => [symbol.name, symbol])).values()];
}

export function edictOptionalFieldIssue(
  issue: PolicyIssue,
  document: EdictDocument,
  native: Record<string, EdictType>
): PolicyIssue {
  const field = issue.code === 'TYPE' ? EDICT_UNKNOWN_FIELD.exec(issue.message)?.[1] : undefined;

  if (!field || !issue.line || !issue.column) return issue;

  const hints = new Set<string>();

  walkEdict(document.node, (node) => {
    if (node.kind !== 'postfix' || node.line !== issue.line || node.column !== issue.column) return;

    for (const hint of optionalFieldHints(node, field, document, native)) hints.add(hint);
  });

  if (hints.size !== 1) return issue;

  const [message] = hints;

  return { ...issue, message, detail: undefined };
}

function optionalFieldHints(
  node: EdictNode,
  field: string,
  document: EdictDocument,
  native: Record<string, EdictType>
): string[] {
  const base = child(node, 'primary');

  if (!base || !EDICT_IDENTIFIER.test(base.text)) return [];

  const suffixes = children(node, 'suffix');

  if (!suffixes.length) return [];

  const symbol = edictScope(document, native, node.from).find((item) => item.name === base.text);
  const hints: string[] = [];
  let receiver = base.text;
  let type = symbol?.type;

  for (const suffix of suffixes) {
    const member = child(suffix, 'memberName');

    if (!member || !type) break;

    const name = fieldName(member.text);
    const record = type.kind === 'Optional' ? type.element : type;
    const fields = record?.fields;

    if (!fields || !Object.hasOwn(fields, name)) break;

    const access = receiver + '.' + member.text;

    if (type.kind === 'Optional' && name === field)
      hints.push(
        symbol?.mutable
          ? `Copy ${receiver} to a let binding, then check it for null before reading ${member.text}.`
          : `Check ${receiver} != null before reading ${access}.`
      );

    receiver = access;
    type = fields[name];
  }

  return hints;
}

function receiverType(receiver: string, document: EdictDocument, symbols: EdictSymbol[]): EdictType {
  const parts = receiver.split('.').map((part) => part.replaceAll('`', ''));
  let type = symbols.find((symbol) => symbol.name === parts[0])?.type ?? EDICT_UNKNOWN_TYPE;

  for (const name of parts.slice(1))
    type = (type.kind === 'Optional' ? type.element : type)?.fields?.[name] ?? EDICT_UNKNOWN_TYPE;

  if (type.kind !== 'Unknown') return type;

  const parsed = parseEdict(`authority "completion" {\npolicy "completion" {\nallow if (${receiver})\n}\n}`).document;
  const condition = parsed?.rules[0]?.condition;

  return condition
    ? edictExpressionType(condition, Object.fromEntries(symbols.map((symbol) => [symbol.name, symbol.type])), document)
    : type;
}

function receiverBefore(source: string, end: number): string {
  const tokens = parseEdict(source).tokens.filter((token) => token.to <= end);

  let start = end;
  let depth = 0;

  for (const token of tokens.reverse()) {
    const endsReceiver = !depth && token.text !== '.' && !['name', 'type', 'string', 'number'].includes(token.kind);

    if (!depth && EDICT_NEWLINE.test(source.slice(token.to, start))) break;

    if (token.text === ')' || token.text === ']') depth++;
    else if (token.text === '(' || token.text === '[') {
      if (!depth) break;

      depth--;
    } else if (endsReceiver) break;

    start = token.from;
  }

  return source.slice(start, end).trim();
}

export function edictCompletionAllowed(source: string, caret: number): boolean {
  const prefix = source.slice(0, caret);

  let quoted = false;
  let escaped = false;
  let comment = false;

  for (let index = 0; index < prefix.length; index++) {
    const character = prefix[index];

    if (comment) {
      if (character === '\n' || character === '\r') comment = false;

      continue;
    }

    if (quoted) {
      if (character === '\n' || character === '\r') {
        quoted = false;
        escaped = false;
      } else if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === '"') quoted = false;
    } else if (character === '"') quoted = true;
    else if (character === '/' && prefix[index + 1] === '/') {
      comment = true;
      index++;
    }
  }

  return !quoted && !comment;
}

export function edictCompletions(
  source: string,
  caret: number,
  native: Record<string, EdictType> = {},
  context?: EdictCompletionContext,
  modules?: string[]
): EdictCompletion[] {
  if (!edictCompletionAllowed(source, caret)) return [];

  const document = context?.document ?? parseEdict(source).document;
  const before = source.slice(0, caret);
  const token = EDICT_IDENTIFIER_SUFFIX.exec(before)?.[0] ?? '';
  const from = caret - token.length;
  const prefix = before.slice(0, from);

  if (!document)
    return [
      {
        label: 'authority',
        apply:
          'authority "new-authority" {\n    intent = "custom"\n    version = "1"\n    input request {\n    }\n    policy "request-rules" {\n        default deny\n    }\n}',
        detail: 'Create an authority',
        type: 'keyword',
        from
      }
    ];

  if (!context) {
    const native = document.declarations.find(
      (item) => item.kind === 'extensionDeclaration' && item.from <= caret && item.to >= caret
    );
    const line = before.slice(before.lastIndexOf('\n') + 1);
    const pdp = document.declarations.find(
      (item) => item.kind === 'pdpDeclaration' && item.from < caret && item.to >= caret
    );

    if (pdp) return pdpCompletions(document, pdp.node, line, token, from);

    const nativeTypePosition =
      native && (EDICT_PARAMETER_TYPE_POSITION.test(line) || EDICT_RETURN_TYPE_POSITION.test(line));

    if (nativeTypePosition) {
      const module = terminals(native.node)[3]?.text ?? '';
      const structs = children(native.node, 'extensionItem').flatMap((item) => {
        const struct = child(item, 'structDeclaration');

        return struct ? [child(struct, 'memberName')?.text ?? ''] : [];
      });

      return [
        ...(EDICT_WIRE_TYPES[module] ?? []),
        ...structs,
        ...(EDICT_ABI_MODULES.has(module) ? [] : ['Vec', 'Option'])
      ]
        .filter((name) => name.startsWith(token))
        .map((name) => ({
          label: name,
          apply: name === 'Vec' || name === 'Option' ? name + '<u32>' : name,
          detail: structs.includes(name) ? 'Local wire struct' : `${module} wire type`,
          type: 'type',
          from
        }));
    }
    if (native && !EDICT_EXPRESSION_PREFIX.test(line)) {
      const module = terminals(native.node)[3]?.text;
      const numeric = EDICT_ABI_MODULES.has(module ?? '') ? 'uint256' : 'u64';

      return [
        {
          label: 'fn',
          apply: `fn transfer(amount: ${numeric})${module === 'solana' ? ' {\n    discriminator = "REPLACE_WITH_HEX"\n    accounts = []\n}' : ''}`,
          detail: 'Native method signature',
          type: 'keyword',
          from
        },
        {
          label: 'struct',
          apply: `struct Recipient {\n    amount: ${numeric}\n}`,
          detail: 'Local wire struct',
          type: 'keyword',
          from
        }
      ].filter((item) => item.label.startsWith(token));
    }
  }

  const symbols = context?.symbols ?? edictScope(document, native, caret);
  const functions = edictFunctions(document.intent, modules);

  if (prefix.endsWith('.')) {
    let receiver = EDICT_RECEIVER_SUFFIX.exec(prefix)?.[1] ?? '';

    if (!receiver) receiver = receiverBefore(source, from - 1);

    const shadowed = symbols.some((symbol) => symbol.name === receiver.split('.')[0]);
    const namespace = shadowed ? [] : [...functions, ...edictPdpFunctions(document)]
      .filter((fn) => !fn.receiver && fn.name.startsWith(receiver + '.'));
    const qualified = namespace.map((fn) => ({
      label: fn.name.slice(receiver.length + 1),
      apply: fn.insert.slice(receiver.length + 1),
      detail: fn.signature,
      info: fn.detail,
      type: 'function',
      from
    }));
    const receiverValue = receiverType(receiver, document, symbols);
    const type = receiverValue.kind === 'Optional' ? (receiverValue.element ?? EDICT_UNKNOWN_TYPE) : receiverValue;
    const fields = Object.entries(type.fields ?? {}).map(([name, type]) => ({
      label: name,
      apply: EDICT_KEYWORDS.has(name) ? '`' + name + '`' : name,
      detail: edictTypeName(type),
      info: type.defaultSource ? `Default when absent: ${type.defaultSource}` : undefined,
      type: 'property',
      from
    }));
    const methods = type.kind === 'List' ? EDICT_METHODS.List : type.kind === 'Map' ? EDICT_METHODS.Map : [];
    const provided = functions
      .filter((fn) => fn.receiver?.kind === type.kind)
      .map((fn) => ({
        label: fn.name,
        apply: fn.insert.slice(fn.insert.indexOf('.') + 1),
        detail: fn.signature,
        info: fn.detail,
        type: 'method',
        from
      }));

    return [
      ...fields,
      ...qualified,
      ...methods.map(([name, insert, result, detail]) => ({
        label: name,
        apply: insert,
        detail: result,
        info: detail,
        type: 'method',
        from
      })),
      ...provided
    ].filter((item) => item.label.startsWith(token));
  }

  const inPolicy = document.policy && caret >= document.policy.from && caret <= document.policy.to;
  const snippets = context
    ? []
    : inPolicy
      ? [
          [
            'allow',
            'allow "permitted-request" when {\n    true\n}',
            'Permit matching requests. Every matching deny still takes precedence.'
          ],
          ['deny', 'deny "blocked-request" if (false)', 'Block every matching request.'],
          ['require', 'require reviewer if (true)', 'Permit matching requests after approval.'],
          ['default', 'default deny', 'Deny requests when no rule matches.'],
          ['let', 'let maximum = 100', 'Name an immutable computed value.']
        ]
      : [
          ['input', 'input request {\n    amount: Number\n}', 'Declare the custom request schema.'],
          ['struct', 'struct Recipient {\n    country: Text\n}', 'Declare a reusable record type.'],
          ['pdp', EDICT_PDP_DECLARATION, 'Declare an external policy check.'],
          [
            'fn',
            'fn permitted(amount: Number): Boolean {\n    return amount > 0\n}',
            'Declare a reusable computation.'
          ],
          ['let', 'let maximum = 100', 'Name an immutable constant.'],
          [
            'approver',
            'approver reviewer {\n    type = "reference"\n    id = "reviewer"\n    ref = "reviewer@sha256:REPLACE_WITH_CREDENTIAL_DIGEST"\n}',
            'Declare a pinned eligible approver.'
          ]
        ];

  return [
    ...symbols
      .filter(
        (symbol) =>
          !document.declarations.some((item) => item.kind === 'functionDeclaration' && item.from === symbol.range?.from)
      )
      .map((symbol) => ({
        label: symbol.name,
        apply: symbol.name,
        detail: symbol.label ? `${symbol.label} · ${edictTypeName(symbol.type)}` : edictTypeName(symbol.type),
        info: symbol.detail,
        type: symbol.type.kind === 'Approver' ? 'constant' : 'variable',
        from
      })),
    ...[...functions.filter((fn) => !fn.receiver), ...edictDocumentFunctions(document)].map((fn) => ({
      label: fn.name,
      apply: fn.insert,
      detail: fn.signature,
      info: fn.detail,
      type: 'function',
      from
    })),
    ...(context
      ? []
      : EDICT_PRIMITIVES.map((name) => ({ label: name, apply: name, detail: 'Value type', type: 'type', from }))),
    ...(context
      ? []
      : Object.keys(edictNamedTypes(document)).map((name) => ({
          label: name,
          apply: name,
          detail: 'Native input type',
          type: 'type',
          from
        }))),
    ...(context
      ? []
      : ['List', 'Map'].map((name) => ({
          label: name,
          apply: name === 'List' ? 'List<Text>' : 'Map<Text, Number>',
          detail: 'Collection type',
          type: 'type',
          from
        }))),
    ...(context
      ? []
      : document.declarations
          .filter((item) => item.kind === 'dataStructDeclaration')
          .map((item) => ({ label: item.name, apply: item.name, detail: 'Record type', type: 'type', from }))),
    ...snippets.map(([label, apply, info]) => ({ label, apply, info, detail: 'Declaration', type: 'keyword', from }))
  ].filter((item) => item.label.startsWith(token));
}

function pdpCompletions(document: EdictDocument, block: EdictNode, line: string, token: string, from: number): EdictCompletion[] {
  const items = children(block, 'pdpItem');

  if (EDICT_PARAMETER_TYPE_POSITION.test(line)) {
    const local = items.flatMap((item) => {
      const record = child(item, 'dataStructDeclaration');

      return record ? [terminals(record)[1]?.text ?? ''] : [];
    });
    const shared = document.declarations
      .filter((declaration) => declaration.kind === 'dataStructDeclaration')
      .map((declaration) => declaration.name);
    const types = new Set([...local, ...shared, ...EDICT_PRIMITIVES, 'List', 'Map']);

    return [...types].filter((name) => name && name.startsWith(token)).map((name) => ({
      label: name,
      apply: name === 'List' ? 'List<Text>' : name === 'Map' ? 'Map<Text, Number>' : name,
      detail: local.includes(name) ? 'External check record' : 'Input type',
      type: 'type',
      from
    }));
  }
  if (EDICT_EXPRESSION_PREFIX.test(line)) return [];

  const entries = [
    ['endpoint', `endpoint = "${EDICT_PDP_ENDPOINT}"`, 'HTTPS base URL'],
    ['request', EDICT_PDP_REQUEST, 'Declare inputs for a yes/no decision'],
    ['struct', 'struct Transfer {\n    amount: Integer\n}', 'Declare a local record type']
  ];
  const hasEndpoint = items.some((item) => terminals(child(item, 'property') ?? item)[0]?.text === 'endpoint');

  return entries
    .filter(([label]) => label.startsWith(token) && (label !== 'endpoint' || !hasEndpoint))
    .map(([label, apply, detail]) => ({ label, apply, detail, type: 'keyword', from }));
}
