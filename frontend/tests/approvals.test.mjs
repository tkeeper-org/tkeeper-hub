import assert from 'node:assert/strict';
import test from 'node:test';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { approveWithPasskey, registerSecurityKey } from '../src/service/PasskeyService.ts';
import { assertionOptions } from '../src/util/webauthn.ts';
import { browserMock, invitation, serializeAssertion, softwareAuthenticator } from './support/authenticator.mjs';

async function enroll(t, hub = new ExampleHub()) {
  const authenticator = softwareAuthenticator();

  browserMock(t, authenticator);

  const invite = await invitation(hub);

  const person = (await registerSecurityKey(hub, { invitationToken: invite.token })).body;

  return { hub, authenticator, person, invite };
}

const sample = async (hub) => (await hub.request('/v1/demo/approvals', { method: 'POST' })).body;

const status = async (hub, id) => (await hub.request(`/v1/operations/${id}/approvals`)).body;

const options = async (hub, id, ref) =>
  (await hub.request(`/v1/operations/${id}/approvals/webauthn/options`, { method: 'POST', body: { ref } })).body;

const execute = async (hub, id) =>
  (await hub.request(`/v1/operations/${id}/execute`, { method: 'POST', body: {} })).body;

const savedOperation = async (hub, id) => (await hub.request(`/v1/operations/${id}`)).body;

const generation = async (hub) =>
  (await hub.request('/v1/identities')).body.result.items.find((row) => row.keyId === 'demo-passkey').generation;

test('historical demo operations show requirements without inventing a received count', async () => {
  const hub = new ExampleHub();
  const complete = (await hub.request('/v1/operations')).body.items.find((row) => row.state === 'SUCCEEDED');

  const progress = await status(hub, complete.operationId);

  assert.equal(progress.canApprove, false);
  assert.equal(progress.canExecute, false);
  assert.ok(progress.requirements.every((group) => !Object.hasOwn(group, 'received')));
});

test('only an invitation can enroll a person; adding a machine never creates a human identity', async () => {
  const hub = new ExampleHub();

  assert.deepEqual((await hub.request('/v1/approvers/me')).body.items, []);

  const machineRequest = (await hub.request('/v1/operations')).body.items[0];

  assert.equal((await status(hub, machineRequest.operationId)).reason, 'NOT_ELIGIBLE');
  await assert.rejects(
    hub.request('/v1/approvers/webauthn/registration/options', {
      method: 'POST',
      body: { metadata: { displayName: 'Self-added' } }
    }),
    { code: 'INVITATION_REQUIRED' }
  );
  await assert.rejects(sample(hub), { code: 'APPROVER_REGISTRATION_REQUIRED' });
  await assert.rejects(
    hub.request('/v1/approvers', { method: 'POST', body: { id: 'bypass', credential: { type: 'WEBAUTHN' } } }),
    { code: 'WEBAUTHN_REGISTRATION_REQUIRED' }
  );

  await hub.request('/v1/approvers', {
    method: 'POST',
    body: {
      id: 'service',
      credential: { type: 'SIGNATURE', algorithm: 'ED25519', publicKey64: 'A'.repeat(43) + '=' },
      metadata: { displayName: 'Service' }
    }
  });

  assert.deepEqual((await hub.request('/v1/approvers/me')).body.items, []);
});

test('invitation enrollment binds the admin-chosen person to a real credential and consumes the link', async (t) => {
  const { hub, person, invite } = await enroll(t);

  assert.equal(person.credential.type, 'WEBAUTHN');
  assert.equal(person.metadata.displayName, 'Demo approver');
  assert.equal((await hub.request('/v1/approvers/me')).body.items[0].ref, person.ref);

  const used = (await hub.request(`/v1/approvers/invitations/${invite.token}`)).body;

  assert.equal(used.state, 'REGISTERED');
  assert.equal(used.token, undefined);

  const list = (await hub.request('/v1/approvers/invitations')).body.items;

  assert.equal(list[0].token, undefined);
  await assert.rejects(
    hub.request('/v1/approvers/webauthn/registration/options', {
      method: 'POST',
      body: { invitationToken: invite.token }
    })
  );
});

