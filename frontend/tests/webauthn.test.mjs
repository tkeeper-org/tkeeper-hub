import assert from 'node:assert/strict';
import test from 'node:test';
import { assertionOptions, creationOptions, decodeBase64Url, encodeBase64Url } from '../src/util/webauthn.ts';
import { registerSecurityKey } from '../src/service/PasskeyService.ts';
import { WebAuthnCancelledError } from '../src/exception/WebAuthnCancelledError.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { browserMock, invitation, softwareAuthenticator } from './support/authenticator.mjs';
import { localPasskeyUrl } from '../src/util/webauthn.ts';

test('local demo URLs use a domain for WebAuthn and preserve the invitation fragment', () => {
  for (const host of ['127.0.0.1', '[::1]'])
    assert.equal(
      localPasskeyUrl(`http://${host}:4173/?demo=1#invite/secret-token`),
      'http://localhost:4173/?demo=1#invite/secret-token'
    );

  for (const value of [
    'http://localhost:4173/#invite/token',
    'https://hub.example/#invite/token',
    'https://customer.example:8443/'
  ])
    assert.equal(localPasskeyUrl(value), null);
});

test('WebAuthn Base64URL preserves binary challenges without padding', () => {
  const bytes = Uint8Array.from([0, 127, 128, 250, 255]);
  const encoded = encodeBase64Url(bytes.buffer);

  assert.equal(encoded, 'AH-A-v8');
  assert.deepEqual(new Uint8Array(decodeBase64Url(encoded)), bytes);
});

test('registration converts only binary browser fields and preserves constraints', () => {
  const pubKeyCredParams = [-49, -50, -48, -7].map((alg) => ({ type: 'public-key', alg }));
  const options = creationOptions({
    challenge: 'AH-A-v8',
    user: { id: 'AQID', name: 'alice', displayName: 'Alice' },
    rp: { id: 'keeper.example', name: 'Keeper' },
    pubKeyCredParams,
    authenticatorSelection: { userVerification: 'required' },
    excludeCredentials: [{ type: 'public-key', id: 'AQI' }]
  });

  assert.deepEqual(new Uint8Array(options.challenge), Uint8Array.from([0, 127, 128, 250, 255]));
  assert.deepEqual(new Uint8Array(options.user.id), Uint8Array.from([1, 2, 3]));
  assert.deepEqual(new Uint8Array(options.excludeCredentials[0].id), Uint8Array.from([1, 2]));
  assert.equal(options.authenticatorSelection.userVerification, 'required');
  assert.equal(options.rp.id, 'keeper.example');
  assert.deepEqual(options.pubKeyCredParams, pubKeyCredParams);
});

test('demo registration requires the browser authenticator and a valid admin invitation', async (t) => {
  let created = 0;
  const authenticator = softwareAuthenticator();

  browserMock(t, authenticator, {
    create: async ({ publicKey }) => {
      created++;

      return authenticator.registration(publicKey);
    }
  });

  const hub = new ExampleHub();

  const invite = await invitation(hub, 'Alice');
  const result = await registerSecurityKey(hub, { invitationToken: invite.token });

  assert.equal(created, 1);
  assert.equal(result.body.credential.credentialId, authenticator.id);
  assert.equal(result.body.metadata.displayName, 'Alice');
});

test('assertion conversion preserves the server challenge, RP and allowed credential list', () => {
  const result = assertionOptions({
    challenge: 'AQID',
    rpId: 'keeper.example',
    userVerification: 'required',
    allowCredentials: [{ type: 'public-key', id: 'BAUG', transports: ['usb'] }]
  });

  assert.deepEqual(new Uint8Array(result.challenge), Uint8Array.of(1, 2, 3));
  assert.deepEqual(new Uint8Array(result.allowCredentials[0].id), Uint8Array.of(4, 5, 6));
  assert.equal(result.userVerification, 'required');
  assert.equal(result.rpId, 'keeper.example');
  assert.deepEqual(result.allowCredentials[0].transports, ['usb']);
  assert.throws(() => assertionOptions({ challenge: 'AQID', allowCredentials: [] }));
});

test('cancelling the browser ceremony never finishes registration and leaves the invitation reusable', async (t) => {
  browserMock(t, softwareAuthenticator(), {
    create: async () => {
      throw new DOMException('cancelled', 'NotAllowedError');
    }
  });

  const hub = new ExampleHub();

  const invite = await invitation(hub);

  await assert.rejects(registerSecurityKey(hub, { invitationToken: invite.token }), WebAuthnCancelledError);
  assert.equal((await hub.request(`/v1/approvers/invitations/${invite.token}`)).body.state, 'PENDING');
  assert.deepEqual((await hub.request('/v1/approvers/me')).body.items, []);
});

test('binary conversion rejects malformed and oversized Base64URL', () => {
  for (const value of ['', 'A', 'a b', '++//', 'AQ==', 'A'.repeat(1_400_001)])
    assert.throws(() => decodeBase64Url(value));
});
