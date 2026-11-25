import { EXPLAIN_UINT } from '../constant/policy-explain.ts';
import {
  BUILDER_BYTES,
  BUILDER_HEX_BYTE,
  BUILDER_BASE64,
  BUILDER_CEL_TYPES,
  BUILDER_DECIMAL,
  BUILDER_FIELD_NAME,
  BUILDER_FUNCTION_CALL,
  BUILDER_INTEGER,
  BUILDER_OPERATORS,
  BUILDER_QUOTED_STRING,
  BUILDER_STRING_ESCAPES,
  BUILDER_TIMESTAMP
} from '../constant/policy-builder.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type {
  NativeRuleDraft,
  NativeRuleLocation,
  PolicyConditionChoice,
  PolicyValueChoice,
  PolicyValueField
} from '../model/policy-rule-builder.ts';
import type { VerdictFunction, VerdictValueType } from '../model/verdict-catalog.ts';
import { policyLabel, policyObject } from './policy-document.ts';
import { rootsForAuthority, verdictFunctionExpression } from './verdict-catalog.ts';

export function defaultPolicyValue(type: VerdictValueType = 'string', items?: VerdictValueType): PolicyValueChoice {
  return {
    mode: type === 'expression' ? 'expression' : 'literal',
    value: type === 'bool' ? 'true' : '',
    ...(type === 'list' && items && items !== 'string' ? { itemType: items, items: [] } : {})
  };
}

export function policyBuilderFields(document: JsonObject, native: PolicyValueField[]): PolicyValueField[] {
  const fields: PolicyValueField[] =
    document.type === 'custom'
      ? [...rootsForAuthority('custom', policyObject(document.config)), ...native]
      : [...native];

  if (document.type === 'ap2.mandate' || document.type === 'mcintent.mandate')
    for (const group of ['merchants', 'methods'])
      Object.keys(policyObject(policyObject(document.config)[group])).forEach((name) =>
        fields.push({
          path: BUILDER_FIELD_NAME.test(name) ? `${group}.${name}` : `${group}[${JSON.stringify(name)}]`,
          label: `${policyLabel(name)} · Configured ${group === 'merchants' ? 'merchant' : 'payment method'}`,
          type: 'object'
        })
      );

  Object.entries(policyObject(policyObject(document.policy).variables)).forEach(([path, value]) =>
    fields.push({
      path,
      label: `${policyLabel(path)} · Policy constant`,
      type:
        typeof value === 'boolean'
          ? 'bool'
          : typeof value === 'number'
            ? Number.isInteger(value)
              ? 'int'
              : 'double'
            : typeof value === 'string'
              ? 'string'
              : Array.isArray(value)
                ? 'list'
                : 'object'
    })
  );

  const unique = new Map<string, PolicyValueField>();

  fields.forEach((field) => {
    if (!unique.has(field.path)) unique.set(field.path, field);
  });

  return [...unique.values()];
}

