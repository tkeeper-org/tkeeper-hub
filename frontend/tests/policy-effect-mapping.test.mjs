import assert from 'node:assert/strict';
import test from 'node:test';
import {
  policyEffectMappingIssues,
  policyEffectMappingSources,
  readPolicyEffectMappings,
  writePolicyEffectMappings
} from '../src/util/policy-effect-mapping.ts';
import { policyEffectTypes } from '../src/util/policy-function-form.ts';

const document = {
  type: 'custom',
  config: { fields: { amount: { type: 'decimal' }, customer: { type: 'object', fields: { id: { type: 'string' } } } } },
  policy: { allow: [] }
};

test('effect sources use declared nested request fields and reserve the generated effects root', () => {
  assert.deepEqual(
    policyEffectMappingSources(document).map((source) => source.value),
    ['$amount', '$customer', '$customer.id']
  );
  assert.deepEqual(readPolicyEffectMappings(document), []);
  assert.throws(() => readPolicyEffectMappings({ ...document, config: { effects: {} } }), /list of actions/);
});

test('editing effect mappings preserves the input schema and exposes exact field types in rule forms', () => {
  const effect = { type: 'purchase', fields: { to: '$customer.id', amount: '$amount', caption: '$$price' } };
  const next = writePolicyEffectMappings(document, [effect]);

  assert.deepEqual(next.config.fields, document.config.fields);
  assert.deepEqual(next.policy, document.policy);
  assert.equal(document.config.effects, undefined);
  assert.deepEqual(readPolicyEffectMappings(next), [effect]);
  assert.deepEqual(
    policyEffectTypes(next)[0].fields.map((field) => [field.name, field.type]),
    [
      ['to', 'string'],
      ['amount', 'decimal'],
      ['caption', 'string']
    ]
  );
});

test('unfinished action names, reserved properties and missing input paths cannot be committed', () => {
  assert.throws(() => writePolicyEffectMappings(document, [{ type: '', fields: {} }]), /action a name/);
  assert.throws(
    () => writePolicyEffectMappings(document, [{ type: 'purchase', fields: { type: 'override' } }]),
    /reserved/
  );
  assert.throws(
    () =>
      writePolicyEffectMappings(document, [
        { type: 'purchase', fields: { amount: '$missing', nested: '$customer..id' } }
      ]),
    /declared request field/
  );
  assert.equal(
    policyEffectMappingIssues(
      [{ type: 'purchase', fields: { literal: '$$amount', nil: null, flag: true, count: 3 } }],
      document
    ).length,
    0
  );
});

test('named contract and function maps retain custom effects and ABI argument aliases', () => {
  const evm = {
    type: 'evm.transaction',
    config: {
      contracts: {
        token: { builtin: 'ERC20' },
        vault: {
          functions: {
            'withdraw(address,uint256)': {
              argumentNames: ['recipient', 'units'],
              effects: [{ type: 'vault.withdraw', fields: { to: '$recipient', amount: '$units' } }]
            }
          }
        }
      }
    }
  };
  const types = policyEffectTypes(evm);

  assert.ok(types.some((effect) => effect.type === 'erc20.transfer'));
  assert.deepEqual(
    types.find((effect) => effect.type === 'vault.withdraw').fields.map((field) => [field.name, field.type]),
    [
      ['to', 'string'],
      ['amount', 'bigint']
    ]
  );
});
