import type { JsonObject } from '../model/hub.ts';
import { object, text } from './json.ts';
import { WEBAUTHN_BASE64URL } from '../constant/approval.ts';

export function decodeBase64Url(value: string): ArrayBuffer {
  if (!value || value.length > 1_400_000) throw new Error('Invalid passkey data.');
  if (!WEBAUTHN_BASE64URL.test(value) || value.length % 4 === 1) throw new Error('Invalid passkey data.');

  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), (character) => character.charCodeAt(0))
    .buffer;
}

export function encodeBase64Url(value: ArrayBuffer): string {
  return btoa(Array.from(new Uint8Array(value), (byte) => String.fromCharCode(byte)).join(''))
    .replaceAll('+', '-')
    .replaceAll('/', '_')
    .replaceAll('=', '');
}

export function randomChallenge(): string {
  return encodeBase64Url(crypto.getRandomValues(new Uint8Array(32)).buffer);
}

export function localPasskeyUrl(value: string): string | null {
  const url = new URL(value);

  if (!['127.0.0.1', '[::1]'].includes(url.hostname)) return null;

  url.hostname = 'localhost';

  return url.href;
}

export async function sha256(value: BufferSource): Promise<ArrayBuffer> {
  return crypto.subtle.digest('SHA-256', value);
}

export function hex(value: ArrayBuffer): string {
  return Array.from(new Uint8Array(value), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

export function creationOptions(value: JsonObject): PublicKeyCredentialCreationOptions {
  const user = object(value.user);
  const exclude = Array.isArray(value.excludeCredentials)
    ? value.excludeCredentials.map((item) => {
        const credential = object(item);

        return { ...credential, id: decodeBase64Url(text(credential.id)) };
      })
    : [];

  return {
    ...value,
    challenge: decodeBase64Url(text(value.challenge)),
    user: { ...user, id: decodeBase64Url(text(user.id)) },
    excludeCredentials: exclude
  } as unknown as PublicKeyCredentialCreationOptions;
}

export function assertionOptions(value: JsonObject): PublicKeyCredentialRequestOptions {
  const allow = Array.isArray(value.allowCredentials)
    ? value.allowCredentials.map((item) => {
        const credential = object(item);

        return { ...credential, id: decodeBase64Url(text(credential.id)) };
      })
    : [];

  if (!allow.length) throw new Error('No registered passkey can approve this request.');

  return {
    ...value,
    challenge: decodeBase64Url(text(value.challenge)),
    allowCredentials: allow
  } as unknown as PublicKeyCredentialRequestOptions;
}
