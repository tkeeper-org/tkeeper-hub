import test from 'node:test';
import assert from 'node:assert/strict';
import { commandFieldValues, prepareImport, prepareQuorum } from '../src/util/commands.ts';

const reference = 'oci://registry.example/authorities/payment@sha256:' + 'a'.repeat(64);
const draft = {
  action: 'create',
  keyId: 'payments-test',
  algorithm: 'ED25519',
  generation: '',
  authorities: [{ id: 'payment', oci: reference }],
  policyChoice: 'none',
  policy: '',
  command: ''
};

test('import preserves explicit authority and policy choices with private material', () => {
  assert.deepEqual(prepareImport(draft, ' AA== ', ' treasury '), {
    keyId: 'payments-test',
    algorithm: 'ED25519',
    authorities: [reference],
    value64: 'AA==',
    assetOwner: 'treasury'
  });
  assert.deepEqual(
    prepareImport({ ...draft, policyChoice: 'json', policy: '{"allowHistoricalProcess":false}' }, 'AA==', '').policy,
    { allowHistoricalProcess: false }
  );

  for (const input of ['', 'not a key', 'AA', 'AA===', 'A-A=', 'AA==\nAA==', 'A'.repeat(65540)])
    assert.throws(() => prepareImport(draft, input, ''));

  assert.throws(() => prepareImport({ ...draft, policyChoice: '' }, 'AA==', ''));
  assert.throws(() => prepareImport({ ...draft, authorities: [] }, 'AA==', ''));
});

test('quorum changes enforce Keeper threshold and total bounds', () => {
  assert.deepEqual(prepareQuorum('2', '3'), { threshold: 2, total: 3 });
  assert.deepEqual(prepareQuorum('255', '255'), { threshold: 255, total: 255 });

  for (const [required, total] of [
    ['', '3'],
    ['1', '3'],
    ['3', '2'],
    ['2', '256'],
    ['2.5', '3'],
    ['2', '3.5'],
    ['NaN', '3'],
    ['2', 'Infinity'],
    ['9007199254740993', '9007199254740993']
  ]) {
    assert.throws(() => prepareQuorum(required, total));
  }
});

test('switching from JSON to signing fields preserves values and refuses silent data loss', () => {
  const schema = {
    type: 'object',
    additionalProperties: true,
    required: ['authorityId', 'amount', 'approved'],
    properties: {
      authorityId: { const: 'treasury' },
      amount: { type: 'string' },
      approved: { type: 'boolean' },
      recipients: { type: 'array', items: { type: 'string' } }
    }
  };

  assert.deepEqual(
    commandFieldValues(schema, '{"approved":false,"amount":"10.50","authorityId":"treasury","recipients":["Alice"]}'),
    {
      '["amount"]': '10.50',
      '["approved"]': 'false',
      '["recipients"]': '[\n  "Alice"\n]'
    }
  );
  assert.throws(
    () => commandFieldValues(schema, '{"approved":false,"amount":"10.50","authorityId":"treasury","memo":"keep this"}'),
    /cannot represent/
  );
  assert.throws(() => commandFieldValues(schema, '{"approved":false,"amount":"10.50","authorityId":"other"}'), /fixed/);
  assert.throws(() => commandFieldValues(schema, '{unfinished'));
});
