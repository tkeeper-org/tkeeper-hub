import assert from 'node:assert/strict';
import test from 'node:test';
import {
  changePolicyInputType,
  newPolicyInput,
  readPolicyInputs,
  validatePolicyInputs,
  writePolicyInputs
} from '../src/util/policy-input.ts';

const document = {
  type: 'custom',
  id: 'inputs',
  version: '1',
  config: {
    fields: {
      customer: { type: 'object', fields: { country: { type: 'string', required: false, default: 'UNKNOWN' } } },
      rows: { type: 'list', items: { type: 'object', fields: { amount: { type: 'decimal' } } } },
      at: { type: 'time' },
      proof: { type: 'bytes' }
    },
    effects: [{ type: 'purchase', fields: { amount: '$rows.amount' } }]
  },
  policy: { fallback: 'DENY', allow: [{ where: ['false'] }] }
};

test('nested schemas, defaults, effects and untouched rules survive a field editor roundtrip', () => {
  const model = readPolicyInputs(document);

  assert.deepEqual(validatePolicyInputs(model), []);
  assert.deepEqual(writePolicyInputs(model), document);

  model.fields[0].fields[0].name = 'region';

  const next = writePolicyInputs(model);

  assert.equal(next.config.fields.customer.fields.region.default, 'UNKNOWN');
  assert.deepEqual(next.policy, document.policy);
  assert.deepEqual(next.config.effects, document.config.effects);
  assert.ok(document.config.fields.customer.fields.country);
});

test('explicit type changes reset incompatible nested schema and defaults while preserving optionality', () => {
  const node = readPolicyInputs(document).fields[0];

  node.required = false;

  const next = changePolicyInputType(node, 'list');

  assert.equal(next.type, 'list');
  assert.equal(next.fields.length, 0);
  assert.equal(next.item.type, 'string');
  assert.equal(next.required, false);
  assert.equal(next.original.fields, undefined);
});

test('invalid names and duplicate nested fields block saving without discarding the draft', () => {
  const model = readPolicyInputs(document);

  model.fields[0].fields.push(newPolicyInput('country'));

  assert.ok(validatePolicyInputs(model).some((issue) => issue.includes('more than once')));
  assert.throws(() => writePolicyInputs(model));

  model.fields[0].fields.pop();
  model.fields[0].name = 'effects';

  assert.ok(validatePolicyInputs(model).length);
});