test('the last passkey approval executes automatically and changes the saved key generation once', async (t) => {
  const { hub, person } = await enroll(t);
  const operation = await sample(hub);

  assert.equal((await sample(hub)).operationId, operation.operationId);

  let progress = await status(hub, operation.operationId);

  assert.equal(progress.canApprove, true);
  assert.equal(progress.canExecute, false);
  assert.equal(progress.credentials[0].ref, person.ref);
  assert.equal(progress.requirements[0].received, 0);
  await assert.rejects(hub.request(`/v1/operations/${operation.operationId}/execute`, { method: 'POST', body: {} }), {
    code: 'APPROVALS_REQUIRED'
  });
  await assert.rejects(
    hub.request(`/v1/operations/${operation.operationId}/execute`, { method: 'POST', body: { proofs: [{}] } }),
    { code: 'PROOF_IMPORT_UNSUPPORTED' }
  );

  progress = (await approveWithPasskey(hub, operation.operationId, person.ref)).body;

  assert.equal(progress.canApprove, false);
  assert.equal(progress.receivedByMe, true);
  assert.equal(progress.canExecute, false);
  assert.equal(progress.requirements[0].received, 1);
  assert.equal((await savedOperation(hub, operation.operationId)).state, 'SUCCEEDED');

  assert.equal(
    (await hub.request('/v1/identities')).body.result.items.find((row) => row.keyId === 'demo-passkey').generation,
    2
  );
  await assert.rejects(hub.request(`/v1/operations/${operation.operationId}/execute`, { method: 'POST', body: {} }), {
    code: 'OPERATION_CHANGED'
  });
});

test('registering a person grants no approval authority over machine-only policies', async (t) => {
  const { hub, person } = await enroll(t);

  const original = (await hub.request('/v1/operations')).body.items.find(
    (row) => row.type === 'dkg' && row.state === 'WAITING_APPROVALS'
  );

  const progress = await status(hub, original.operationId);

  assert.equal(progress.reason, 'NOT_ELIGIBLE');
  assert.equal(progress.canApprove, false);
  assert.equal(progress.canExecute, false);
  assert.ok(progress.requirements[0].approvers.every((row) => row.type === 'SIGNATURE'));
  await assert.rejects(options(hub, original.operationId, person.ref), { code: 'NOT_ELIGIBLE' });
});

test('invalid proofs are collected without a verification oracle and fail the operation at execution', async (t) => {
  const { hub, person, authenticator } = await enroll(t);

  const other = softwareAuthenticator();
  const mutations = [
    (opts) => authenticator.assertion(opts, { challenge: 'different' }),
    (opts) => authenticator.assertion(opts, { origin: 'https://attacker.example' }),
    (opts) => authenticator.assertion(opts, { crossOrigin: true }),
    (opts) => authenticator.assertion(opts, { crossOrigin: 'false' }),
    (opts) => authenticator.assertion(opts, { topOrigin: 'http://localhost:4173' }),
    (opts) => authenticator.assertion(opts, {}, 1),
    (opts) => authenticator.assertion(opts, {}, 13),
    (opts) => authenticator.assertion(opts, {}, 21),
    (opts) => other.assertion(opts),
    (opts) => {
      const result = authenticator.assertion(opts);

      result.response.userHandle = Uint8Array.from([1]).buffer;

      return result;
    },
    (opts) => {
      const result = authenticator.assertion(opts);

      new Uint8Array(result.response.signature)[10] ^= 1;

      return result;
    }
  ];

  for (const mutate of mutations) {
    const operation = await sample(hub);
    const prepared = await options(hub, operation.operationId, person.ref);

    const credential = serializeAssertion(mutate(assertionOptions(prepared.publicKey)));
    const collected = (
      await hub.request(`/v1/operations/${operation.operationId}/approvals/webauthn`, {
        method: 'POST',
        body: { approvalId: prepared.approvalId, credential }
      })
    ).body;

    assert.equal(collected.requirements[0].received, 1);
    assert.equal(collected.canExecute, false);

    const failed = await savedOperation(hub, operation.operationId);

    assert.equal(failed.state, 'FAILED');
    assert.equal(failed.errorCode, 'POLICY_VIOLATION');
    assert.equal(await generation(hub), 1);
    assert.equal((await status(hub, operation.operationId)).canExecute, false);
    await assert.rejects(execute(hub, operation.operationId), { code: 'OPERATION_CHANGED' });
    await assert.rejects(options(hub, operation.operationId, person.ref), { code: 'NOT_ELIGIBLE' });
    await assert.rejects(
      hub.request(`/v1/operations/${operation.operationId}/approvals/webauthn`, {
        method: 'POST',
        body: { approvalId: prepared.approvalId, credential }
      }),
      { code: 'APPROVAL_CHANGED' }
    );
  }
});

