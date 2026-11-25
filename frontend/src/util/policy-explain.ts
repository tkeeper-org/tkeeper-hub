import { BUILDER_CAMEL_WORDS } from '../constant/policy-builder.ts';
import { EDICT_LABEL_SEPARATORS } from '../constant/edict.ts';
import { FIRST_CHARACTER } from '../constant/text.ts';
import {
  EXPLAIN_QUOTED_PATH,
  EXPLAIN_EXTENSION_STATE,
  EXPLAIN_TRANSACTION_PREFIX,
  EXPLAIN_EXPONENT,
  EXPLAIN_ABBREVIATION_PREFIX,
  EXPLAIN_INDEFINITE_ARTICLE,
  EXPLAIN_ARITHMETIC,
  EXPLAIN_BYTES,
  EXPLAIN_CEL_TYPES,
  EXPLAIN_CONVERSIONS,
  EXPLAIN_EFFECT_UNITS,
  EXPLAIN_EMPTY_ALL,
  EXPLAIN_IDENTIFIER,
  EXPLAIN_MONEY_UNITS,
  EXPLAIN_NETWORK,
  EXPLAIN_NUMERIC_HELPER,
  EXPLAIN_PATH,
  EXPLAIN_TIME_CLOCK,
  EXPLAIN_UINT,
  EXPLAIN_UNITS
} from '../constant/policy-explain.ts';
import { POLICY_COMPARE_WORDS, POLICY_INPUT_LABELS, POLICY_NUMBER_LITERAL } from '../constant/policy-language.ts';
import { POLICY_NATIVE_EFFECTS } from '../constant/policy-function-form.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type {
  ExplainedPolicyExpression,
  PolicyExplainScope,
  PolicyPhrase,
  RegistryPolicyMeaning
} from '../model/policy-explain.ts';
import type { VerdictFunction, VerdictValueType } from '../model/verdict-catalog.ts';
import { functionsForAuthority, rootsForAuthority } from './verdict-catalog.ts';

const asObject = (value: unknown): JsonObject =>
  value && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : {};

const label = (name: string) =>
  POLICY_INPUT_LABELS[name] ??
  name
    .replace(BUILDER_CAMEL_WORDS, '$1 $2')
    .replaceAll(EDICT_LABEL_SEPARATORS, ' ')
    .replace(FIRST_CHARACTER, (first) => first.toUpperCase());

const phrase = (text: string, type: PolicyPhrase['type'], notes: string[] = []): PolicyPhrase => ({
  text,
  type,
  notes
});

const conditionText = (value: PolicyPhrase) =>
  value.path && value.type === 'bool'
    ? `${value.text} is yes`
    : typeof value.literal === 'boolean'
      ? value.literal
        ? 'Always true'
        : 'Never true'
      : value.text;

const notesOf = (values: PolicyPhrase[]) => [...new Set(values.flatMap((value) => value.notes))];

export function explainExpression(source: string, document: JsonObject): ExplainedPolicyExpression {
  const value = read(source, document, {}, 0);

  return {
    text: value?.type === 'bool' ? conditionText(value) : null,
    notes: value?.type === 'bool' ? [...new Set(value.notes)] : []
  };
}

export function registryPolicyMeaning(document: JsonObject): RegistryPolicyMeaning {
  const policy = asObject(document.policy);
  const allow = (Array.isArray(policy.allow) ? policy.allow : [])
    .map(asObject)
    .filter(
      (rule) =>
        !(
          Array.isArray(rule.where) && rule.where.some((value) => typeof value === 'string' && value.trim() === 'false')
        ) &&
        !(
          Array.isArray(rule.unless) &&
          rule.unless.some((value) => typeof value === 'string' && value.trim() === 'true')
        )
    );
  const deny = Array.isArray(policy.deny) ? policy.deny.length : 0;
  const first = allow[0];
  const condition =
    first && Array.isArray(first.where) && typeof first.where[0] === 'string'
      ? explainExpression(first.where[0], document).text
      : null;
  const summary =
    allow.length === 0 && policy.fallback === 'DENY'
      ? 'This authority blocks every request.'
      : allow.length === 1
        ? `${condition ? `Allowed case: ${condition}` : 'One allowed case'}${first && Array.isArray(first.where) && first.where.length > 1 ? `; plus ${first.where.length - 1} other ${first.where.length === 2 ? 'check' : 'checks'}` : ''}${deny ? `. ${deny} blocking ${deny === 1 ? 'case takes' : 'cases take'} priority.` : '.'}`
        : `${allow.length} alternative allowed cases${deny ? `; ${deny} blocking ${deny === 1 ? 'case takes' : 'cases take'} priority` : ''}.${policy.fallback === 'ALLOW' ? ' Unmatched requests are allowed.' : policy.fallback === 'REQUIRES_APPROVAL' ? ' Unmatched requests require fallback approvals.' : ''}`;
  const fallbackNote =
    policy.fallback === 'ALLOW'
      ? ' Unmatched requests are allowed.'
      : policy.fallback === 'REQUIRES_APPROVAL'
        ? ' Unmatched requests require fallback approvals.'
        : '';

  return {
    title:
      typeof asObject(document.metadata).title === 'string'
        ? String(asObject(document.metadata).title)
        : typeof document.id === 'string'
          ? label(document.id)
          : 'Policy',
    type: typeof document.type === 'string' ? document.type : '',
    version: typeof document.version === 'string' ? document.version : '',
    summary: summary.includes('Unmatched requests') ? summary : summary + fallbackNote
  };
}

