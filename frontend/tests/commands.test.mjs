import test from 'node:test';
import assert from 'node:assert/strict';
import {
  currentKeyGeneration, keyGenerationHistory, lastDeletableGeneration, prepareAuthorities, prepareCommand, validateAuthorityReference
} from '../src/util/commands.ts';
import { actor, identityPage, parseJson, proofsFrom } from '../src/util/json.ts';
import { available, operationTitle } from '../src/util/operation.ts';
import { commandFrom, fieldLabel, schemaFields, validateValue } from '../src/util/schema.ts';
import { exampleSchema, EXAMPLE_KEYS } from './support/example/constant/example.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';

const draft = {
  action: 'create',
  keyId: 'treasury-test',
  algorithm: 'ED25519',
  generation: '',
  authorities: [],
  policyChoice: '',
  policy: '',
  command: ''
};
const reference = 'oci://registry.example.test/authority@sha256:' + 'a'.repeat(64);
const governed = { ...draft, authorities: [{ id: 'treasury', oci: reference }], policyChoice: 'none' };

test('creation has no default authority or implicit policy', () => {
  assert.throws(() => prepareCommand(draft));
  assert.throws(() => prepareCommand({ ...governed, policyChoice: '' }));

  const command = prepareCommand(governed);

  assert.equal(command.path, '/v1/keys');
  assert.equal(command.idempotencyKey, undefined);
  assert.deepEqual(command.body.authorities, [reference]);
  assert.equal('policy' in command.body, false);
  assert.equal(JSON.stringify(command).includes('arbitrary'), false);
  assert.equal(
    EXAMPLE_KEYS.some((key) => key.authorities.includes('arbitrary')),
    false
  );
});

test('authority references follow Keeper digest-pinned OCI semantics', () => {
  for (const value of [
    'registry.example/authority:1',
    'oci://registry.example/authority:latest',
    'oci://registry.example/authority@sha256:abc',
    'oci://registry.example/authority:tag@sha256:' + 'a'.repeat(64)
  ])
    assert.throws(() => validateAuthorityReference(value));

  validateAuthorityReference(reference);
  validateAuthorityReference('oci://registry.example:5000/authorities/test@sha256:' + 'b'.repeat(64));
});

test('authority validation preserves native explicit arbitrary semantics', () => {
  assert.throws(() => prepareAuthorities([{ id: 'treasury', oci: '' }]));
  assert.throws(
    () =>
      prepareAuthorities([
        { id: 'A', oci: reference },
        { id: 'a', oci: reference }
      ]),
    /unique/
  );
  assert.throws(() =>
    prepareAuthorities([
      { id: 'arbitrary', oci: '' },
      { id: 'treasury', oci: 'image:1' }
    ])
  );
  assert.deepEqual(prepareAuthorities([{ id: 'arbitrary', oci: '' }]), ['arbitrary']);
});

test('refresh and rotate use the active generation without sending a generation field', () => {
  for (const action of ['refresh', 'rotate']) {
    assert.equal('generation' in prepareCommand({ ...governed, action, generation: '' }).body, false);

    const command = prepareCommand({
      ...governed,
      action,
      generation: '4',
      policyChoice: 'json',
      policy: '{"rules":[]}'
    });

    assert.equal(command.path, `/v1/keys/${action}`);
    assert.equal('generation' in command.body, false);
    assert.deepEqual(command.body.policy, { rules: [] });
    assert.match(command.idempotencyKey, /^[0-9a-f-]{36}$/);
    assert.notEqual(command.idempotencyKey, prepareCommand({ ...governed, action, generation: '4' }).idempotencyKey);
  }
});

test('destroy uses the Keeper quorum threshold and excludes already removed or unverified generations', () => {
  const key = { logicalId: 'treasury', currentGeneration: 5, hasActiveKey: true, tampered: false, lastPendingGeneration: 6 };
  const rows = [
    key,
    { ...key, currentGeneration: 4, status: 'DESTROYED' },
    { ...key, currentGeneration: 3, tampered: true },
    { ...key, currentGeneration: 2, status: 'APPLY_EXPIRED' },
    { ...key, currentGeneration: 1, logicalId: 'other' }
  ];

  assert.deepEqual(currentKeyGeneration({ inventory: { threshold: 2, items: [key] } }, 'treasury'), {
    generation: 5, threshold: 2, pending: true
  });
  assert.equal(lastDeletableGeneration(5, 1), 4);
  assert.equal(lastDeletableGeneration(5, 2), 3);
  assert.equal(lastDeletableGeneration(2, 2), 0);
  assert.equal(lastDeletableGeneration(undefined, 2), undefined);
  assert.deepEqual(keyGenerationHistory({ inventory: { items: rows }, nextCursor: '1' }, 'treasury'), {
    generations: [5, 2], nextCursor: '1'
  });
});

