import { createHash, generateKeyPairSync, randomBytes, sign } from 'node:crypto';

export const ORIGIN = 'http://localhost:4173';

const buffer = (value) => (value instanceof ArrayBuffer ? value.slice(0) : Uint8Array.from(value).buffer);

const encode = (value) => Buffer.from(value).toString('base64url');

export function softwareAuthenticator() {
  const { publicKey, privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1' });
  const spki = publicKey.export({ format: 'der', type: 'spki' });
  const jwk = publicKey.export({ format: 'jwk' });
  const id = randomBytes(32);
  let userHandle = null;
  let count = 0;

  const authenticatorData = (registration = false, flags = registration ? 0x45 : 0x05) => {
    const data = Buffer.alloc(37);

    createHash('sha256').update('localhost').digest().copy(data);
    data[32] = flags;
    data.writeUInt32BE(count, 33);

    if (!registration) return data;

    const length = Buffer.alloc(2);

    length.writeUInt16BE(id.length);

    const cose = Buffer.concat([
      Buffer.from([0xa5, 1, 2, 3, 0x26, 0x20, 1, 0x21, 0x58, 0x20]),
      Buffer.from(jwk.x, 'base64url'),
      Buffer.from([0x22, 0x58, 0x20]),
      Buffer.from(jwk.y, 'base64url')
    ]);

    return Buffer.concat([data, Buffer.alloc(16), length, id, cose]);
  };

  function registration(options, overrides = {}) {
    userHandle = buffer(options.user.id);

    const clientDataJSON = buffer(
      Buffer.from(
        JSON.stringify({ type: 'webauthn.create', challenge: encode(options.challenge), origin: ORIGIN, ...overrides })
      )
    );

    return {
      id: encode(id),
      rawId: buffer(id),
      type: 'public-key',
      response: {
        clientDataJSON,
        attestationObject: buffer(Buffer.from([0xa0])),
        getTransports: () => ['internal'],
        getPublicKey: () => buffer(spki),
        getPublicKeyAlgorithm: () => -7,
        getAuthenticatorData: () => buffer(authenticatorData(true))
      },
      getClientExtensionResults: () => ({ credProps: { rk: true } })
    };
  }

  function assertion(options, overrides = {}, flags = 5) {
    count++;

    const clientDataJSON = buffer(
      Buffer.from(
        JSON.stringify({ type: 'webauthn.get', challenge: encode(options.challenge), origin: ORIGIN, ...overrides })
      )
    );
    const authData = authenticatorData(false, flags);
    const message = Buffer.concat([authData, createHash('sha256').update(Buffer.from(clientDataJSON)).digest()]);

    return {
      id: encode(id),
      rawId: buffer(id),
      type: 'public-key',
      response: {
        clientDataJSON,
        authenticatorData: buffer(authData),
        signature: buffer(sign('sha256', message, privateKey)),
        userHandle
      },
      getClientExtensionResults: () => ({})
    };
  }

  return {
    registration,
    assertion,
    id: encode(id),
    spki,
    setCounter: (value) => {
      count = value;
    }
  };
}

export function browserMock(t, authenticator, { create, get } = {}) {
  const changes = {
    isSecureContext: true,
    PublicKeyCredential: class {},
    navigator: {
      credentials: {
        create: create ?? (async ({ publicKey }) => authenticator.registration(publicKey)),
        get: get ?? (async ({ publicKey }) => authenticator.assertion(publicKey))
      }
    }
  };
  const previous = Object.fromEntries(
    Object.keys(changes).map((key) => [key, Object.getOwnPropertyDescriptor(globalThis, key)])
  );

  for (const [key, value] of Object.entries(changes))
    Object.defineProperty(globalThis, key, { configurable: true, value });

  t.after(() => {
    for (const [key, descriptor] of Object.entries(previous))
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
  });
}

export function serializeAssertion(value) {
  return {
    id: value.id,
    rawId: encode(value.rawId),
    type: value.type,
    response: Object.fromEntries(
      Object.entries(value.response).map(([key, value]) => [key, value === null ? null : encode(value)])
    ),
    clientExtensionResults: value.getClientExtensionResults()
  };
}

export async function invitation(hub, displayName = 'Demo approver') {
  return (await hub.request('/v1/approvers/invitations', { method: 'POST', body: { metadata: { displayName } } })).body;
}
