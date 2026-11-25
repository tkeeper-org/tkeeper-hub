import assert from 'node:assert/strict';
import test from 'node:test';
import { VERDICT_FUNCTIONS } from '../src/constant/verdict-catalog.ts';
import { getVerdictCatalog } from '../src/util/verdict-catalog.ts';
import {
  defaultPolicyValue,
  policyBuilderFields,
  policyConditionExpression,
  policyFunctionResultType,
  policyValueExpression,
  readPolicyConditionChoice,
  validPolicyTimestamp
} from '../src/util/policy-rule-builder.ts';
import {
  policyFunctionDefault,
  policyFunctionForm,
  validatePolicyFunctionValues
} from '../src/util/policy-function-form.ts';

const literal = (value, literalType) => ({ mode: 'literal', value, ...(literalType ? { literalType } : {}) });

const field = (value) => ({ mode: 'field', value });

const values = {
  string: 'allowed',
  int: '2',
  uint: '2',
  double: '2.5',
  decimal: '2.50',
  bigint: '2',
  bool: 'true',
  time: '2026-10-14T12:00:00Z',
  duration: '3600s',
  bytes: 'AP8=',
  type: 'string'
};

function fixture(type = 'custom') {
  const config =
    type === 'custom'
      ? {
          fields: {
            recipient: { type: 'string' },
            amount: { type: 'decimal' },
            whole: { type: 'bigint' },
            count: { type: 'int' },
            deadline: { type: 'time' },
            binary: { type: 'bytes' },
            roles: { type: 'list', items: { type: 'string' } },
            customer: { type: 'object', fields: { name: { type: 'string' } } },
            ip: { type: 'string' },
            appVersion: { type: 'string' }
          },
          effects: [{ type: 'purchase', fields: { to: '$recipient', amount: '$whole' } }]
        }
      : { merchants: { shop: { id: 'shop-1' } }, methods: { card: { id: 'card-1' } } };
  const document = { type, config, policy: { variables: {} } };
  const catalog = getVerdictCatalog(type, config);

  return { document, fields: policyBuilderFields(document, catalog.fields), functions: catalog.functions };
}

test('every supported function signature round-trips through its controls after saving', () => {
  for (const fn of VERDICT_FUNCTIONS) {
    const { document, fields, functions } = fixture(fn.authorityTypes?.[0]);
    const value = policyFunctionDefault(fn, document, fields);
    const form = policyFunctionForm(fn);

    value.arguments = fn.arguments.map((argument, index) => {
      const widget = form.arguments[index].widget;
      const current = value.arguments[index];

      if (widget === 'binding') return { mode: 'expression', value: 'item' };
      if (widget === 'predicate') return { mode: 'expression', value: 'item == "allowed"' };
      if (widget === 'projection') return { mode: 'expression', value: 'item' };
      if (widget === 'effect-types') return literal('purchase');
      if (widget === 'effect-criteria')
        return { mode: 'literal', value: '', entries: [{ key: 'to', value: field('recipient') }] };
      if (widget === 'constraints') return literal('payment.amount_range');
      if (widget === 'identities')
        return {
          mode: 'literal',
          value: '',
          itemType: 'object',
          items: [field(argument.name === 'methods' ? 'methods.card' : 'merchants.shop')]
        };
      if ((current.mode === 'field' && current.value) || (current.mode === 'literal' && current.value)) return current;

      const type = form.arguments[index].type;

      if (type === 'list') return literal('allowed');
      if (type === 'object') return { mode: 'literal', value: '', entries: [] };
      if (type === 'expression') return { mode: 'expression', value: 'customer.name' };
      if (form.family === 'network') return literal(argument.name === 'cidr' ? '10.0.0.0/8' : '10.1.2.3');
      if (form.family === 'semver') return literal('1.4.0');
      if (type === 'any') return literal('2', 'string');

      return literal(values[type], argument.type === 'any' ? type : undefined);
    });

    if (fn.receiver === 'value' && value.receiver.mode === 'literal' && !value.receiver.value)
      value.receiver = literal(values[fn.receiverType] ?? '', fn.receiverType);

    validatePolicyFunctionValues(value, functions, document);

    const type = policyFunctionResultType(value, fields, functions);
    const right =
      type === 'list'
        ? defaultPolicyValue('list')
        : type === 'object'
          ? { mode: 'literal', value: '', entries: [] }
          : literal(values[type] ?? 'allowed', type === 'any' ? 'string' : undefined);
    const condition = { kind: 'function', left: value, right, operator: 'eq', negate: false };
    const source = policyConditionExpression(condition, fields, functions);
    const reopened = readPolicyConditionChoice(source, fields, functions);

    assert.notEqual(reopened.kind, 'expression', `${fn.id}: ${source}`);
    assert.equal(policyConditionExpression(reopened, fields, functions), source, fn.id);
  }
});