export function splitPolicyExpression(source: string, delimiter: string): string[] | null {
  const parts: string[] = [];
  const stack: string[] = [];

  let quote = '';
  let escaped = false;
  let start = 0;

  for (let index = 0; index < source.length; index++) {
    const character = source[index];

    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = '';

      continue;
    }
    if (character === '"' || character === "'") quote = character;
    else if ('([{'.includes(character)) stack.push(character);
    else if (')]}'.includes(character)) {
      const opening = stack.pop();

      if (!opening || '([{'.indexOf(opening) !== ')]}'.indexOf(character)) return null;
    } else if (!stack.length && source.startsWith(delimiter, index)) {
      parts.push(source.slice(start, index).trim());
      start = index + delimiter.length;
      index += delimiter.length - 1;
    }
  }

  if (quote || stack.length) return null;

  parts.push(source.slice(start).trim());

  return parts;
}

function stringValue(source: string): string | null {
  const quote = source[0];

  if (!['"', "'"].includes(quote) || source.at(-1) !== quote) return null;

  let result = '';

  for (let index = 1; index < source.length - 1; index++) {
    const character = source[index];

    if (character === quote || character === '\n') return null;
    if (character === '\r') return null;

    if (character !== '\\') {
      result += character;

      continue;
    }

    const escapes: Record<string, string> = { n: '\n', r: '\r', t: '\t', '\\': '\\', '"': '"', "'": "'" };
    const escaped = source[++index];

    if (index >= source.length - 1 || !Object.hasOwn(escapes, escaped)) return null;

    result += escapes[escaped];
  }

  return result;
}

function literal(value: Json): PolicyPhrase | null {
  if (typeof value === 'string')
    return {
      ...phrase(`“${value}”`, 'string'),
      literal: value,
      ...(POLICY_NUMBER_LITERAL.test(value) ? { numeric: value } : {})
    };
  if (typeof value === 'number')
    return {
      ...phrase(String(value), Number.isInteger(value) ? 'int' : 'double'),
      literal: value,
      numeric: String(value)
    };
  if (typeof value === 'boolean') return { ...phrase(value ? 'yes' : 'no', 'bool'), literal: value };
  if (value === null) return { ...phrase('empty', 'null'), literal: null };

  if (Array.isArray(value)) {
    const items = value.map(literal);

    return items.every((item) => item !== null)
      ? {
          ...phrase(
            items.length ? `the list [${items.map((item) => item!.text).join(', ')}]` : 'an empty list',
            'list'
          ),
          literal: value
        }
      : null;
  }

  const properties = Object.entries(value).map(([key, value]) => {
    const item = literal(value);

    return item ? { key, value: item } : null;
  });

  return properties.every(Boolean)
    ? {
        ...phrase(
          properties.length
            ? `the properties {${properties.map((item) => `${label(item!.key)}: ${item!.value.text}`).join('; ')}}`
            : 'an empty object',
          'object'
        ),
        literal: value,
        properties: properties as NonNullable<PolicyPhrase['properties']>
      }
    : null;
}