export function policyValueExpression(
  value: PolicyValueChoice,
  expected: VerdictValueType,
  fields: PolicyValueField[],
  functions: VerdictFunction[],
  depth = 0
): { source: string; type: VerdictValueType } {
  if (depth > 5) throw new Error('Use fewer nested functions, or continue with an expression.');

  if (value.mode === 'field') {
    const field = fields.find((item) => item.path === value.value);

    if (!field) throw new Error('Choose a request field or policy constant.');
    if (!policyValueTypesMatch(expected, field.type))
      throw new Error(`Choose a ${policyLabel(expected).toLowerCase()} value for this argument.`);

    return { source: field.path, type: field.type };
  }
  if (value.mode === 'expression') {
    if (!value.value.trim()) throw new Error('Enter an expression.');

    return { source: value.value.trim(), type: expected };
  }
  if (value.mode === 'function') {
    const selected = functions.find((item) => item.id === value.functionId);

    if (!selected) throw new Error('Choose a function.');

    const args = selected.arguments.map(
      (argument, index) =>
        policyValueExpression(
          value.arguments?.[index] ?? defaultPolicyValue(argument.type, argument.items),
          argument.type,
          fields,
          functions,
          depth + 1
        ).source
    );
    const receiverValue =
      selected.receiver === 'value'
        ? policyValueExpression(
            value.receiver ?? defaultPolicyValue(selected.receiverType),
            selected.receiverType ?? 'any',
            fields,
            functions,
            depth + 1
          )
        : null;
    const receiverType = selected.receiverType;
    const incompatibleReceiver =
      receiverValue &&
      receiverType &&
      receiverType !== 'any' &&
      receiverValue.type !== receiverType &&
      receiverValue.type !== 'any';

    if (incompatibleReceiver)
      throw new Error(`This function needs a ${policyLabel(receiverType).toLowerCase()} value to operate on.`);

    const receiver = receiverValue?.source;

    if (!policyValueTypesMatch(expected, selected.returns))
      throw new Error(
        `This calculation returns ${policyLabel(selected.returns).toLowerCase()}; choose one compatible with ${policyLabel(expected).toLowerCase()}.`
      );

    return {
      source: verdictFunctionExpression(selected, args, receiver),
      type: policyFunctionResultType(value, fields, functions)
    };
  }
  if (expected === 'any') {
    const result = policyValueExpression(value, value.literalType ?? 'string', fields, functions, depth + 1);

    return value.literalType === 'bigint' || value.literalType === 'decimal'
      ? { source: `${value.literalType}.from(${result.source})`, type: value.literalType }
      : result;
  }
  if (expected === 'bool') {
    if (!['true', 'false'].includes(value.value)) throw new Error('Choose yes or no.');

    return { source: value.value, type: 'bool' };
  }
  if (expected === 'expression') {
    if (!value.value.trim()) throw new Error('Enter an expression.');

    return { source: value.value.trim(), type: expected };
  }
  if (expected === 'int' || expected === 'uint') {
    if (!BUILDER_INTEGER.test(value.value)) throw new Error('Enter a whole number.');

    const signedIntegerOutOfRange =
      expected === 'int' && (BigInt(value.value) < -9223372036854775808n || BigInt(value.value) > 9223372036854775807n);

    if (signedIntegerOutOfRange) throw new Error('This number is outside the signed 64-bit range.');

    const unsignedIntegerOutOfRange =
      expected === 'uint' && (BigInt(value.value) < 0n || BigInt(value.value) > 18446744073709551615n);

    if (unsignedIntegerOutOfRange) throw new Error('This number is outside the unsigned 64-bit range.');

    return { source: expected === 'uint' ? `${value.value}u` : value.value, type: expected };
  }
  if (expected === 'double') {
    if (!BUILDER_DECIMAL.test(value.value) || !Number.isFinite(Number(value.value)))
      throw new Error('Enter a finite number.');

    return { source: value.value.includes('.') ? value.value : `${value.value}.0`, type: 'double' };
  }
  if (expected === 'time') {
    if (value.literalType === 'int' || value.literalType === 'uint')
      return {
        source: `time.parse(${policyValueExpression(value, value.literalType, fields, functions, depth + 1).source})`,
        type: 'time'
      };
    if (!validPolicyTimestamp(value.value)) throw new Error('Enter a valid date and time with a timezone.');

    return { source: `time.parse(${JSON.stringify(value.value)})`, type: 'time' };
  }
  if (expected === 'duration') {
    if (!value.value.trim()) throw new Error('Enter a duration such as 3600s.');

    return { source: `duration(${JSON.stringify(value.value)})`, type: 'duration' };
  }
  if (expected === 'type') {
    if (!BUILDER_CEL_TYPES.has(value.value)) throw new Error('Choose a CEL value type such as string, int or bool.');

    return { source: value.value, type: 'type' };
  }
  if (expected === 'bytes') {
    if (!BUILDER_BASE64.test(value.value)) throw new Error('Enter binary data encoded as Base64.');

    let decoded: string;

    try {
      decoded = atob(value.value);
    } catch {
      throw new Error('Enter binary data encoded as Base64.');
    }

    return {
      source: `b"${Array.from(decoded, (character) => `\\x${character.charCodeAt(0).toString(16).padStart(2, '0')}`).join('')}"`,
      type: 'bytes'
    };
  }
  if (expected === 'decimal' || expected === 'bigint') {
    if (!(expected === 'decimal' ? BUILDER_DECIMAL : BUILDER_INTEGER).test(value.value))
      throw new Error(expected === 'decimal' ? 'Enter an exact amount such as 10.50.' : 'Enter an exact whole number.');

    return { source: JSON.stringify(value.value), type: expected };
  }
  if (expected === 'list') {
    if (value.itemType)
      return {
        source: `[${(value.items ?? [])
          .map((item) => {
            const result = policyValueExpression(item, value.itemType!, fields, functions, depth + 1);

            return value.itemType === 'bigint' || value.itemType === 'decimal'
              ? `${value.itemType}.from(${result.source})`
              : result.source;
          })
          .join(', ')}]`,
        type: 'list'
      };

    return { source: JSON.stringify(value.value ? value.value.split('\n') : []), type: 'list' };
  }
  if (expected === 'object') {
    const entries = value.entries ?? [];
    const keys = new Set<string>();
    const pairs = entries.map((entry) => {
      if (!entry.key.trim() || keys.has(entry.key)) throw new Error('Give every matching field a distinct name.');

      keys.add(entry.key);

      return `${JSON.stringify(entry.key)}: ${policyValueExpression(entry.value, 'any', fields, functions, depth + 1).source}`;
    });

    return { source: `{${pairs.join(', ')}}`, type: 'object' };
  }

  return { source: JSON.stringify(value.value), type: expected };
}