test('a proof signed for another operation fails only when its recipient operation executes', async (t) => {
  const { hub, person, authenticator } = await enroll(t);
  const one = await sample(hub);

  const two = (await hub.request('/v1/keys/refresh', { method: 'POST', body: one.request })).body;

  const source = await options(hub, one.operationId, person.ref);
  const target = await options(hub, two.operationId, person.ref);

  const credential = serializeAssertion(authenticator.assertion(assertionOptions(source.publicKey)));

  await hub.request(`/v1/operations/${two.operationId}/approvals/webauthn`, {
    method: 'POST',
    body: { approvalId: target.approvalId, credential }
  });

  assert.equal((await status(hub, two.operationId)).canExecute, false);
  assert.equal((await savedOperation(hub, two.operationId)).state, 'FAILED');
  assert.equal(await generation(hub), 1);
});

test('an approval is bound to its operation and challenge; replay and concurrent duplicate submissions never count twice', async (t) => {
  const { hub, person, authenticator } = await enroll(t);
  const one = await sample(hub);

  const two = (await hub.request('/v1/keys/refresh', { method: 'POST', body: { ...one.request } })).body;

  const prepared = await options(hub, one.operationId, person.ref);

  const credential = serializeAssertion(authenticator.assertion(assertionOptions(prepared.publicKey)));

  await assert.rejects(
    hub.request(`/v1/operations/${two.operationId}/approvals/webauthn`, {
      method: 'POST',
      body: { approvalId: prepared.approvalId, credential }
    }),
    { code: 'APPROVAL_CHANGED' }
  );
  assert.equal((await status(hub, two.operationId)).requirements[0].received, 0);

  const fresh = await options(hub, one.operationId, person.ref);

  const body = {
    approvalId: fresh.approvalId,
    credential: serializeAssertion(authenticator.assertion(assertionOptions(fresh.publicKey)))
  };

  const results = await Promise.allSettled(
    [1, 2].map(() => hub.request(`/v1/operations/${one.operationId}/approvals/webauthn`, { method: 'POST', body }))
  );

  assert.equal(results.filter((row) => row.status === 'fulfilled').length, 1);
  assert.equal((await status(hub, one.operationId)).requirements[0].received, 1);
  assert.equal((await savedOperation(hub, one.operationId)).state, 'SUCCEEDED');
  assert.equal(await generation(hub), 2);
  await assert.rejects(hub.request(`/v1/operations/${one.operationId}/approvals/webauthn`, { method: 'POST', body }), {
    code: 'APPROVAL_CHANGED'
  });
});

test('expired invitations and assertion challenges cannot be used', async (t) => {
  const hub = new ExampleHub();

  const invite = await invitation(hub);

  const time = Date.now();
  const now = t.mock.method(Date, 'now', () => Date.parse(invite.expiresAt));

  await assert.rejects(
    hub.request('/v1/approvers/webauthn/registration/options', {
      method: 'POST',
      body: { invitationToken: invite.token }
    }),
    { code: 'INVITATION_EXPIRED' }
  );

  now.mock.restore();

  const { person } = await enroll(t, hub);
  const operation = await sample(hub);
  const prepared = await options(hub, operation.operationId, person.ref);

  t.mock.method(Date, 'now', () => prepared.expiresAt + 1);

  await assert.rejects(
    hub.request(`/v1/operations/${operation.operationId}/approvals/webauthn`, {
      method: 'POST',
      body: { approvalId: prepared.approvalId, credential: {} }
    }),
    { code: 'APPROVAL_CHANGED' }
  );
  assert.equal((await status(hub, operation.operationId)).canExecute, false);
});