function field(source: string, document: JsonObject, scope: PolicyExplainScope): PolicyPhrase | null {
  if (!EXPLAIN_PATH.test(source)) return null;

  const variables = asObject(asObject(document.policy).variables);

  if (Object.hasOwn(variables, source)) return literal(variables[source]);

  const normalized = source.replace(EXPLAIN_QUOTED_PATH, (_, key: string) => `.${stringValue(key) ?? ''}`);
  const roots = rootsForAuthority(String(document.type), asObject(document.config));
  const known = roots.find((item) => item.path === normalized);
  const extensionState = EXPLAIN_EXTENSION_STATE.exec(normalized);
  const knownExtensionState =
    !known &&
    document.type === 'x509.tbs-certificate' &&
    extensionState &&
    extensionState[1] !== 'byOid' &&
    roots.some((item) => item.path === `extensions.${extensionState[1]}` && item.type === 'object');

  if (knownExtensionState)
    return {
      ...phrase(
        `${label(extensionState[1])} ${extensionState[2] === 'present' ? 'is present' : extensionState[2] === 'critical' ? 'is critical' : 'encoded value'}`,
        extensionState[2] === 'valueHex' ? 'string' : 'bool'
      ),
      path: normalized
    };

  if (known) {
    const unit = EXPLAIN_UNITS[String(document.type)]?.[normalized.replace(EXPLAIN_TRANSACTION_PREFIX, '')];
    let nullable = known.optional === true;

    if (document.type === 'custom') {
      let schema = asObject(asObject(document.config).fields);
      let definition: JsonObject = {};

      for (const segment of normalized.split('.')) {
        definition = asObject(schema[segment]);
        schema = asObject(definition.fields);
      }

      nullable =
        definition.nullable === true ||
        (definition.required === false && (definition.default === undefined || definition.default === null));
    }

    return {
      ...phrase(
        `${POLICY_INPUT_LABELS[normalized] ?? (document.type === 'custom' ? label(normalized) : known.label)}${unit ? ` in ${unit}` : ''}`,
        known.type,
        nullable ? [`${label(normalized)} may be empty. Checks requiring a concrete value can fail evaluation.`] : []
      ),
      path: normalized
    };
  }

  const [root, ...path] = normalized.split('.');

  if (scope[root]) {
    let schema = scope[root].schema;

    for (const key of path) {
      if (schema?.type === 'object' && !Object.hasOwn(asObject(schema.fields), key)) return null;

      schema = asObject(asObject(schema?.fields)[key]);
    }

    return {
      ...phrase(
        path.length ? `${label(path.join('.'))} of ${scope[root].label}` : scope[root].label,
        path.length && typeof schema?.type === 'string'
          ? (schema.type as VerdictValueType)
          : path.length
            ? 'any'
            : scope[root].type
      ),
      path: normalized
    };
  }

  const paymentIdentity =
    ['merchants', 'methods'].includes(root) &&
    (document.type === 'ap2.mandate' || document.type === 'mcintent.mandate');

  if (paymentIdentity) {
    const definition = asObject(asObject(document.config)[root])[path.join('.')];
    const hasIdentityDefinition = definition && typeof definition === 'object' && !Array.isArray(definition);

    if (hasIdentityDefinition) {
      const value = literal(definition);

      if (value) return { ...value, text: `${label(path.join('.'))}: ${value.text}`, path: normalized };
    }
  }

  return null;
}