export function policyConditionExpression(
  condition: PolicyConditionChoice,
  fields: PolicyValueField[],
  functions: VerdictFunction[]
): string {
  if (condition.kind === 'expression') {
    if (!condition.left.value.trim()) throw new Error('Enter a true-or-false expression.');

    return condition.left.value.trim();
  }

  const left = policyValueExpression(condition.left, 'any', fields, functions);

  if (condition.kind === 'function' && left.type === 'bool')
    return condition.negate ? `!(${left.source})` : left.source;
  if (left.type === 'type' && !['eq', 'ne'].includes(condition.operator))
    throw new Error('Value types can be checked for equality or difference.');

  const right = policyValueExpression(condition.right, left.type, fields, functions);

  if (left.type === 'bigint' || left.type === 'decimal')
    return `${left.type}.${condition.operator}(${left.source}, ${right.source})`;

  if (left.type === 'time') {
    if (condition.operator === 'lt') return `time.before(${left.source}, ${right.source})`;
    if (condition.operator === 'gt') return `time.after(${left.source}, ${right.source})`;
    if (condition.operator === 'lte') return `!time.after(${left.source}, ${right.source})`;
    if (condition.operator === 'gte') return `!time.before(${left.source}, ${right.source})`;

    const timestamp = (source: string) => (source.startsWith('time.parse(') ? source : `time.parse(${source})`);

    return `${timestamp(left.source)} ${condition.operator === 'eq' ? '==' : '!='} ${timestamp(right.source)}`;
  }

  const operator = BUILDER_OPERATORS.find((item) => item.value === condition.operator)!.symbol;

  return `${left.source} ${operator} ${right.source}`;
}

