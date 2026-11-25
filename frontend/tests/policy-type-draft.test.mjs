import assert from 'node:assert/strict';
import test from 'node:test';
import { VERDICT_AUTHORITY_TYPES } from '../src/constant/verdict-catalog.ts';
import { newAuthoritySource, switchPolicyType } from '../src/util/policy-type-draft.ts';
import { parsePolicyDocument } from '../src/util/policy-document.ts';
import { analyzeEdict } from '../src/util/edict-language.ts';

const original = () => ({
  schemaVersion: 'verdict.authority/v1',
  id: 'purchase-policy',
  type: 'custom',
  version: '1',
  metadata: { title: 'Purchases', owner: 'Finance' },
  retainedRoot: { intact: true },
  config: {
    fields: {
      amount: { type: 'decimal', required: true },
      context: { type: 'object', fields: { team: { type: 'string' } } }
    },
    retainedConfig: ['original']
  },
  policy: {
    id: 'purchase-rules',
    fallback: 'DENY',
    variables: { limit: '9007199254740993.01' },
    allow: [
      {
        id: 'Purchase',
        where: ['decimal.lte(amount, limit)', 'context.team in ["Finance", "Operations"]'],
        unknown: { intact: true }
      }
    ],
    deny: [{ id: 'Blocked', where: ['false'] }],
    retainedPolicy: ['original']
  }
});

test('new authority starts with a supported configured module and never falls back to a disabled custom authority', () => {
  for (const type of VERDICT_AUTHORITY_TYPES) {
    const source = newAuthoritySource([type.id]);
    const document = analyzeEdict(source.source).document;

    assert.equal(source.format, 'EDICT');
    assert.equal(document.intent, type.id);
    assert.equal(
      document.rules.some((rule) => rule.effect === 'allow' || rule.effect === 'deny'),
      false
    );
    assert.equal(document.rules.find((rule) => rule.effect === 'default').fallback, 'deny');
  }

  const source = newAuthoritySource(VERDICT_AUTHORITY_TYPES.map((type) => type.id));

  assert.equal(analyzeEdict(source.source).document.intent, 'custom');
  assert.equal(newAuthoritySource([]), null);
  assert.equal(newAuthoritySource(['unreviewed.module']), null);
});

test('choosing any native authority immediately starts an empty deny policy with its native settings', () => {
  for (const type of VERDICT_AUTHORITY_TYPES.filter((item) => item.id !== 'custom')) {
    const source = original();
    const before = structuredClone(source);
    const drafts = new Map();
    const changed = switchPolicyType(source, type.id, drafts);

    assert.equal(changed.type, type.id);
    assert.deepEqual(changed.config, type.starter ?? {});
    assert.deepEqual(changed.policy, { id: 'purchase-rules', fallback: 'DENY', allow: [], deny: [] });
    assert.deepEqual(changed.metadata, before.metadata);
    assert.deepEqual(changed.retainedRoot, before.retainedRoot);
    assert.deepEqual(source, before);
    assert.deepEqual(drafts.get('custom'), before);
  }
});

test('switching back restores every custom rule, exact amount, nested schema and unknown setting', () => {
  const source = original();
  const drafts = new Map();
  const payment = switchPolicyType(source, 'ap2.mandate', drafts);

  payment.config.merchants = { office: { website: 'https://office.example' } };
  payment.policy.allow.push({ id: 'Office', where: ['payment.payeeIs(merchants.office)'] });

  const restored = switchPolicyType(payment, 'custom', drafts);

  assert.deepEqual(restored, source);

  const paymentAgain = switchPolicyType(restored, 'ap2.mandate', drafts);

  assert.deepEqual(paymentAgain, payment);

  restored.config.fields.amount.type = 'bigint';
  restored.policy.allow[0].where.push('true');

  assert.equal(source.config.fields.amount.type, 'decimal');
  assert.equal(drafts.get('custom').config.fields.amount.type, 'decimal');
  assert.equal(drafts.get('custom').policy.allow[0].where.length, 2);
});

test('name, identifier and version edits remain current while type-specific rules are restored', () => {
  const source = original();
  const drafts = new Map();
  const native = switchPolicyType(source, 'evm.transaction', drafts);

  native.id = 'reviewed-purchases';
  native.version = '2';
  native.metadata = { ...native.metadata, title: 'Reviewed purchases' };

  const restored = switchPolicyType(native, 'custom', drafts);

  assert.equal(restored.id, 'reviewed-purchases');
  assert.equal(restored.version, '2');
  assert.equal(restored.metadata.title, 'Reviewed purchases');
  assert.deepEqual(restored.config, source.config);
  assert.deepEqual(restored.policy, source.policy);
});

test('returning to the current type is a no-op and an unsupported type cannot overwrite a draft', () => {
  const source = original();
  const drafts = new Map();

  assert.equal(switchPolicyType(source, 'custom', drafts), source);
  assert.equal(drafts.size, 0);
  assert.throws(() => switchPolicyType(source, 'unknown.authority', drafts), /supported request type/);
  assert.equal(drafts.size, 0);
});