function read(source: string, document: JsonObject, scope: PolicyExplainScope, depth: number): PolicyPhrase | null {
  source = source.trim();

  if (!source || source.length > 8000) return null;
  if (depth > 24 || !splitPolicyExpression(source, '\u0000')) return null;
  if (source === 'true' || source === 'false') return literal(source === 'true');
  if (source === 'null') return literal(null);

  const string = stringValue(source);

  if (string !== null) return literal(string);
  if (POLICY_NUMBER_LITERAL.test(source))
    return {
      ...phrase(source, source.includes('.') || EXPLAIN_EXPONENT.test(source) ? 'double' : 'int'),
      numeric: source
    };
  if (EXPLAIN_UINT.test(source)) return { ...phrase(source.slice(0, -1), 'uint'), numeric: source.slice(0, -1) };

  const bytes = EXPLAIN_BYTES.exec(source);

  if (bytes)
    return phrase(
      `the binary value ${bytes[1].replaceAll('\\x', '') || '(empty)'} (${bytes[1].length / 4} bytes)`,
      'bytes'
    );

  if (source.startsWith('(') && source.endsWith(')')) {
    const inner = source.slice(1, -1);

    if (splitPolicyExpression(inner, '\u0000')) return read(inner, document, scope, depth + 1);
  }

  for (const operator of ['||', '&&']) {
    const parts = splitPolicyExpression(source, operator);

    if (parts && parts.length > 1) {
      const values = parts.map((part) => read(part, document, scope, depth + 1));

      if (!values.every((value) => value?.type === 'bool')) return null;

      return phrase(
        `${operator === '&&' ? 'All of these' : 'At least one of these'}: ${values.map((value) => `(${conditionText(value!)})`).join('; ')}`,
        'bool',
        notesOf(values as PolicyPhrase[])
      );
    }
  }

  const comparison = readComparison(source, document, scope, depth);

  if (comparison) return comparison;

  if (source.startsWith('!') && source[1] !== '=') {
    const value = read(source.slice(1), document, scope, depth + 1);

    if (!value || value.type !== 'bool') return null;

    return value.path
      ? phrase(`${value.text} is no`, 'bool', value.notes)
      : phrase(`This must be false: (${conditionText(value)})`, 'bool', value.notes);
  }

  const call = readCall(source);

  if (call) return explainCall(call.name, call.args, document, scope, depth + 1);

  if (source.startsWith('[') && source.endsWith(']')) {
    const parts = source.slice(1, -1).trim() ? splitPolicyExpression(source.slice(1, -1), ',') : [];

    if (!parts) return null;

    const values = parts.map((part) => read(part, document, scope, depth + 1));

    return values.every(Boolean)
      ? {
          ...phrase(
            values.length ? `the list [${values.map((value) => value!.text).join(', ')}]` : 'an empty list',
            'list',
            notesOf(values as PolicyPhrase[])
          ),
          ...(values.every((value) => value!.literal !== undefined)
            ? { literal: values.map((value) => value!.literal!) }
            : {})
        }
      : null;
  }
  if (source.startsWith('{') && source.endsWith('}')) {
    const entries = source.slice(1, -1).trim() ? splitPolicyExpression(source.slice(1, -1), ',') : [];

    if (!entries) return null;

    const values = entries.map((entry) => {
      const pair = splitPolicyExpression(entry, ':');
      const key = pair?.length === 2 ? stringValue(pair[0]) : null;
      const value = pair?.length === 2 ? read(pair[1], document, scope, depth + 1) : null;

      return key !== null && value ? { key, value } : null;
    });

    if (!values.every(Boolean)) return null;

    return {
      ...phrase(
        values.length
          ? `the properties {${values.map((item) => `${label(item!.key)}: ${item!.value.text}`).join('; ')}}`
          : 'an empty object',
        'object',
        notesOf(values.map((item) => item!.value))
      ),
      properties: values as NonNullable<PolicyPhrase['properties']>,
      ...(!values.length ? { literal: {} } : {})
    };
  }

  const value = field(source, document, scope);

  return value ?? (EXPLAIN_CEL_TYPES.has(source) ? phrase(`CEL type “${source}”`, 'type') : null);
}

function readComparison(
  source: string,
  document: JsonObject,
  scope: PolicyExplainScope,
  depth: number
): PolicyPhrase | null {
  for (const operator of ['==', '!=', '<=', '>=', '<', '>', ' in ']) {
    const parts = splitPolicyExpression(source, operator);
    const invalidComparison =
      !parts ||
      parts.length !== 2 ||
      (operator === '<' && parts[1].startsWith('=')) ||
      (operator === '>' && parts[1].startsWith('='));

    if (invalidComparison) continue;

    const left = read(parts[0], document, scope, depth + 1);
    const right = read(parts[1], document, scope, depth + 1);

    if (!left || !right) return null;

    let words = operator === ' in ' ? 'is included in' : POLICY_COMPARE_WORDS[operator];
    const unsupportedTextOrdering =
      left.type === 'string' && right.type === 'string' && ['<', '<=', '>', '>='].includes(operator);

    if (unsupportedTextOrdering)
      words = {
        '<': 'sorts alphabetically before',
        '<=': 'sorts alphabetically before or equals',
        '>': 'sorts alphabetically after',
        '>=': 'sorts alphabetically after or equals'
      }[operator]!;

    return phrase(`${left.text} ${words} ${right.text}`, 'bool', notesOf([left, right]));
  }

  return null;
}

function readCall(source: string): { name: string; args: string[] } | null {
  if (!source.endsWith(')')) return null;

  let depth = 0;
  let quote = '';
  let escaped = false;
  let start = -1;

  for (let index = 0; index < source.length; index++) {
    const character = source[index];

    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = '';

      continue;
    }
    if (character === '"' || character === "'") quote = character;
    else if (character === '(') {
      if (depth === 0) start = index;

      depth++;
    } else if (character === ')') {
      depth--;

      const closedRootCall = depth === 0 && index === source.length - 1 && start > 0;

      if (closedRootCall) {
        const input = source.slice(start + 1, -1);
        const args = input.trim() ? splitPolicyExpression(input, ',') : [];

        return args ? { name: source.slice(0, start), args } : null;
      }
    }
  }

  return null;
}