export function readPolicyConditionChoice(
  source: string,
  fields: PolicyValueField[],
  functions: VerdictFunction[]
): PolicyConditionChoice {
  const raw: PolicyConditionChoice = {
    kind: 'expression',
    left: { mode: 'expression', value: source },
    right: defaultPolicyValue(),
    operator: 'eq',
    negate: false
  };
  const input = source.trim();
  const numeric = BUILDER_FUNCTION_CALL.exec(input);
  const args = numeric ? expressionParts(numeric[2], ',') : null;
  const numericOperator =
    numeric &&
    BUILDER_OPERATORS.find((item) => numeric[1] === `decimal.${item.value}` || numeric[1] === `bigint.${item.value}`);

  if (numericOperator && args?.length === 2) {
    const left = fields.find((field) => field.path === args[0]);
    const right = readConditionValue(args[1], left?.type ?? 'any', fields, functions);
    const numericComparison = left && right && numeric![1].startsWith(left.type + '.');

    if (numericComparison)
      return {
        kind: 'comparison',
        left: { mode: 'field', value: left.path },
        right,
        operator: numericOperator.value,
        negate: false
      };
  }

  if (expressionParts(input, '&&')?.length !== 1 || expressionParts(input, '||')?.length !== 1) return raw;

  for (const operator of [...BUILDER_OPERATORS].sort((a, b) => b.symbol.length - a.symbol.length)) {
    const parts = expressionParts(input, operator.symbol);

    if (parts?.length !== 2) continue;

    const left = fields.find((field) => field.path === parts[0]);

    if (!left) {
      const calculation = readConditionValue(parts[0], 'any', fields, functions);

      if (calculation?.mode !== 'function') continue;

      const type = functions.find((fn) => fn.id === calculation.functionId)?.returns;
      const unsupportedComparison =
        !type ||
        ['decimal', 'bigint'].includes(type) ||
        (type === 'time' &&
          (!['eq', 'ne'].includes(operator.value) || !parts.every((source) => source.startsWith('time.parse('))));

      if (unsupportedComparison) continue;
      if (['bool', 'list', 'object', 'bytes', 'type'].includes(type) && !['eq', 'ne'].includes(operator.value))
        continue;

      const compared = readConditionValue(parts[1], type, fields, functions);

      if (compared)
        return { kind: 'function', left: calculation, right: compared, operator: operator.value, negate: false };

      continue;
    }

    const unsupportedScalarComparison =
      !['string', 'bool', 'int', 'uint', 'double'].includes(left.type) ||
      (left.type === 'bool' && !['eq', 'ne'].includes(operator.value));

    if (unsupportedScalarComparison) continue;

    const right = readConditionValue(parts[1], left.type, fields, functions);

    if (!right) continue;

    try {
      const actual = policyValueExpression(right, 'any', fields, functions).type;

      if (actual === left.type)
        return {
          kind: 'comparison',
          left: { mode: 'field', value: left.path },
          operator: operator.value,
          right,
          negate: false
        };
    } catch {}
  }

  const value = readConditionValue(input, 'bool', fields, functions);

  if (value?.mode === 'function' && functions.find((fn) => fn.id === value.functionId)?.returns === 'bool')
    return { kind: 'function', left: value, right: defaultPolicyValue(), operator: 'eq', negate: false };

  if (input.startsWith('!(') && input.endsWith(')')) {
    const negated = readConditionValue(input.slice(2, -1), 'bool', fields, functions);

    if (negated?.mode === 'function' && functions.find((fn) => fn.id === negated.functionId)?.returns === 'bool')
      return { kind: 'function', left: negated, right: defaultPolicyValue(), operator: 'eq', negate: true };
  }

  const bool = fields.find(
    (field) => field.type === 'bool' && !field.optional && (input === field.path || input === `!${field.path}`)
  );

  if (bool)
    return {
      kind: 'comparison',
      left: { mode: 'field', value: bool.path },
      right: { mode: 'literal', value: input.startsWith('!') ? 'false' : 'true' },
      operator: 'eq',
      negate: false
    };

  return raw;
}

