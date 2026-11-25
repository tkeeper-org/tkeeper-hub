import assert from 'node:assert/strict';
import test from 'node:test';
import { POLICY_TEMPLATES, NEW_POLICY_SOURCE } from '../src/constant/policy.ts';
import { explainPolicyDocument, parsePolicyDocument } from '../src/util/policy-document.ts';
import {
  newBuilderRule,
  readPolicyBuilder,
  validatePolicyBuilder,
  writePolicyBuilder
} from '../src/util/policy-builder.ts';

function document(source) {
  const result = parsePolicyDocument(source, 'YAML');

  assert.equal(result.document !== null, true, JSON.stringify(result.issues));

  return result.document;
}

function modelFor(id) {
  const source = id ? POLICY_TEMPLATES.find((template) => template.id === id).source : NEW_POLICY_SOURCE;
  const parsed = document(source);

  if (!id) parsed.config.fields = { purpose: { type: 'string' } };

  const result = readPolicyBuilder(parsed);

  assert.equal(result.model !== null, true, result.reasons.join('\n'));

  return result.model;
}

test('purchase templates become editable conditions while exact amounts and constants remain intact', () => {
  const model = modelFor('typed-purchase');

  assert.deepEqual(
    model.fields.map((field) => [field.name, field.type, field.required]),
    [
      ['recipient', 'string', true],
      ['currency', 'string', true],
      ['amount', 'decimal', true],
      ['urgent', 'bool', false]
    ]
  );
  assert.equal(model.rules.find((rule) => rule.outcome === 'allow').conditions.length, 4);
  assert.equal(model.rules.find((rule) => rule.outcome === 'deny').conditions[0].value, 'true');

  const written = writePolicyBuilder(model);

  assert.deepEqual(written.policy.variables, { officeRecipient: 'office-shop', maxAmount: '100.00' });
  assert.equal(written.config.fields.urgent.default, false);
  assert.equal(written.policy.allow[0].where[3], 'decimal.lte(amount, maxAmount)');

  const limit = model.rules[0].conditions.find((condition) => condition.variable === 'maxAmount');

  limit.value = '100.00000000000000000001';
  limit.variable = undefined;

  assert.equal(writePolicyBuilder(model).policy.allow[0].where[3], 'decimal.lte(amount, "100.00000000000000000001")');
});

test('approval groups and combined comparisons preserve their requirements', () => {
  const model = modelFor('typed-approvals');

  assert.equal(model.rules[0].conditions.length, 4);
  assert.equal(model.rules[1].conditions.length, 4);
  assert.deepEqual(model.rules[1].approvers, ['manager']);
  assert.deepEqual(writePolicyBuilder(model).policy.allow[1].approvals, { threshold: 1, approvers: ['manager'] });

  model.rules[1].threshold = '2';

  assert.match(validatePolicyBuilder(model)[0].message, /between 1 and 1/);
  assert.throws(() => writePolicyBuilder(model), /between 1 and 1/);
});

test('the known example manager key is identified until replaced in all approval groups', () => {
  const model = modelFor('typed-approvals');

  assert.equal(
    explainPolicyDocument(writePolicyBuilder(model)).warnings.some((warning) =>
      warning.includes('private signing key is publicly known')
    ),
    true
  );

  model.approvers.reviewer = { ref: 'reviewer@sha256:' + 'a'.repeat(64) };
  model.rules[1].approvers = ['reviewer'];

  const replacement = writePolicyBuilder(model);

  assert.ok(
    replacement.policy.approvers.manager,
    'Unused example data is preserved without granting approval authority.'
  );
  assert.equal(
    explainPolicyDocument(replacement).warnings.some((warning) =>
      warning.includes('private signing key is publicly known')
    ),
    false
  );
});

test('unsupported policy features are never simplified and the input object is unchanged', () => {
  const base = document(POLICY_TEMPLATES[0].source);
  const variants = [
    { ...base, type: 'evm.transaction' },
    { ...base, config: { ...base.config, effects: [{ type: 'payment' }] } },
    { ...base, policy: { ...base.policy, fallback: 'ALLOW' } },
    {
      ...base,
      policy: { ...base.policy, allow: [{ id: 'except', where: ["currency == 'USD'"], unless: ['urgent'] }] }
    },
    {
      ...base,
      policy: { ...base.policy, allow: [{ id: 'either', where: ["currency == 'USD' || currency == 'EUR'"] }] }
    },
    { ...base, config: { fields: { recipients: { type: 'list', items: { type: 'string' } } } } },
    { ...base, config: { fields: { purpose: { type: 'string', nullable: true } } } },
    {
      ...base,
      policy: {
        ...base.policy,
        allow: [{ id: 'empty-review', where: ['true'], approvals: { threshold: 1, approvers: [] } }]
      }
    }
  ];

  for (const variant of variants) {
    const before = structuredClone(variant);
    const result = readPolicyBuilder(variant);

    assert.equal(result.model, null);
    assert.equal(result.reasons.length > 0, true);
    assert.deepEqual(variant, before);
  }
});

