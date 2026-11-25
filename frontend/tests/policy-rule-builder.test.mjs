import assert from 'node:assert/strict';
import test from 'node:test';
import { POLICY_TEMPLATES } from '../src/constant/policy.ts';
import { parsePolicyDocument } from '../src/util/policy-document.ts';
import {
  defaultPolicyValue,
  policyBuilderFields,
  policyConditionExpression,
  policyValueExpression,
  readNativeRule,
  readPolicyConditionChoice,
  writeNativeRule
} from '../src/util/policy-rule-builder.ts';
import { getVerdictCatalog } from '../src/util/verdict-catalog.ts';

const field = (value) => ({ mode: 'field', value });

const literal = (value, literalType) => ({ mode: 'literal', value, ...(literalType ? { literalType } : {}) });

const call = (functionId, args, receiver) => ({
  mode: 'function',
  value: '',
  functionId,
  arguments: args,
  ...(receiver ? { receiver } : {})
});

const condition = (left, right, operator = 'eq', kind = 'comparison') => ({
  kind,
  left,
  right,
  operator,
  negate: false
});

function fixture(type, config = {}, variables = {}) {
  const doc = {
    schemaVersion: 'verdict.authority/v1',
    id: 'test-policy',
    type,
    version: '1',
    config,
    policy: { id: 'request-rules', fallback: 'DENY', variables, allow: [], deny: [] }
  };
  const catalog = getVerdictCatalog(type);

  return { doc, fields: policyBuilderFields(doc, catalog.fields), functions: catalog.functions };
}

test('native amount conditions use exact nested integer calculations', () => {
  const { fields, functions } = fixture('evm.transaction');
  const amount = call('effect.amount', [field('effects'), literal('erc20.transfer')]);

  assert.equal(
    policyConditionExpression(condition(amount, literal('9007199254740993'), 'lte'), fields, functions),
    'bigint.lte(effect.amount(effects, "erc20.transfer"), "9007199254740993")'
  );

  const between = call('bigint.between', [amount, literal('1'), literal('1000000')]);

  assert.equal(
    policyConditionExpression(condition(between, defaultPolicyValue(), 'eq', 'function'), fields, functions),
    'bigint.between(effect.amount(effects, "erc20.transfer"), "1", "1000000")'
  );
});

test('custom conditions start with declared inputs and retain nested schema metadata', () => {
  const { doc } = fixture('custom', {
    fields: {
      amount: { type: 'decimal' },
      customer: { type: 'object', required: false, fields: { joined: { type: 'time' } } },
      identities: { type: 'list', items: { type: 'object' } }
    }
  });
  const catalog = getVerdictCatalog('custom', doc.config);
  const fields = policyBuilderFields(doc, catalog.fields);

  assert.equal(fields[0].path, 'amount');
  assert.equal(fields[0].type, 'decimal');
  assert.deepEqual(
    fields.find((field) => field.path === 'customer.joined'),
    catalog.fields.find((field) => field.path === 'customer.joined')
  );
  assert.equal(fields.find((field) => field.path === 'customer.joined').optional, true);
  assert.equal(fields.find((field) => field.path === 'identities').items, 'object');
  assert.equal(fields.filter((field) => field.path === 'amount').length, 1);
  assert.equal(fields.at(-1).path, 'effects');
  assert.equal(policyBuilderFields(doc, getVerdictCatalog('custom').fields)[0].path, 'amount');
});

test('fixed payment receivers use configured merchant identities and exact major-unit limits', () => {
  const { fields, functions } = fixture('ap2.mandate', {
    merchants: { officeShop: { website: 'https://office.example' } },
    methods: { card: { id: 'card-1' } }
  });
  const merchant = call('payment.payeeIs', [field('merchants.officeShop')]);

  assert.equal(
    policyValueExpression(merchant, 'bool', fields, functions).source,
    'payment.payeeIs(merchants.officeShop)'
  );

  const limit = call('payment.amountAtMost', [literal('100.0000000000000001'), literal('USD')]);

  assert.equal(
    policyValueExpression(limit, 'bool', fields, functions).source,
    'payment.amountAtMost("100.0000000000000001", "USD")'
  );
  assert.throws(
    () => policyValueExpression(limit, 'bool', fields, getVerdictCatalog('bitcoin.transaction').functions),
    /Choose a function/
  );

  const selected = functions.find((item) => item.id === 'delegation.merchantsLimitedTo');
  const list = defaultPolicyValue(selected.arguments[0].type, selected.arguments[0].items);

  list.items.push(field('merchants.officeShop'));

  const futureMerchants = call(selected.id, [list]);

  assert.equal(
    policyValueExpression(futureMerchants, 'bool', fields, functions).source,
    'delegation.merchantsLimitedTo([merchants.officeShop])'
  );

  const punctuated = fixture('ap2.mandate', { merchants: { 'office-shop': { website: 'https://office.example' } } });
  const fieldPath = punctuated.fields.find((item) => item.path === 'merchants["office-shop"]').path;

  assert.equal(
    policyValueExpression(call('payment.payeeIs', [field(fieldPath)]), 'bool', punctuated.fields, punctuated.functions)
      .source,
    'payment.payeeIs(merchants["office-shop"])'
  );
});