function explainCall(
  name: string,
  args: string[],
  document: JsonObject,
  scope: PolicyExplainScope,
  depth: number
): PolicyPhrase | null {
  const functions = functionsForAuthority(String(document.type));
  let selected = functions.find(
    (fn) => fn.receiver !== 'value' && fn.name === name && fn.arguments.length === args.length
  );
  let receiver: PolicyPhrase | null = null;

  if (!selected) {
    const dot = name.lastIndexOf('.');

    if (dot < 0) return null;

    const receiverSource = name.slice(0, dot);
    const member = name.slice(dot + 1);

    receiver = read(receiverSource, document, scope, depth + 1);

    if (!receiver) return null;

    selected = functions.find(
      (fn) =>
        fn.receiver === 'value' &&
        fn.name === `value.${member}` &&
        fn.arguments.length === args.length &&
        (fn.receiverType === receiver!.type || fn.receiverType === 'any')
    );

    if (!selected) return null;
    if (['all', 'exists', 'exists_one', 'filter', 'map', 'sortBy'].includes(member))
      return collectionRule(member, receiver, args, document, scope, depth);
  }
  if (name === 'has') {
    const value = field(args[0], document, scope);

    return value ? phrase(`${value.text} is present`, 'bool') : null;
  }

  const values = args.map((arg) => read(arg, document, scope, depth + 1));

  if (!values.every(Boolean)) return null;

  const inputs = values as PolicyPhrase[];

  return functionPhrase(selected, inputs, receiver, document);
}

function collectionRule(
  member: string,
  receiver: PolicyPhrase,
  args: string[],
  document: JsonObject,
  scope: PolicyExplainScope,
  depth: number
): PolicyPhrase | null {
  if (!EXPLAIN_IDENTIFIER.test(args[0])) return null;

  const itemLabel = `each entry in ${receiver.text}`;
  let schema = asObject(asObject(document.config).fields);
  let definition: JsonObject = {};

  for (const segment of receiver.path?.split('.') ?? []) {
    definition = asObject(schema[segment]);
    schema = asObject(definition.fields);
  }

  const item = asObject(definition.items);
  const local = {
    ...scope,
    [args[0]]: {
      label: itemLabel,
      type: typeof item.type === 'string' ? (item.type as VerdictValueType) : ('any' as VerdictValueType),
      schema: item
    }
  };
  const predicate = read(args[1], document, local, depth + 1);

  if (!predicate) return null;

  const notes = notesOf([receiver, predicate]);

  if (member === 'map' || member === 'sortBy') {
    const transformed = args.length === 3 ? read(args[2], document, local, depth + 1) : predicate;

    if (!transformed) return null;
    if (args.length === 3 && predicate.type !== 'bool') return null;

    return phrase(
      member === 'sortBy'
        ? `${receiver.text} sorted by ${predicate.text}`
        : args.length === 3
          ? `values of ${transformed.text}, keeping entries where (${conditionText(predicate)})`
          : `values of ${transformed.text} for every entry`,
      'list',
      notesOf([receiver, predicate, transformed])
    );
  }

  if (predicate.type !== 'bool') return null;
  if (member === 'filter')
    return phrase(`entries in ${receiver.text} where (${conditionText(predicate)})`, 'list', notes);

  const words = member === 'all' ? 'Every entry' : member === 'exists' ? 'At least one entry' : 'Exactly one entry';

  return phrase(`${words} in ${receiver.text} satisfies (${conditionText(predicate)})`, 'bool', [
    ...notes,
    ...(member === 'all' ? [EXPLAIN_EMPTY_ALL] : [])
  ]);
}

