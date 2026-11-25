import type { DemoPasskey } from '../model/approval.ts';
import type { JsonObject } from '../../../../src/model/hub.ts';
import { object, text } from '../../../../src/util/json.ts';
import { decodeBase64Url, sha256 } from '../../../../src/util/webauthn.ts';
import { WEBAUTHN_FLAGS } from '../constant/approval.ts';

export function checkClientData(credential: JsonObject, type: string, challenge: string, origin: string): ArrayBuffer {
  if (credential.type !== 'public-key' || typeof credential.rawId !== 'string')
    throw new Error('The passkey response is invalid.');
  if (credential.id !== credential.rawId) throw new Error('The passkey response is invalid.');

  decodeBase64Url(credential.rawId);

  const bytes = decodeBase64Url(text(object(credential.response).clientDataJSON, ''));
  const data = JSON.parse(new TextDecoder().decode(bytes));
  const invalidCrossOrigin = Object.hasOwn(data, 'crossOrigin') && data.crossOrigin !== false;

  if (data.type !== type || data.challenge !== challenge)
    throw new Error('The passkey response belongs to a different request or website.');
  if (data.origin !== origin || invalidCrossOrigin)
    throw new Error('The passkey response belongs to a different request or website.');
  if (Object.hasOwn(data, 'topOrigin'))
    throw new Error('The passkey response belongs to a different request or website.');

  return bytes;
}

export async function checkAuthenticatorData(value: string, rpId: string): Promise<ArrayBuffer> {
  const bytes = decodeBase64Url(value);
  const data = new Uint8Array(bytes);
  const hash = new Uint8Array(await sha256(new TextEncoder().encode(rpId)));

  if (data.length < 37 || !hash.every((byte, index) => byte === data[index]))
    throw new Error('Verify your identity with the registered passkey.');
  if ((data[32] & 5) !== 5) throw new Error('Verify your identity with the registered passkey.');

  return bytes;
}

export async function verifyDemoAssertion(
  credential: JsonObject,
  passkey: DemoPasskey,
  challenge: string,
  origin: string
): Promise<number> {
  const clientData = checkClientData(credential, 'webauthn.get', challenge, origin);

  if (credential.rawId !== passkey.credentialId) throw new Error('Use the passkey registered to your account.');

  const response = object(credential.response);
  const userHandleMismatch =
    response.userHandle !== null && response.userHandle !== undefined && response.userHandle !== passkey.userHandle;

  if (userHandleMismatch) throw new Error('This passkey belongs to a different account.');

  const authData = await checkAuthenticatorData(text(response.authenticatorData, ''), new URL(origin).hostname);

  const flags = new Uint8Array(authData)[32];
  const backupEligible = Boolean(flags & WEBAUTHN_FLAGS.BACKUP_ELIGIBLE);
  const backedUp = Boolean(flags & WEBAUTHN_FLAGS.BACKED_UP);

  if (passkey.backupEligible !== undefined && backupEligible !== passkey.backupEligible)
    throw new Error('The passkey backup flags do not match its registration.');
  if (backedUp && !backupEligible) throw new Error('The passkey backup flags do not match its registration.');

  const hash = await sha256(clientData);

  const message = new Uint8Array(authData.byteLength + hash.byteLength);

  message.set(new Uint8Array(authData));
  message.set(new Uint8Array(hash), authData.byteLength);

  const signature = derSignature(decodeBase64Url(text(response.signature, '')));

  const publicKey = await crypto.subtle.importKey(
    'spki',
    decodeBase64Url(passkey.publicKey64),
    { name: 'ECDSA', namedCurve: 'P-256' },
    false,
    ['verify']
  );

  if (!(await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, publicKey, signature, message)))
    throw new Error('The passkey signature could not be verified.');

  const count = new DataView(authData).getUint32(33);

  return count;
}

export function derSignature(value: ArrayBuffer): ArrayBuffer {
  const bytes = new Uint8Array(value);

  if (bytes.length < 8 || bytes[0] !== 0x30) throw new Error('Invalid passkey signature.');
  if (bytes[1] !== bytes.length - 2) throw new Error('Invalid passkey signature.');

  let offset = 2;
  const raw = new Uint8Array(64);

  for (let part = 0; part < 2; part++) {
    if (bytes[offset++] !== 2) throw new Error('Invalid passkey signature.');

    const length = bytes[offset++];

    if (!length || length > 33) throw new Error('Invalid passkey signature.');
    if (offset + length > bytes.length || bytes[offset] & 0x80) throw new Error('Invalid passkey signature.');

    const redundantLeadingZero = length > 1 && bytes[offset] === 0 && !(bytes[offset + 1] & 0x80);

    if (redundantLeadingZero) throw new Error('Invalid passkey signature.');

    const start = offset + (bytes[offset] === 0 ? 1 : 0);
    const integer = bytes.subarray(start, offset + length);

    if (integer.length > 32) throw new Error('Invalid passkey signature.');

    raw.set(integer, (part + 1) * 32 - integer.length);
    offset += length;
  }

  if (offset !== bytes.length) throw new Error('Invalid passkey signature.');

  return raw.buffer;
}