test('receiver functions enforce actual receiver types and preserve CEL macro expressions', () => {
  const { fields, functions } = fixture('custom', {
    fields: {
      recipient: { type: 'string' },
      amount: { type: 'decimal' },
      roles: { type: 'list', items: { type: 'string' } }
    }
  });

  assert.equal(
    policyValueExpression(call('value.startsWith', [literal('office-')], field('recipient')), 'bool', fields, functions)
      .source,
    'recipient.startsWith("office-")'
  );
  assert.throws(
    () =>
      policyValueExpression(call('value.startsWith', [literal('office-')], field('amount')), 'bool', fields, functions),
    /string/
  );

  const macro = functions.find((item) => item.name === 'value.all');

  assert.ok(macro);

  const all = call(
    macro.id,
    [
      { mode: 'expression', value: 'role' },
      { mode: 'expression', value: 'role != "banned"' }
    ],
    field('roles')
  );

  assert.equal(policyValueExpression(all, 'bool', fields, functions).source, 'roles.all(role, role != "banned")');
});

test('time and binary comparisons create typed expressions rather than string comparisons', () => {
  const custom = fixture('custom', { fields: { expiresAt: { type: 'time' }, payload: { type: 'bytes' } } });

  assert.equal(
    policyConditionExpression(
      condition(field('expiresAt'), literal('2026-10-13T12:00:00Z'), 'lte'),
      custom.fields,
      custom.functions
    ),
    '!time.after(expiresAt, time.parse("2026-10-13T12:00:00Z"))'
  );
  assert.equal(
    policyConditionExpression(
      condition(field('expiresAt'), literal('2026-10-13T12:00:00Z')),
      custom.fields,
      custom.functions
    ),
    'time.parse(expiresAt) == time.parse("2026-10-13T12:00:00Z")'
  );
  assert.equal(
    policyConditionExpression(condition(field('payload'), literal('AP8iXA==')), custom.fields, custom.functions),
    'payload == b"\\x00\\xff\\x22\\x5c"'
  );
  assert.throws(
    () => policyValueExpression(literal('not base64!'), 'bytes', custom.fields, custom.functions),
    /Base64/
  );
  assert.throws(() => policyValueExpression(field('expiresAt'), 'bytes', custom.fields, custom.functions), /bytes/);
});

test('effect match properties retain numbers, lists and field references with their types', () => {
  const { fields, functions } = fixture('xrp.transaction', {}, { recipientAddress: 'rExample', destinationTag: 0 });
  const criteria = {
    mode: 'literal',
    value: '',
    entries: [
      { key: 'to', value: field('recipientAddress') },
      { key: 'destinationTag', value: literal('0', 'int') },
      { key: 'asset', value: literal('xrp') }
    ]
  };

  assert.equal(
    policyValueExpression(criteria, 'object', fields, functions).source,
    '{"to": recipientAddress, "destinationTag": 0, "asset": "xrp"}'
  );
  assert.equal(fields.find((item) => item.path === 'destinationTag').type, 'int');
  assert.equal(
    policyValueExpression(literal('native.transfer\nerc20.transfer'), 'list', fields, functions).source,
    '["native.transfer","erc20.transfer"]'
  );
});

test('editing native rules preserves unrelated rules, exceptions, approvals and custom settings', () => {
  const document = parsePolicyDocument(
    POLICY_TEMPLATES.find((item) => item.id === 'evm-transfer').source,
    'YAML'
  ).document;

  document.metadata = { title: 'Ethereum', team: 'Treasury' };
  document.policy.allow[0].unless = ['has(call.delegate)'];
  document.policy.allow[0].retainedSetting = { intact: true };
  document.policy.deny = [{ id: 'blocked', where: ['chainId == 0'] }];

  const before = structuredClone(document);
  const draft = readNativeRule(document.policy.allow[0]);

  draft.id = 'Reviewed token transfer';
  draft.where.push('gasLimit <= 21000');

  const written = writeNativeRule(document, { outcome: 'allow', index: 0 }, draft);

  assert.deepEqual(document, before);
  assert.deepEqual(written.config, before.config);
  assert.deepEqual(written.policy.deny, before.policy.deny);
  assert.deepEqual(written.policy.allow[0].unless, before.policy.allow[0].unless);
  assert.deepEqual(written.policy.allow[0].retainedSetting, { intact: true });
  assert.equal(written.policy.allow[0].where.at(-1), 'gasLimit <= 21000');

  draft.mode = 'disabled';

  const disabled = writeNativeRule(document, { outcome: 'allow', index: 0 }, draft);

  assert.deepEqual(readNativeRule(disabled.policy.allow[0]).where, draft.where);
});