function functionPhrase(
  fn: VerdictFunction,
  values: PolicyPhrase[],
  receiver: PolicyPhrase | null,
  document: JsonObject
): PolicyPhrase | null {
  const notes = notesOf(values.concat(receiver ? [receiver] : []));

  const text = values.map((value) => value.text);
  const number = (index: number) => values[index].numeric ?? text[index];

  const [family, operation] = fn.name.split('.');

  const make = (description: string, extra: string[] = []) => phrase(description, fn.returns, [...notes, ...extra]);

  const comparison = EXPLAIN_NUMERIC_HELPER.exec(fn.name);

  if (comparison)
    return make(
      `${text[0]} ${POLICY_COMPARE_WORDS[comparison[2]]} ${number(1)}${comparison[1] === 'semver' ? ' by software version order' : ''}`
    );

  if (['decimal', 'bigint', 'semver'].includes(family)) {
    if (operation === 'between')
      return make(
        `${text[0]} is between ${number(1)} and ${number(2)}, including both limits${family === 'semver' ? ', by software version order' : ''}`
      );
    if (operation === 'compare')
      return make(`comparison of ${text[0]} with ${text[1]} (−1 when lower, 0 when equal, 1 when higher)`);
    if (operation === 'isValid') return make(`${text[0]} is a valid software version`);
    if (operation === 'from')
      return make(`${family === 'decimal' ? 'exact decimal' : 'exact whole-number'} value of ${text[0]}`);
    if (operation === 'abs')
      return make(
        `absolute value of ${text[0]}`,
        family === 'decimal'
          ? ['Decimal absolute values use DECIMAL128 precision (34 significant digits); results can round.']
          : []
      );
    if (operation === 'round')
      return make(`${text[0]} rounded to ${number(1)} decimal places, with half values rounded away from zero`);
    if (EXPLAIN_ARITHMETIC[operation])
      return make(
        operation === 'add'
          ? `sum of ${text[0]} and ${text[1]}`
          : operation === 'sub'
            ? `${text[0]} minus ${text[1]}`
            : operation === 'mul'
              ? `${text[0]} multiplied by ${text[1]}`
              : operation === 'div'
                ? `${text[0]} divided by ${text[1]}`
                : `remainder when ${text[0]} is divided by ${text[1]}`,
        [
          ...(family === 'decimal'
            ? ['Decimal calculations use DECIMAL128 precision (34 significant digits); results can round.']
            : []),
          ...(operation === 'div' || operation === 'mod' ? ['A zero divisor fails evaluation.'] : [])
        ]
      );
  }

  if (family === 'ip') return make(`${text[0]} is ${EXPLAIN_NETWORK[operation]}`);
  if (family === 'cidr')
    return make(
      operation === 'contains'
        ? `Network ${text[0]} contains ${text[1]}`
        : `${text[0]} belongs to ${operation === 'matchesAny' ? 'at least one network in' : 'network'} ${text[1]}`,
      ['Invalid IP addresses or networks fail this check.']
    );

  if (family === 'crypto') {
    if (operation === 'isHex' || operation === 'isUuid')
      return make(`${text[0]} is valid ${operation === 'isHex' ? 'hexadecimal text' : 'UUID text'}`);
    if (operation === 'uuidEq') return make(`${text[0]} and ${text[1]} are the same UUID after normalization`);
    if (operation === 'uuid') return make(`normalized UUID of ${text[0]}`);
    if (operation === 'hex') return make(`normalized hexadecimal encoding of ${text[0]}`);

    return make(`${operation === 'digest' ? `${text[1]} digest` : `${operation.toUpperCase()} digest`} of ${text[0]}`, [
      'A digest comparison does not verify a signature or authenticate the source.'
    ]);
  }
  if (family === 'time') {
    if (operation === 'now') return make('current time', [EXPLAIN_TIME_CLOCK]);
    if (operation === 'parse') return make(`timestamp represented by ${text[0]}`);
    if (operation === 'before' || operation === 'after') return make(`${text[0]} is ${operation} ${text[1]}`);
    if (operation === 'between')
      return make(`${text[0]} is between ${text[1]} and ${text[2]}, including both instants`);
    if (operation === 'durationSeconds') return make(`Whole seconds from ${text[0]} to ${text[1]}`);
    if (operation.startsWith('age'))
      return make(`whole ${operation.slice(3).toLowerCase()} from ${text[0]} to ${text[1]}`);
  }

  if (family === 'lists' && operation === 'range') return make(`whole numbers from zero through ${text[0]} minus one`);

  if (family === 'lists') {
    if (operation === 'size') return make(`number of entries in ${text[0]}`);
    if (operation === 'first' || operation === 'last')
      return make(`${operation} entry in ${text[0]}`, [
        'An empty list has no first or last entry and fails evaluation.'
      ]);
    if (operation === 'isEmpty' || operation === 'nonEmpty')
      return make(`${text[0]} ${operation === 'isEmpty' ? 'is empty' : 'contains at least one item'}`);
    if (operation === 'contains') return make(`${text[0]} contains ${text[1]}`);
    if (operation === 'containsAny') return make(`${text[0]} contains at least one value from ${text[1]}`);
    if (operation === 'containsAll')
      return make(`${text[0]} includes every value from ${text[1]}`, [
        'An empty list of required values satisfies this check.'
      ]);
    if (operation === 'containsNone') return make(`${text[0]} contains none of the values from ${text[1]}`);
    if (operation === 'hasOnly') return make(`Every item in ${text[0]} is among ${text[1]}`, [EXPLAIN_EMPTY_ALL]);
    if (operation === 'concat') return make(`${text[0]} followed by ${text[1]}`);
    if (operation === 'without') return make(`${text[0]} with every value in ${text[1]} removed`);
    if (operation === 'distinct') return make(`distinct entries in ${text[0]}, keeping their first occurrence`);
  }
  if (family === 'effect') {
    const type = typeof values[1]?.literal === 'string' ? values[1].literal : null;
    const nativeEffects = POLICY_NATIVE_EFFECTS[String(document.type)] ?? [];
    const nativeEffect = type ? nativeEffects.find((effect) => effect.type === type) : undefined;

    const effectName = (type: string) => {
      const name = nativeEffects.find((effect) => effect.type === type)?.label;

      return name
        ? EXPLAIN_ABBREVIATION_PREFIX.test(name)
          ? name
          : name.replace(FIRST_CHARACTER, (character) => character.toLowerCase())
        : `“${type}” effect`;
    };

    const effect = type ? effectName(type) : `effect of type ${text[1]}`;
    const unit = type ? EXPLAIN_EFFECT_UNITS[String(document.type)]?.[type] : undefined;

    if (operation === 'types') return make(`types of every effect in ${text[0]}, in order`);
    if (['has', 'none', 'one'].includes(operation))
      return make(
        `There ${operation === 'none' ? 'is no' : operation === 'one' ? 'is exactly one' : 'is at least one'} ${effect} in ${text[0]}`
      );
    if (operation === 'count') return make(`number of ${effect}s in ${text[0]}`);
    if (operation === 'of') return make(`${effect}s from ${text[0]}`);

    if (operation === 'onlyTypes') {
      const scope = values[0].path === 'effects' ? 'Every effect' : `Every effect in ${text[0]}`;
      const types = values[1].literal;

      if (!Array.isArray(types) || types.some((type) => typeof type !== 'string'))
        return make(`${scope} has one of these types: ${text[1]}`, [EXPLAIN_EMPTY_ALL]);
      if (!types.length)
        return make(values[0].path === 'effects' ? 'No effects are present' : `${text[0]} contains no effects`);

      const names = types.map((type) => effectName(String(type)));
      const options = names.map((name) => `${EXPLAIN_INDEFINITE_ARTICLE.test(name) ? 'an' : 'a'} ${name}`);

      return make(`${scope} is ${options.join(' or ')}`, [EXPLAIN_EMPTY_ALL]);
    }
    if (operation === 'all' || operation === 'any') {
      const scope = values[0].path === 'effects' ? '' : ` in ${text[0]}`;
      const criteria = values[2]?.literal;
      const empty =
        criteria !== null &&
        typeof criteria === 'object' &&
        !Array.isArray(criteria) &&
        Object.keys(criteria).length === 0;

      if (empty) return make(`At least one ${effect} exists${scope}`);

      const properties = values[2]?.properties;

      if (properties?.length) {
        const matches = properties
          .map(
            (property) =>
              `${nativeEffect?.fields.find((field) => field.name === property.key)?.label ?? label(property.key)} is ${property.value.text}`
          )
          .join(' and ');

        return make(
          operation === 'all'
            ? `At least one ${effect} exists${scope}; for each one, ${matches}`
            : `At least one ${effect} exists${scope} where ${matches}`
        );
      }

      return make(
        operation === 'all'
          ? `At least one ${effect} exists${scope}, and every effect of that type${scope} matches ${text[2]}`
          : `At least one ${effect}${scope} matches ${text[2]}`
      );
    }

    if (operation === 'values')
      return make(`${text[2]} values from ${effect}s; entries missing this field are skipped`);
    if (operation === 'amount' || operation === 'sum')
      return make(
        `Total ${operation === 'amount' ? 'amount' : `of ${text[2]}`} of ${effect}s ${unit ? `in ${unit}` : 'in exact integer units'}`,
        ['Every matching summed field must be present and an integer. An empty matching set sums to zero.']
      );
  }

  if (['payment', 'checkout', 'request', 'delegation'].includes(family)) return paymentPhrase(fn, values, notes);
  if (receiver) return receiverPhrase(fn, receiver, values, notes);

  if (fn.name === 'size') {
    if (!['list', 'object', 'string', 'bytes', 'any'].includes(values[0].type)) return null;

    return make(
      `${values[0].type === 'string' ? 'Number of characters' : values[0].type === 'bytes' ? 'Number of bytes' : 'Number of items'} in ${text[0]}`
    );
  }

  if (fn.name === 'matches')
    return make(`${text[0]} matches regular expression ${text[1]}`, [
      'Uses RE2 regular expressions. An invalid pattern fails evaluation.'
    ]);
  if (EXPLAIN_CONVERSIONS[fn.name]) return make(`${EXPLAIN_CONVERSIONS[fn.name]} of ${text[0]}`);

  return null;
}