test('an expired registration session never consumes an invitation or adds an approver', async (t) => {
  const hub = new ExampleHub(),
    authenticator = softwareAuthenticator();
  const originalTime = Date.now();

  browserMock(t, authenticator, {
    create: async ({ publicKey }) => {
      const result = authenticator.registration(publicKey);

      t.mock.method(Date, 'now', () => originalTime + 600_000);

      return result;
    }
  });

  const invite = await invitation(hub);

  await assert.rejects(registerSecurityKey(hub, { invitationToken: invite.token }), { code: 'REGISTRATION_EXPIRED' });
  assert.deepEqual((await hub.request('/v1/approvers/me')).body.items, []);
  assert.equal((await hub.request(`/v1/approvers/invitations/${invite.token}`)).body.state, 'EXPIRED');
});

test('authenticator counter changes follow Keeper semantics and do not replace operation replay protection', async (t) => {
  const { hub, authenticator, person } = await enroll(t);
  const operation = await sample(hub);
  await approveWithPasskey(hub, operation.operationId, person.ref);
  const next = await sample(hub);

  authenticator.setCounter(0);

  assert.equal((await approveWithPasskey(hub, next.operationId, person.ref)).body.canExecute, false);
  assert.equal((await savedOperation(hub, next.operationId)).state, 'SUCCEEDED');
  assert.equal(await generation(hub), 3);
  assert.equal((await status(hub, next.operationId)).canExecute, false);
  await assert.rejects(execute(hub, next.operationId), { code: 'OPERATION_CHANGED' });
});

test('the original approval deadline survives refreshed challenges and closes before the mandate expires', async (t) => {
  const { hub, person } = await enroll(t);
  const operation = await sample(hub);

  const timestamp = operation.request.approvals.timestamp;
  const deadline = Date.parse(operation.approvalExpiresAt);

  assert.equal(deadline - timestamp, 180_000);
  assert.ok(deadline < Date.parse(operation.expiresAt));

  const first = await options(hub, operation.operationId, person.ref);

  const now = t.mock.method(Date, 'now', () => deadline - 5000);

  const last = await options(hub, operation.operationId, person.ref);

  assert.equal(first.expiresAt, deadline);
  assert.equal(last.expiresAt, deadline);
  assert.equal(last.publicKey.timeout, 5000);

  const progress = await status(hub, operation.operationId);

  assert.equal(progress.serverTime, new Date(deadline - 5000).toISOString());

  now.mock.mockImplementation(() => deadline);

  const expired = (await hub.request(`/v1/operations/${operation.operationId}`)).body;

  assert.equal(expired.state, 'EXPIRED');

  const closed = await status(hub, operation.operationId);

  assert.equal(closed.canApprove, false);
  assert.equal(closed.requirements[0].received, 0);
  assert.equal(closed.requirements[0].approvers[0].displayName, 'Demo approver');
  await assert.rejects(execute(hub, operation.operationId), { code: 'OPERATION_CHANGED' });
  assert.equal(await generation(hub), 1);
});

test('collecting every confirmation does not extend the execution window', async (t) => {
  const { hub, person } = await enroll(t);
  const operation = await sample(hub);
  const verify = hub.approvals.verifyExecution.bind(hub.approvals);

  t.mock.method(hub.approvals, 'verifyExecution', async (item) => {
    await verify(item);
    t.mock.method(Date, 'now', () => Date.parse(operation.approvalExpiresAt));
  });

  await approveWithPasskey(hub, operation.operationId, person.ref);

  const failed = await savedOperation(hub, operation.operationId);
  const progress = await status(hub, operation.operationId);

  assert.equal(progress.receivedByMe, true);
  assert.equal(progress.canExecute, false);
  assert.equal(failed.state, 'FAILED');
  assert.equal(failed.errorCode, 'EXECUTION_EXPIRED');
  await assert.rejects(execute(hub, operation.operationId), { code: 'OPERATION_CHANGED' });
  assert.equal(await generation(hub), 1);
});