test('malformed native conditions cannot turn into unrestricted allow rules', () => {
  for (const value of [
    { id: 'unsafe', where: 'false' },
    { id: 'unsafe', where: [false] },
    { id: 'unsafe', unless: 1 },
    { id: 'unsafe', approvals: { threshold: 1, approvers: [false] } }
  ])
    assert.throws(() => readNativeRule(value), /malformed/);

  const { doc } = fixture('bitcoin.transaction');
  const draft = readNativeRule({ id: 'empty', where: [] });

  draft.mode = 'conditions';

  assert.throws(() => writeNativeRule(doc, { outcome: 'allow', index: 0 }, draft), /Add a condition/);

  draft.mode = 'always';
  draft.approvers = ['manager'];
  draft.threshold = '2';

  assert.throws(() => writeNativeRule(doc, { outcome: 'allow', index: 0 }, draft), /between 1 and 1/);
});

test('existing ordinary comparisons reopen as human controls while complex expressions remain intact', () => {
  const { fields, functions } = fixture(
    'custom',
    {
      fields: { amount: { type: 'decimal' }, currency: { type: 'string' }, urgent: { type: 'bool', required: false } }
    },
    { maxAmount: '100.00' }
  );
  const amount = readPolicyConditionChoice('decimal.lte(amount, maxAmount)', fields, functions);

  assert.equal(amount.kind, 'comparison');
  assert.equal(amount.left.value, 'amount');
  assert.equal(amount.operator, 'lte');
  assert.equal(amount.right.mode, 'field');
  assert.equal(policyConditionExpression(amount, fields, functions), 'decimal.lte(amount, maxAmount)');

  const currency = readPolicyConditionChoice("currency == 'USD'", fields, functions);

  assert.equal(currency.kind, 'comparison');
  assert.equal(currency.right.value, 'USD');

  for (const source of [
    "currency == 'USD' || currency == 'EUR'",
    "currency == 'USD' && decimal.gt(amount, '0')",
    'urgent'
  ]) {
    const choice = readPolicyConditionChoice(source, fields, functions);

    assert.equal(choice.kind, 'expression');
    assert.equal(choice.left.value, source);
    assert.equal(policyConditionExpression(choice, fields, functions), source);
  }
});

test('reopening comparisons cannot coerce literal types or silently change their meaning', () => {
  const { fields, functions } = fixture('custom', {
    fields: {
      amount: { type: 'decimal' },
      count: { type: 'int' },
      expiresAt: { type: 'time' },
      payload: { type: 'bytes' },
      currency: { type: 'string' }
    }
  });
  const preserved = [
    'amount == "100"',
    'count == "10"',
    'expiresAt < "2026-10-13T12:00:00Z"',
    'payload == "AP8="',
    'currency == 12',
    'crypto.isHex(12)',
    'lists.nonEmpty("admin")'
  ];

  for (const source of preserved) {
    const choice = readPolicyConditionChoice(source, fields, functions);

    assert.equal(choice.kind, 'expression', source);
    assert.equal(policyConditionExpression(choice, fields, functions), source);
  }

  const ordinary = readPolicyConditionChoice('count == 10', fields, functions);

  assert.equal(ordinary.kind, 'comparison');
  assert.equal(policyConditionExpression(ordinary, fields, functions), 'count == 10');
});

test('every-request rules explicitly contain no matching conditions while keeping exceptions', () => {
  const { doc } = fixture('custom', { fields: { amount: { type: 'decimal' } } });
  const rule = readNativeRule({ id: 'all', where: ['decimal.lte(amount, "10")'], unless: ['false'] });

  rule.mode = 'always';

  const written = writeNativeRule(doc, { outcome: 'allow', index: 0 }, rule);

  assert.deepEqual(written.policy.allow[0].where, []);
  assert.deepEqual(written.policy.allow[0].unless, ['false']);
});