function paymentPhrase(fn: VerdictFunction, values: PolicyPhrase[], notes: string[]): PolicyPhrase | null {
  const [receiver, operation] = fn.name.split('.');

  const make = (text: string, extra: string[] = []) => phrase(text, fn.returns, [...notes, ...extra]);

  const amount = values[0]?.numeric ?? values[0]?.text.replaceAll('“', '').replaceAll('”', '');
  const currency = typeof values[1]?.literal === 'string' ? values[1].literal : values[1]?.text;

  if (['payeeIs', 'methodIs', 'merchantIs'].includes(operation)) {
    const value = values[0];

    if (value.type !== 'object') return null;

    const target =
      receiver === 'checkout' ? 'Checkout merchant' : operation === 'methodIs' ? 'Payment method' : 'Payment recipient';
    const identity =
      value.literal && typeof value.literal === 'object' && !Array.isArray(value.literal)
        ? Object.entries(value.literal)
            .map(([key, value]) => `${label(key)} “${String(value)}”`)
            .join(', ')
        : value.text;

    return make(
      `${target} matches ${value.path ? `${label(value.path.split('.').slice(1).join('.'))}: ` : ''}${identity}`,
      ['Every supplied identity criterion must match. A display name alone does not identify a merchant.']
    );
  }

  if (operation === 'totalAtMost')
    return make(`All request amounts are known, use only ${currency}, and their combined total is at most ${amount}`, [
      EXPLAIN_MONEY_UNITS,
      'Mixed currencies and unpriced actions such as delegations fail this check. This is a per-request total, not a daily or monthly budget.'
    ]);
  if (['amountAtMost', 'amountAtLeast', 'amountEquals'].includes(operation))
    return make(
      `This payment is in ${currency} and is ${operation === 'amountAtMost' ? 'at most' : operation === 'amountAtLeast' ? 'at least' : 'exactly'} ${amount}`,
      [EXPLAIN_MONEY_UNITS]
    );
  if (operation === 'maxAmountAtMost')
    return make(
      `Future payment permission explicitly fixes an amount or maximum in ${currency} no greater than ${amount}`,
      [
        EXPLAIN_MONEY_UNITS,
        'Missing bounds fail this check. The application enforces the delegated permissions on later payments.'
      ]
    );
  if (operation === 'hasOnlyConstraints')
    return make(`Every proposed future constraint has a type in ${values[0].text}`, [
      'This checks constraint types. Separate bound checks are needed to require merchant, method or amount limits.'
    ]);
  if (['merchantsLimitedTo', 'payeesLimitedTo', 'methodsLimitedTo'].includes(operation))
    return make(
      `Future ${operation === 'merchantsLimitedTo' ? 'merchants' : operation === 'payeesLimitedTo' ? 'payment recipients' : 'payment methods'} are explicitly restricted, and every candidate is among ${values[0].text}`,
      ['Both the proposed bounds and the allowed identity list must be nonempty. Missing bounds fail this check.']
    );

  return null;
}