test('new rules are disabled and default deny remains explicit', () => {
  const model = modelFor();
  const rule = newBuilderRule('allow');

  rule.id = 'Optional rule';
  model.rules.push(rule);

  const written = writePolicyBuilder(model);

  assert.equal(written.policy.fallback, 'DENY');
  assert.deepEqual(written.policy.allow[0].where, ['false']);

  rule.match = 'all';

  assert.match(validatePolicyBuilder(model)[0].message, /Add a condition/);

  rule.match = 'always';

  assert.deepEqual(writePolicyBuilder(model).policy.allow[0].where, []);
});

test('missing-value and expression error behavior is not changed by simplification', () => {
  const source = document(POLICY_TEMPLATES[0].source);
  const optionalBoolean = structuredClone(source);

  delete optionalBoolean.config.fields.urgent.default;

  assert.equal(readPolicyBuilder(optionalBoolean).model, null);

  const compound = structuredClone(source);

  compound.config.fields.amount.required = false;
  compound.policy.allow = [{ id: 'compound', where: ["decimal.gt(amount, '0') && currency == 'USD'"] }];

  assert.equal(readPolicyBuilder(compound).model, null);

  const malformedString = structuredClone(source);

  malformedString.policy.allow = [{ id: 'bad-string', where: ["recipient == 'line\nbreak'"] }];

  assert.equal(readPolicyBuilder(malformedString).model, null);
});

test('disabling a rule retains its conditions across save and reopen', () => {
  const model = modelFor('typed-purchase');
  const rule = model.rules.find((item) => item.outcome === 'allow');
  const checks = writePolicyBuilder(model).policy.allow[0].where;

  rule.match = 'never';

  const disabled = writePolicyBuilder(model);

  assert.deepEqual(disabled.policy.allow[0].where, ['false', ...checks]);

  const reopened = readPolicyBuilder(disabled);

  assert.notEqual(reopened.model, null);
  assert.equal(reopened.model.rules[0].match, 'never');
  assert.equal(reopened.model.rules[0].conditions.length, checks.length);

  reopened.model.rules[0].match = 'all';

  assert.deepEqual(writePolicyBuilder(reopened.model).policy.allow[0].where, checks);
});

test('field collisions, missing references and integer boundaries prevent lossy generation', () => {
  const model = modelFor('typed-purchase');

  model.fields[1].name = 'recipient';

  assert.match(validatePolicyBuilder(model)[0].message, /already exists/);
  assert.throws(() => writePolicyBuilder(model));

  model.fields[1].name = 'currency';
  model.fields[0].name = 'officeRecipient';

  assert.match(validatePolicyBuilder(model)[0].message, /policy constant/);

  model.fields[0].name = 'recipient';
  model.rules[0].conditions[0].field = 'missing-field';

  assert.match(validatePolicyBuilder(model)[0].message, /Choose an input/);

  const integerModel = modelFor();
  const field = integerModel.fields[0];

  field.type = 'int';
  field.hasDefault = true;

  for (const valid of ['-9223372036854775808', '9223372036854775807']) {
    field.defaultValue = valid;

    assert.deepEqual(validatePolicyBuilder(integerModel), []);
    assert.equal(writePolicyBuilder(integerModel).config.fields.purpose.default, valid);
  }

  for (const invalid of ['9223372036854775808', '-9223372036854775809', '1.5', '1e3']) {
    field.defaultValue = invalid;

    assert.equal(validatePolicyBuilder(integerModel).length > 0, true);
  }
});

test('supported structured documents stabilize without changing unknown metadata', () => {
  const values = ["O'Reilly", 'a && b', 'a || b', 'line\nbreak', 'quote "and" slash \\', '', 'Москва'];

  for (const value of values) {
    const model = modelFor();

    model.original.metadata = { title: 'A policy', owner: 'Operations' };
    model.title = 'A policy';
    model.original.customNote = { retained: ['one', 'two'] };
    model.rules = [
      {
        ...newBuilderRule('allow'),
        id: 'Text match',
        match: 'all',
        conditions: [{ uid: 'c', field: model.fields[0].uid, operator: 'eq', value }]
      }
    ];

    const first = writePolicyBuilder(model);
    const read = readPolicyBuilder(first);

    assert.equal(read.model !== null, true, read.reasons.join('\n'));
    assert.equal(read.model.rules[0].conditions[0].value, value);
    assert.deepEqual(writePolicyBuilder(read.model), first);
    assert.deepEqual(first.metadata, { title: 'A policy', owner: 'Operations' });
    assert.deepEqual(first.customNote, { retained: ['one', 'two'] });
  }
});
