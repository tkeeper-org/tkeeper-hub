const BASE64URL = /^[A-Za-z0-9_-]+$/;
const MAX_SEGMENT_BYTES = 1_400_000;

export class InvalidTokenError extends Error {
  constructor(message, options) {
    super(message, options);
    this.name = 'InvalidTokenError';
  }
}

export function jwtDecode(token, options = {}) {
  if (typeof token !== 'string') throw new InvalidTokenError('JWT must be a string.');
  const part = token.split('.')[options?.header === true ? 0 : 1];
  if (!part) throw new InvalidTokenError('JWT segment is missing.');
  if (part.length > MAX_SEGMENT_BYTES || !BASE64URL.test(part) || part.length % 4 === 1) {
    throw new InvalidTokenError('JWT segment must contain base64url data.');
  }

  try {
    const bytes = Uint8Array.from(atob(part.replaceAll('-', '+').replaceAll('_', '/')), value => value.charCodeAt(0));
    return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
  } catch (cause) {
    throw new InvalidTokenError('JWT segment must contain UTF-8 JSON.', { cause });
  }
}
