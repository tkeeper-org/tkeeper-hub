import assert from 'node:assert/strict';
import test from 'node:test';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { ApiError } from '../src/exception/ApiError.ts';
import { registerSecurityKey, finishSecurityKeyRegistration } from '../src/service/PasskeyService.ts';
import { approverInvitation, createdApproverInvitation, enrollmentAction } from '../src/util/approver.ts';
import { browserMock, invitation, softwareAuthenticator } from './support/authenticator.mjs';

const registrationOptions = async (hub, token) =>
  (
    await hub.request('/v1/approvers/webauthn/registration/options', {
      method: 'POST',
      body: { invitationToken: token }
    })
  ).body;

const status = async (hub, token) => (await hub.request(`/v1/approvers/invitations/${token}`)).body;

const time = Date.parse('2026-10-15T12:00:00Z');
const base = {
  invitationId: 'invitation',
  metadata: { displayName: 'Alice' },
  expiresAt: new Date(time + 300_000).toISOString(),
  serverTime: new Date(time).toISOString(),
  state: 'PENDING',
  reason: null
};

test('the invitation is the already prepared ceremony and reopening options does not renew it', async (t) => {
  const clock = t.mock.method(Date, 'now', () => time);
  const hub = new ExampleHub();

  const invite = await invitation(hub);

  const expiresAt = Date.parse(invite.expiresAt);

  const prepared = await registrationOptions(hub, invite.token);

  assert.equal(expiresAt - Date.parse(invite.serverTime), 300_000);
  assert.equal(prepared.expiresAt, expiresAt);

  clock.mock.mockImplementation(() => expiresAt - 5000);

  const fresh = await registrationOptions(hub, invite.token);

  assert.equal(fresh.registrationId, prepared.registrationId);
  assert.equal(fresh.publicKey.challenge, prepared.publicKey.challenge);
  assert.equal(fresh.publicKey.user.id, prepared.publicKey.user.id);
  assert.equal(fresh.expiresAt, expiresAt);
  assert.equal(fresh.publicKey.timeout, 5000);
  assert.equal(fresh.invitation, undefined);
  assert.equal(fresh.token, undefined);

  const inspection = await status(hub, invite.token);

  assert.equal(inspection.registration, undefined);
  assert.equal(inspection.token, undefined);
  await assert.rejects(registrationOptions(hub, prepared.registrationId), { code: 'INVITATION_NOT_FOUND' });
});

test('finish authenticates the invitation rather than a registration ID and a lost response is recoverable', async (t) => {
  const original = new ExampleHub(),
    authenticator = softwareAuthenticator();
  let created = 0,
    failOnce = true,
    preparedBody;

  browserMock(t, authenticator, {
    create: async ({ publicKey }) => {
      created++;

      return authenticator.registration(publicKey);
    }
  });

  const hub = {
    example: true,
    request: async (path, options) => {
      const result = await original.request(path, options);

      if (path.endsWith('/registration/finish') && failOnce) {
        failOnce = false;

        throw new ApiError('Response lost', 0, 'TRANSPORT_FAILURE', true);
      }

      return result;
    }
  };

  const invite = await invitation(hub, 'Alice');

  await assert.rejects(
    registerSecurityKey(hub, { invitationToken: invite.token }, undefined, (body) => {
      preparedBody = structuredClone(body);
    }),
    { unknownOutcome: true }
  );
  assert.deepEqual(Object.keys(preparedBody).sort(), ['credential', 'invitationToken']);
  assert.equal(preparedBody.invitationToken, invite.token);
  assert.equal((await status(hub, invite.token)).state, 'REGISTERED');

  const repeated = await finishSecurityKeyRegistration(hub, preparedBody);

  assert.equal(repeated.body.metadata.displayName, 'Alice');
  assert.equal(created, 1);
  assert.equal((await original.request('/v1/approvers/me')).body.items.length, 1);
  await assert.rejects(
    finishSecurityKeyRegistration(hub, {
      ...preparedBody,
      credential: { ...preparedBody.credential, id: 'different' }
    }),
    { code: 'INVITATION_USED' }
  );
  await assert.rejects(finishSecurityKeyRegistration(hub, { ...preparedBody, registrationId: 'legacy' }), {
    code: 'INVALID_REGISTRATION'
  });
});

test('browser registration uses authoritative remaining time despite a skewed browser clock', async (t) => {
  const original = new ExampleHub(),
    authenticator = softwareAuthenticator();

  const invite = await invitation(original);
  const prepared = await registrationOptions(original, invite.token);

  const serverTime = Date.parse(prepared.serverTime);
  let browserTimeout;

  browserMock(t, authenticator, {
    create: async ({ publicKey }) => {
      browserTimeout = publicKey.timeout;

      return authenticator.registration(publicKey);
    }
  });

  const hub = {
    example: true,
    request: async (path, options) =>
      path.endsWith('/registration/options')
        ? { body: { ...prepared, expiresAt: serverTime + 5000 } }
        : { status: 201, body: { ref: 'person@sha256:' + 'a'.repeat(64), credential: { type: 'WEBAUTHN' } } }
  };

  t.mock.method(Date, 'now', () => serverTime + 86_400_000);

  await registerSecurityKey(hub, { invitationToken: invite.token });

  assert.equal(browserTimeout, 5000);
});