function receiverPhrase(
  fn: VerdictFunction,
  receiver: PolicyPhrase,
  values: PolicyPhrase[],
  notes: string[]
): PolicyPhrase | null {
  const member = fn.name.slice(fn.name.lastIndexOf('.') + 1);
  const input = receiver.text;
  const args = values.map((value) => value.text);

  const make = (text: string, extra: string[] = []) => phrase(text, fn.returns, [...notes, ...extra]);

  if (member === 'contains')
    return make(`${input} contains the text ${args[0]}`, ['The text comparison is case-sensitive.']);
  if (member === 'startsWith' || member === 'endsWith')
    return make(`${input} ${member === 'startsWith' ? 'starts' : 'ends'} with ${args[0]}`, [
      'The text comparison is case-sensitive.'
    ]);
  if (member === 'matches')
    return make(`${input} matches regular expression ${args[0]}`, [
      'Uses RE2 regular expressions. An invalid pattern fails evaluation.'
    ]);
  if (member === 'size')
    return make(
      `number of ${receiver.type === 'string' ? 'characters' : receiver.type === 'bytes' ? 'bytes' : 'entries'} in ${input}`
    );
  if (member === 'slice') return make(`part of ${input} from index ${args[0]} included to index ${args[1]} excluded`);
  if (member === 'flatten') return make(`${input} flattened by ${args[0] ?? 'one'} ${args[0] ? 'levels' : 'level'}`);
  if (member === 'reverse') return make(`${input} in reverse order`);
  if (member === 'distinct') return make(`distinct entries of ${input}`);
  if (member === 'sort') return make(`${input} sorted in ascending order`);
  if (member.startsWith('get'))
    return make(
      `${fn.label.toLowerCase()} of ${input}${args.length ? ` using timezone ${args[0]}` : receiver.type === 'time' ? ' in UTC' : ''}`,
      [fn.description]
    );

  return null;
}