test('numeric list candidates stay numeric in CEL rather than becoming text', () => {
  const { fields, functions } = fixture();
  const exact = policyValueExpression(literal('9007199254740993', 'bigint'), 'any', fields, functions);

  assert.equal(exact.source, 'bigint.from("9007199254740993")');

  const decimals = {
    mode: 'literal',
    value: '',
    itemType: 'decimal',
    items: [literal('1.0000000000000001'), literal('2.0')]
  };

  assert.equal(
    policyValueExpression(decimals, 'list', fields, functions).source,
    '[decimal.from("1.0000000000000001"), decimal.from("2.0")]'
  );

  const bigints = { mode: 'literal', value: '', itemType: 'bigint', items: [literal('9007199254740993')] };

  assert.equal(policyValueExpression(bigints, 'list', fields, functions).source, '[bigint.from("9007199254740993")]');
});

test('string collections preserve empty entries, newlines and quoted delimiters', () => {
  const { fields, functions } = fixture();

  for (const text of ['', 'line\nbreak', 'a,b:c', '"quoted"', "'single'", 'back\\slash', 'Привет']) {
    const source = `lists.contains([${JSON.stringify(text)}], ${JSON.stringify(text)})`;
    const reopened = readPolicyConditionChoice(source, fields, functions);

    assert.equal(reopened.kind, 'function', source);

    const result = policyConditionExpression(reopened, fields, functions);
    const again = readPolicyConditionChoice(result, fields, functions);

    assert.equal(policyConditionExpression(again, fields, functions), result);
    assert.ok(result.includes(JSON.stringify(text)), source);
  }
});

test('binary literals and known receiver overloads retain their actual value types', () => {
  const { fields, functions } = fixture();

  for (const source of [
    'crypto.sha256(b"\\x00\\xff") == "expected"',
    'duration("3600s").getHours() == 1',
    'time.parse("2026-10-14T12:00:00Z").getHours("UTC") == 12',
    'type(recipient) == string'
  ]) {
    const reopened = readPolicyConditionChoice(source, fields, functions);

    assert.notEqual(reopened.kind, 'expression', source);
    assert.equal(policyConditionExpression(reopened, fields, functions), source);
  }
});

test('date controls reject invalid calendar dates and ambiguous timestamps', () => {
  for (const value of ['2026-10-14T12:00:00Z', '2024-02-29T12:00+04:00', '2026-10-14T12:00:00.123456789-03:00'])
    assert.equal(validPolicyTimestamp(value), true, value);

  for (const value of [
    'abc',
    '2026-02-30T12:00:00Z',
    '2025-02-29T12:00:00Z',
    '2026-10-14',
    '2026-10-14T12:00:00',
    '10/14/2026 12:00Z',
    '2026-10-14T99:00:00Z'
  ])
    assert.equal(validPolicyTimestamp(value), false, value);
});

test('type values offer equality checks and unsupported source comparisons remain intact', () => {
  const { fields, functions } = fixture();
  const source = 'type(recipient) < string';

  assert.equal(readPolicyConditionChoice(source, fields, functions).kind, 'expression');
  assert.throws(
    () =>
      policyConditionExpression(
        {
          kind: 'function',
          left: { mode: 'function', value: '', functionId: 'type', arguments: [field('recipient')] },
          right: literal('string'),
          operator: 'lt',
          negate: false
        },
        fields,
        functions
      ),
    /equality or difference/
  );
});