function readConditionValue(
  source: string,
  expected: VerdictValueType,
  fields: PolicyValueField[],
  functions: VerdictFunction[],
  depth = 0
): PolicyValueChoice | null {
  if (depth > 5) return null;

  const value = source.trim();

  if (expected === 'expression') return value ? { mode: 'expression', value } : null;

  const knownField = fields.find((field) => field.path === value);

  if (knownField) return policyValueTypesMatch(expected, knownField.type) ? { mode: 'field', value } : null;
  if (value === 'true' || value === 'false')
    return policyValueTypesMatch(expected, 'bool') ? { mode: 'literal', value, literalType: 'bool' } : null;
  if (BUILDER_INTEGER.test(value))
    return policyValueTypesMatch(expected, 'int') ? { mode: 'literal', value, literalType: 'int' } : null;

  const unsignedLiteral =
    EXPLAIN_UINT.test(value) &&
    policyValueTypesMatch(expected, 'uint') &&
    BigInt(value.slice(0, -1)) <= 18446744073709551615n;

  if (unsignedLiteral) return { mode: 'literal', value: value.slice(0, -1), literalType: 'uint' };

  const decimalLiteral =
    BUILDER_DECIMAL.test(value) && Number.isFinite(Number(value)) && policyValueTypesMatch(expected, 'double');

  if (decimalLiteral) return { mode: 'literal', value, literalType: 'double' };
  if (expected === 'type' && BUILDER_CEL_TYPES.has(value)) return { mode: 'literal', value, literalType: 'type' };
  if (BUILDER_BYTES.test(value) && policyValueTypesMatch(expected, 'bytes'))
    return {
      mode: 'literal',
      value: btoa(
        (value.slice(2, -1).match(BUILDER_HEX_BYTE) ?? [])
          .map((byte) => String.fromCharCode(parseInt(byte.slice(2), 16)))
          .join('')
      ),
      literalType: 'bytes'
    };

  let text: string | null = null;

  try {
    const parsed: unknown = JSON.parse(value);

    if (typeof parsed === 'string') text = parsed;
  } catch {}

  if (text === null && BUILDER_QUOTED_STRING.test(value))
    text = value
      .slice(1, -1)
      .replace(
        BUILDER_STRING_ESCAPES,
        (_, escape: string) => ({ n: '\n', r: '\r', t: '\t', "'": "'", '\\': '\\' })[escape]!
      );

  if (text !== null)
    return policyValueTypesMatch(expected, 'string')
      ? { mode: 'literal', value: text, ...(expected === 'any' ? { literalType: 'string' as const } : {}) }
      : null;

  const listLiteral = value.startsWith('[') && value.endsWith(']') && policyValueTypesMatch(expected, 'list');

  if (listLiteral) {
    const parts = expressionParts(value.slice(1, -1), ',');

    if (!parts) return null;

    const contents = parts.length === 1 && !parts[0] ? [] : parts;
    const items = contents.map((item) => readConditionValue(item, 'any', fields, functions, depth + 1));

    if (items.some((item) => item === null)) return null;
    if (
      items.every(
        (item) =>
          item?.mode === 'literal' &&
          (item.literalType === 'string' || !item.literalType) &&
          item.value &&
          !item.value.includes('\n')
      )
    )
      return {
        mode: 'literal',
        value: items.map((item) => item!.value).join('\n'),
        ...(expected === 'any' ? { literalType: 'list' as const } : {})
      };

    return {
      mode: 'literal',
      value: '',
      itemType: 'any',
      items: items as PolicyValueChoice[],
      ...(expected === 'any' ? { literalType: 'list' as const } : {})
    };
  }

  const objectLiteral = value.startsWith('{') && value.endsWith('}') && policyValueTypesMatch(expected, 'object');

  if (objectLiteral) {
    const parts = expressionParts(value.slice(1, -1), ',');

    if (!parts) return null;

    const contents = parts.length === 1 && !parts[0] ? [] : parts;
    const entries: NonNullable<PolicyValueChoice['entries']> = [];

    for (const pair of contents) {
      const pieces = expressionParts(pair, ':');

      if (pieces?.length !== 2) return null;

      const key = readConditionValue(pieces[0], 'string', fields, functions, depth + 1);
      const entry = readConditionValue(pieces[1], 'any', fields, functions, depth + 1);

      if (key?.mode !== 'literal' || !entry) return null;
      if (entries.some((item) => item.key === key.value)) return null;

      entries.push({ key: key.value, value: entry });
    }

    return { mode: 'literal', value: '', entries, ...(expected === 'any' ? { literalType: 'object' as const } : {}) };
  }

  const call = policyFunctionCall(value);

  if (!call) return null;

  const parts = expressionParts(call[2], ',');

  if (!parts) return null;

  const argumentsSource = parts.length === 1 && !parts[0] ? [] : parts;
  const numericConstructor =
    expected === 'any' && ['decimal.from', 'bigint.from'].includes(call[1]) && argumentsSource.length === 1;

  if (numericConstructor) {
    const number = readConditionValue(argumentsSource[0], 'string', fields, functions, depth + 1);
    const numericType = call[1] === 'decimal.from' ? 'decimal' : 'bigint';

    if (
      number?.mode === 'literal' &&
      (numericType === 'decimal' ? BUILDER_DECIMAL : BUILDER_INTEGER).test(number.value)
    )
      return { ...number, literalType: numericType };
  }

  const selected = functions.find(
    (fn) =>
      fn.name === call[1] &&
      fn.receiver !== 'value' &&
      fn.arguments.length === argumentsSource.length &&
      policyValueTypesMatch(expected, fn.returns)
  );

  if (!selected) {
    const separator = call[1].lastIndexOf('.');
    const receiverSource = call[1].slice(0, separator);
    const receiverOptions = functions.filter(
      (fn) =>
        fn.name === `value.${call[1].slice(separator + 1)}` &&
        fn.receiver === 'value' &&
        fn.arguments.length === argumentsSource.length &&
        policyValueTypesMatch(expected, fn.returns)
    );
    const candidate = receiverOptions.flatMap((fn) => {
      const receiver = readConditionValue(receiverSource, fn.receiverType ?? 'any', fields, functions, depth + 1);

      if (!receiver) return [];

      try {
        const actual = policyValueExpression(receiver, fn.receiverType ?? 'any', fields, functions).type;

        return fn.receiverType === 'any' || actual === fn.receiverType ? [{ fn, receiver }] : [];
      } catch {
        return [];
      }
    })[0];

    if (!candidate) return null;

    const { fn: receiverFunction, receiver } = candidate;
    const args = argumentsSource.map((argument, index) =>
      readConditionValue(argument, receiverFunction.arguments[index].type, fields, functions, depth + 1)
    );

    if (args.some((argument) => argument === null)) return null;

    return {
      mode: 'function',
      value: '',
      functionId: receiverFunction.id,
      receiver,
      arguments: args as PolicyValueChoice[]
    };
  }

  const args = argumentsSource.map((argument, index) =>
    readConditionValue(argument, selected.arguments[index].type, fields, functions, depth + 1)
  );

  if (args.some((argument) => argument === null)) return null;

  return { mode: 'function', value: '', functionId: selected.id, arguments: args as PolicyValueChoice[] };
}