test('manual calls after automatic execution cannot repeat the operation', async (t) => {
  const { hub, person } = await enroll(t);
  const operation = await sample(hub);
  await approveWithPasskey(hub, operation.operationId, person.ref);
  const results = await Promise.allSettled([execute(hub, operation.operationId), execute(hub, operation.operationId)]);

  assert.ok(results.every((row) => row.status === 'rejected' && row.reason.code === 'OPERATION_CHANGED'));
  assert.equal(await generation(hub), 2);
});

test('a valid proof cannot override refresh algorithm constraints and preserves the operation error', async (t) => {
  const { hub, person } = await enroll(t);
  const first = await sample(hub);

  const next = (
    await hub.request('/v1/keys/refresh', { method: 'POST', body: { ...first.request, algorithm: 'SECP256K1' } })
  ).body;

  await approveWithPasskey(hub, first.operationId, person.ref);
  await approveWithPasskey(hub, next.operationId, person.ref);
  const failed = await savedOperation(hub, next.operationId);

  assert.equal(failed.state, 'FAILED');
  assert.equal(failed.errorCode, 'KEY_ALGORITHM_MISMATCH');
  assert.equal(failed.responseStatus, 400);
  assert.equal(await generation(hub), 2);
  await assert.rejects(execute(hub, next.operationId), { code: 'OPERATION_CHANGED' });
});

test('duplicate eligible keys do not count one person twice toward a group threshold', async (t) => {
  const { hub, person } = await enroll(t);

  const keyId = 'demo.two-required';
  const policy = { fourEye: { m: 2, n: 2, keys: [{ ref: person.ref }, { ref: person.ref }], mode: 'STRICT' } };

  await hub.request('/v1/keys', { method: 'POST', body: { keyId, algorithm: 'ED25519', authorities: [], policy } });

  const operation = (
    await hub.request('/v1/keys/refresh', {
      method: 'POST',
      body: { keyId, generation: 1, algorithm: 'ED25519', authorities: [], policy }
    })
  ).body;
  const progress = (await approveWithPasskey(hub, operation.operationId, person.ref)).body;

  assert.equal(progress.requirements[0].total, 1);
  assert.equal(progress.requirements[0].received, 1);
  assert.equal(progress.canExecute, false);
  await assert.rejects(execute(hub, operation.operationId), { code: 'APPROVALS_REQUIRED' });
});

test('an invitation works in another demo tab and public enrollment is reflected in the inviter tab', async (t) => {
  const values = new Map();
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');

  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: { getItem: (key) => values.get(key) ?? null, setItem: (key, value) => values.set(key, value) }
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });

  const inviter = new ExampleHub();

  const invite = await invitation(inviter);

  assert.ok(
    [...values.values()].every((value) => !value.includes(invite.token)),
    'Only invitation token hashes are stored.'
  );

  const recipient = new ExampleHub();

  assert.equal((await recipient.request(`/v1/approvers/invitations/${invite.token}`)).body.state, 'PENDING');

  browserMock(t, softwareAuthenticator());

  const person = (await registerSecurityKey(recipient, { invitationToken: invite.token })).body;

  assert.equal((await inviter.request('/v1/approvers/me')).body.items[0].ref, person.ref);
  assert.equal((await inviter.request(`/v1/approvers/invitations/${invite.token}`)).body.state, 'REGISTERED');
});

test('cancelled operations cannot be approved even with an already issued challenge', async (t) => {
  const { hub, person } = await enroll(t);
  const operation = await sample(hub);
  const prepared = await options(hub, operation.operationId, person.ref);
  await hub.request(`/v1/operations/${operation.operationId}/cancel`, { method: 'POST' });

  await assert.rejects(
    hub.request(`/v1/operations/${operation.operationId}/approvals/webauthn`, {
      method: 'POST',
      body: { approvalId: prepared.approvalId, credential: {} }
    }),
    { code: 'APPROVAL_CHANGED' }
  );
});