test('expired options never open the browser or send a finish request', async (t) => {
  const original = new ExampleHub(),
    invite = await invitation(original);
  const prepared = await registrationOptions(original, invite.token);

  let created = 0,
    finished = 0;

  browserMock(t, softwareAuthenticator(), {
    create: async () => {
      created++;

      throw new Error('must not open');
    }
  });

  const hub = {
    example: true,
    request: async (path) => {
      if (path.endsWith('/registration/options'))
        return { body: { ...prepared, expiresAt: Date.parse(prepared.serverTime) } };

      finished++;

      throw new Error('must not finish');
    }
  };

  await assert.rejects(registerSecurityKey(hub, { invitationToken: invite.token }), /expired/);
  assert.equal(created, 0);
  assert.equal(finished, 0);
});

test('a malformed successful finish is an unknown outcome rather than a fake registered passkey', async () => {
  for (const body of [null, {}, { ref: 'person', credential: { type: 'SIGNATURE' } }]) {
    const hub = { example: false, request: async () => ({ status: 200, body }) };

    await assert.rejects(finishSecurityKeyRegistration(hub, { invitationToken: 'opaque', credential: {} }), {
      code: 'INVALID_RESPONSE',
      unknownOutcome: true
    });
  }
});

test('the native deadline aborts an open browser ceremony before any finish is sent', async (t) => {
  const original = new ExampleHub(),
    invite = await invitation(original);
  const prepared = await registrationOptions(original, invite.token);

  let finished = 0;

  browserMock(t, softwareAuthenticator(), {
    create: async ({ signal }) =>
      new Promise((_resolve, reject) => {
        const timeout = setTimeout(() => reject(new Error('The browser ceremony was not aborted.')), 200);

        signal.addEventListener(
          'abort',
          () => {
            clearTimeout(timeout);
            reject(new DOMException('expired', 'AbortError'));
          },
          { once: true }
        );
      })
  });

  const hub = {
    example: true,
    request: async (path) => {
      if (path.endsWith('/registration/options'))
        return { body: { ...prepared, expiresAt: Date.parse(prepared.serverTime) + 20 } };

      finished++;

      throw new Error('must not finish');
    }
  };

  await assert.rejects(registerSecurityKey(hub, { invitationToken: invite.token }), /invitation expired/);
  assert.equal(finished, 0);
});

test('invalid registration leaves the prepared invitation available for another browser response', async (t) => {
  const hub = new ExampleHub(),
    authenticator = softwareAuthenticator();
  let invalid = true;

  browserMock(t, authenticator, {
    create: async ({ publicKey }) => {
      const result = authenticator.registration(publicKey, invalid ? { origin: 'https://wrong.example' } : {});

      invalid = false;

      return result;
    }
  });

  const invite = await invitation(hub);
  const prepared = await registrationOptions(hub, invite.token);

  await assert.rejects(registerSecurityKey(hub, { invitationToken: invite.token }), { code: 'INVALID_REGISTRATION' });
  assert.equal((await status(hub, invite.token)).state, 'PENDING');
  assert.equal((await registrationOptions(hub, invite.token)).publicKey.challenge, prepared.publicKey.challenge);
  assert.equal((await registerSecurityKey(hub, { invitationToken: invite.token })).body.credential.type, 'WEBAUTHN');
});

test('older unfinished demo links expire while existing registered passkeys survive the protocol update', async (t) => {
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
  browserMock(t, softwareAuthenticator());

  const hub = new ExampleHub();

  const complete = await invitation(hub);

  const person = (await registerSecurityKey(hub, { invitationToken: complete.token })).body;

  const old = await invitation(hub);

  for (const [key, source] of values) {
    const data = JSON.parse(source);

    for (const [, row] of data.invitations) delete row.registration;

    values.set(key, JSON.stringify(data));
  }

  const fresh = new ExampleHub();

  assert.equal((await status(fresh, old.token)).state, 'EXPIRED');
  assert.equal((await status(fresh, complete.token)).state, 'REGISTERED');
  assert.equal((await fresh.request('/v1/approvers/me')).body.items[0].ref, person.ref);
});

test('enrollment recovery never creates a second credential for a pending or completed finish', () => {
  assert.equal(enrollmentAction(base, false, time), 'REGISTER');
  assert.equal(enrollmentAction(base, false, time + 300_000), 'EXPIRED');
  assert.equal(enrollmentAction({ ...base, reason: 'REGISTRATION_IN_PROGRESS' }, false, time), 'CHECK');
  assert.equal(enrollmentAction({ ...base, reason: 'REGISTRATION_IN_PROGRESS' }, false, time + 300_000), 'CHECK');
  assert.equal(enrollmentAction(base, true, time + 300_000), 'COMPLETE');
  assert.equal(enrollmentAction({ ...base, state: 'REGISTERED' }, true, time), 'DONE');
  assert.equal(enrollmentAction({ ...base, state: 'REGISTERED' }, false, time), 'DONE');
  assert.equal(enrollmentAction({ ...base, reason: 'UNKNOWN_STATUS' }, false, time), 'CHECK');
});

test('invitation decoding rejects unusable links and deadlines without inventing defaults', () => {
  assert.equal(approverInvitation({ ...base, reason: undefined }).reason, null);

  const created = createdApproverInvitation({ ...base, token: 'a'.repeat(43) });

  assert.equal(created.token, 'a'.repeat(43));

  for (const row of [
    { ...base, serverTime: 'bad' },
    { ...base, expiresAt: 1 },
    { ...base, state: 'OTHER' },
    { ...base, metadata: null }
  ])
    assert.throws(() => approverInvitation(row));

  for (const token of [undefined, '', 'not a token', 'a'.repeat(44)])
    assert.throws(() => createdApproverInvitation({ ...base, token }));
});