test('destruction requires exact generation; signing does not invent a generation field', () => {
  for (const generation of ['', '0', '-1', '1.5', '9007199254740993'])
    assert.throws(() => prepareCommand({ ...draft, action: 'destroy', generation }));

  assert.deepEqual(prepareCommand({ ...draft, action: 'destroy', generation: '3' }).body, {
    keyId: 'treasury-test',
    generation: 3
  });

  const signed = prepareCommand({
    ...draft,
    action: 'sign',
    generation: '9',
    command: '{"type":"custom","authorityId":"treasury","artifact":{}}'
  });

  assert.equal(signed.path, '/v1/signatures');
  assert.equal('generation' in signed.body, false);
});

test('untrusted JSON rejects prototype fields, precision loss, invalid and oversized proofs', () => {
  for (const input of [
    '{"__proto__":{}}',
    '{"constructor":{}}',
    '{"value":9007199254740993}',
    '[null]',
    '[]',
    '{}',
    '{oops'
  ])
    assert.throws(() => proofsFrom(input));

  assert.throws(() => parseJson('"' + 'a'.repeat(1024 * 1024) + '"'));
  assert.throws(() => proofsFrom(JSON.stringify(Array.from({ length: 129 }, () => ({})))));
  assert.deepEqual(proofsFrom('{"proofs":[{"fingerprint":"test","signature64":"AA=="}]}'), [
    { fingerprint: 'test', signature64: 'AA==' }
  ]);
});

test('API objects are checked before values reach rendered children', () => {
  assert.throws(() => actor({ subject: { type: 'script' } }));
  assert.throws(() =>
    identityPage({ isError: false, result: { items: [{ keyId: {}, algorithm: 'ED25519', generation: 1 }] } })
  );
  assert.equal(operationTitle({ type: 'constructor' }), 'constructor');
  assert.equal(fieldLabel('toString'), 'To String');
});

test('session decoding preserves a permission limit, including an empty one', () => {
  const session = { issuer: 'https://idp.partner.example', subject: 'partner:alice', permissions: ['tkeeper.*.*'] };

  assert.deepEqual(actor(session), session);
  assert.deepEqual(actor({ ...session, limit: [] }), { ...session, limit: [] });
  assert.deepEqual(actor({ ...session, limit: ['tkeeper.approvers.read'] }).limit, ['tkeeper.approvers.read']);
});

test('schema-driven commands retain constant bindings and require input', () => {
  const schema = exampleSchema('treasury');

  assert.throws(() => commandFrom(schema, {}));

  const values = Object.fromEntries(
    schemaFields(schema).map((field) => [
      JSON.stringify(field.path),
      field.path.at(-1) === 'scheme' ? 'ED25519' : field.path.at(-1) === 'amount' ? '10.50' : 'Test'
    ])
  );
  const command = commandFrom(schema, values);

  assert.equal(command.type, 'custom');
  assert.equal(command.authorityId, 'treasury');
  assert.equal(command.artifact.typed.amount, '10.50');
  assert.throws(() => validateValue(schema, { ...command, authorityId: 'other' }));
  assert.throws(() => validateValue({ type: 'integer', minimum: 1, maximum: 10 }, 11));
  assert.throws(() => validateValue({ type: 'array', items: { type: 'integer' } }, [1, '2']));
});

test('failed, unknown, cancelled and expired operations cannot be executed', () => {
  const expiresAt = new Date(Date.now() + 60000).toISOString();

  for (const state of ['FAILED', 'OUTCOME_UNKNOWN', 'CANCELLED', 'EXPIRED', 'EXECUTING', 'SUCCEEDED'])
    assert.equal(available({ state, expiresAt }), false);

  assert.equal(available({ state: 'WAITING_APPROVALS', expiresAt }), true);
  assert.equal(available({ state: 'READY', expiresAt: new Date(0).toISOString() }), false);
});

test('demo changes stay isolated to the current workspace', async () => {
  const hub = new ExampleHub();

  await hub.request('/v1/keys', {
    method: 'POST',
    body: { keyId: 'local-demo', algorithm: 'ED25519', authorities: [] }
  });

  const keys = (await hub.request('/v1/identities')).body.result.items;

  assert.ok(keys.some((key) => key.keyId === 'local-demo'));

  const fresh = (await new ExampleHub().request('/v1/identities')).body.result.items;

  assert.ok(!fresh.some((key) => key.keyId === 'local-demo'));

  const controls = (await hub.request('/v1/system/controls')).body;

  assert.equal(controls.id, '1');
  assert.equal(controls.state, 'READY');
  assert.equal(controls.peers['1'], undefined);
  assert.deepEqual(controls.peers, {});
});