function policyFunctionCall(source: string): [string, string, string] | null {
  const ordinary = BUILDER_FUNCTION_CALL.exec(source);

  if (ordinary && expressionParts(ordinary[2], ',') !== null) return [ordinary[0], ordinary[1], ordinary[2]];

  let depth = 0;
  let open = -1;
  let quote = '';
  let escaped = false;

  for (let index = 0; index < source.length; index++) {
    const character = source[index];

    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = '';

      continue;
    }
    if (character === "'" || character === '"') {
      quote = character;

      continue;
    }
    if (character === '(') {
      if (depth === 0) open = index;

      depth++;
    } else if (character === ')') {
      if (--depth < 0) return null;

      const closedRootCall = depth === 0 && index === source.length - 1 && open > 0;

      if (closedRootCall) return [source, source.slice(0, open), source.slice(open + 1, -1)];
    }
  }

  return null;
}

function expressionParts(source: string, separator: string): string[] | null {
  const parts: string[] = [];

  let start = 0;
  let depth = 0;
  let quote = '';
  let escaped = false;

  for (let index = 0; index < source.length; index++) {
    const character = source[index];

    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = '';

      continue;
    }
    if (character === "'" || character === '"') quote = character;
    else if ('([{'.includes(character)) depth++;
    else if (')]}'.includes(character)) {
      if (--depth < 0) return null;
    } else if (!depth && source.slice(index, index + separator.length) === separator) {
      parts.push(source.slice(start, index).trim());
      start = index + separator.length;
      index += separator.length - 1;
    }
  }

  if (quote || depth) return null;

  parts.push(source.slice(start).trim());

  return parts;
}

export function policyValueTypesMatch(expected: VerdictValueType, actual: VerdictValueType): boolean {
  if (expected === 'any' || expected === 'expression') return true;
  if (actual === 'any') return true;
  if (expected === actual) return true;
  if (expected === 'decimal') return ['string', 'int', 'bigint', 'uint', 'double'].includes(actual);
  if (expected === 'bigint') return ['string', 'int', 'uint'].includes(actual);
  if (expected === 'time') return ['string', 'int', 'uint'].includes(actual);

  return false;
}

export function policyFunctionResultType(
  value: PolicyValueChoice,
  fields: PolicyValueField[],
  functions: VerdictFunction[]
): VerdictValueType {
  const fn = functions.find((fn) => fn.id === value.functionId);

  if (!fn) return 'any';
  if (fn.returns !== 'any' || !['lists.first', 'lists.last', 'dyn'].includes(fn.id)) return fn.returns;

  const input = value.arguments?.[0];

  if (!input) return 'any';
  if (fn.id === 'dyn')
    return input.mode === 'field'
      ? (fields.find((field) => field.path === input.value)?.type ?? 'any')
      : input.mode === 'literal'
        ? (input.literalType ?? 'string')
        : 'any';
  if (input.mode === 'field') return fields.find((field) => field.path === input.value)?.items ?? 'any';
  if (input.mode === 'literal') return input.itemType ?? 'string';

  return 'any';
}

export function validPolicyTimestamp(value: string): boolean {
  if (!BUILDER_TIMESTAMP.test(value) || !Number.isFinite(Date.parse(value))) return false;

  const [year, month, day] = value.slice(0, 10).split('-').map(Number);
  const date = new Date(0);

  date.setUTCFullYear(year, month - 1, day);

  return date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
}

export function readNativeRule(value: Json): NativeRuleDraft {
  const original = policyObject(value);

  for (const group of ['where', 'unless']) {
    const invalidConditionGroup =
      original[group] !== undefined &&
      (!Array.isArray(original[group]) || original[group].some((item) => typeof item !== 'string'));

    if (invalidConditionGroup)
      throw new Error('This rule has malformed conditions. Use Source to correct them without changing other rules.');
  }

  if (original.approvals != null) {
    const approvals = policyObject(original.approvals);

    if (!Array.isArray(approvals.approvers) || approvals.approvers.some((item) => typeof item !== 'string'))
      throw new Error('This rule has malformed approval settings. Use Source to correct them.');
    if (!Number.isSafeInteger(approvals.threshold))
      throw new Error('This rule has malformed approval settings. Use Source to correct them.');
  }

  const where = Array.isArray(original.where)
    ? original.where.filter((item): item is string => typeof item === 'string')
    : [];
  const unless = Array.isArray(original.unless)
    ? original.unless.filter((item): item is string => typeof item === 'string')
    : [];
  const approvals = policyObject(original.approvals);
  const disabled = where[0]?.trim() === 'false';

  return {
    original,
    id: typeof original.id === 'string' ? original.id : '',
    mode: disabled ? 'disabled' : where.length ? 'conditions' : 'always',
    where: disabled ? where.slice(1) : where,
    unless,
    approvers: Array.isArray(approvals.approvers)
      ? approvals.approvers.filter((item): item is string => typeof item === 'string')
      : [],
    threshold: typeof approvals.threshold === 'number' ? String(approvals.threshold) : '1'
  };
}

export function writeNativeRule(
  document: JsonObject,
  location: NativeRuleLocation,
  draft: NativeRuleDraft,
  aliases?: JsonObject
): JsonObject {
  if (!draft.id.trim()) throw new Error('Give this rule a name.');
  if (draft.mode === 'conditions' && !draft.where.length)
    throw new Error('Add a condition or explicitly choose Every request.');

  const policy = policyObject(document.policy);

  if (
    ['allow', 'deny'].some((outcome) =>
      (Array.isArray(policy[outcome]) ? policy[outcome] : []).some(
        (value, index) =>
          !(location.outcome === outcome && location.index === index) && policyObject(value).id === draft.id
      )
    )
  )
    throw new Error('Another rule already uses this name.');

  const rule: JsonObject = {
    ...draft.original,
    id: draft.id,
    where: draft.mode === 'disabled' ? ['false', ...draft.where] : draft.mode === 'always' ? [] : draft.where
  };

  if (draft.unless.length || 'unless' in draft.original) rule.unless = draft.unless;
  if (location.outcome === 'allow' && draft.approvers.length) {
    const threshold = Number(draft.threshold);

    if (!Number.isSafeInteger(threshold) || threshold < 1)
      throw new Error(`Require between 1 and ${draft.approvers.length} approvals.`);
    if (threshold > draft.approvers.length)
      throw new Error(`Require between 1 and ${draft.approvers.length} approvals.`);

    rule.approvals = { ...policyObject(draft.original.approvals), threshold, approvers: draft.approvers };
  } else if (location.outcome === 'allow') delete rule.approvals;

  const values = policy[location.outcome];
  const rows = [...(Array.isArray(values) ? values : [])];

  rows[location.index] = rule;

  return { ...document, policy: { ...policy, ...(aliases ? { approvers: aliases } : {}), [location.outcome]: rows } };
}
