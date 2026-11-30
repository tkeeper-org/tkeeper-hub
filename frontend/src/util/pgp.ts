import {
  BASE64,
  PGP_ARMOR,
  PGP_ARMOR_CHECKSUM,
  PGP_ARMOR_END,
  PGP_ARMOR_HEADER,
  PGP_BINARY_EXPORT_COMMAND,
  PGP_LIMITS,
  PGP_PACKET_TAGS,
  PGP_PUBLIC_BLOCK,
  WHITESPACE
} from '../constant/pgp.ts';
import type { EncryptedShare, PgpKeyCheck } from '../model/pgp.ts';

export function inspectPgpKey(input: string): PgpKeyCheck {
  const value = input.trim();

  if (!value) return { state: 'empty' };
  if (value.length > PGP_LIMITS.maxKeyChars)
    return invalid(`The key is longer than ${PGP_LIMITS.maxKeyChars / 1024} KiB. Export only one public key.`);

  return PGP_ARMOR.test(value) ? armoredKey(value) : binaryKey(value);
}

export function preparePgpKeys(keys: string[], expected?: number): string[] {
  const values = keys.map((key) => key.trim());

  if (!values.length || values.length > PGP_LIMITS.maxKeys)
    throw new Error(`Add between 1 and ${PGP_LIMITS.maxKeys} custodian keys.`);
  if (expected && values.length !== expected)
    throw new Error(`Add exactly ${expected} custodian keys, one for each unseal share.`);

  const seen = new Map<string, number>();

  values.forEach((value, index) => {
    const check = inspectPgpKey(value);

    if (check.state === 'empty') throw new Error(`Add the custodian key for share ${index + 1}.`);
    if (check.state === 'invalid') throw new Error(`Share ${index + 1}: ${check.message}`);

    const previous = seen.get(check.packets);

    if (previous !== undefined)
      throw new Error(`Shares ${previous + 1} and ${index + 1} use the same key. Use a different custodian for each share.`);

    seen.set(check.packets, index);
  });

  const total = values.reduce((sum, value) => sum + value.length, 0);

  if (total > PGP_LIMITS.maxTotalChars) throw new Error('The custodian keys are larger than 1 MiB together.');

  return values;
}

export function duplicateKeys(keys: string[]): Map<number, number> {
  const seen = new Map<string, number>();
  const duplicates = new Map<number, number>();

  keys.forEach((key, index) => {
    const check = inspectPgpKey(key);

    if (check.state !== 'valid') return;

    const first = seen.get(check.packets);

    if (first === undefined) seen.set(check.packets, index);
    else duplicates.set(index, first);
  });

  return duplicates;
}

export async function readPgpKeyFile(file: Blob): Promise<string> {
  if (file.size > PGP_LIMITS.maxKeyChars) throw new Error('This file is too large to be one public key.');

  const bytes = new Uint8Array(await file.arrayBuffer());

  if (bytes.length && (bytes[0] & 0x80) !== 0) return toBase64(bytes);

  return new TextDecoder('utf-8', { fatal: false }).decode(bytes).trim();
}

export function encryptedShares(shares: string[], fingerprints: string[]): EncryptedShare[] {
  if (shares.length !== fingerprints.length)
    throw new Error('Keeper returned a fingerprint list that does not match the shares.');

  return shares.map((payload64, index) => ({ index, payload64, fingerprint: fingerprints[index] }));
}

export function formatFingerprint(value: string): string {
  const groups = value.toUpperCase().match(/.{1,4}/g) ?? [];

  if (groups.length !== 10) return groups.join(' ');

  return `${groups.slice(0, 5).join(' ')}  ${groups.slice(5).join(' ')}`;
}

export function isEncryptedShare(share: string): boolean {
  if (share.includes(':')) return false;

  const tag = packetTag(share);

  return tag === PGP_PACKET_TAGS.publicKeyEncryptedSession || tag === PGP_PACKET_TAGS.symmetricKeyEncryptedSession;
}

export function fromBase64(value: string): Uint8Array<ArrayBuffer> {
  return Uint8Array.from(atob(value), (char) => char.charCodeAt(0));
}

function armoredKey(value: string): PgpKeyCheck {
  const blocks = value.match(new RegExp(PGP_ARMOR.source, 'gm')) ?? [];
  const kind = PGP_ARMOR.exec(value)?.[1] ?? '';

  if (kind.includes('PRIVATE')) return secretKey();
  if (kind === 'MESSAGE') return invalid('This is an encrypted message, not a public key.');
  if (kind !== PGP_PUBLIC_BLOCK) return invalid('Paste a block that starts with -----BEGIN PGP PUBLIC KEY BLOCK-----.');
  if (blocks.length > 1) return invalid('This text has more than one key. Use one key per share.');
  if (!PGP_ARMOR_END.test(value)) return invalid('The key is cut off. Copy it through -----END PGP PUBLIC KEY BLOCK-----.');

  return publicKey(armorBody(value), 'armored');
}

function binaryKey(value: string): PgpKeyCheck {
  const packets = value.replace(WHITESPACE, '');

  const encoded = BASE64.test(packets) && packets.length % 4 === 0;

  if (!encoded || packets.length < PGP_LIMITS.minKeyBase64Chars)
    return invalid(`Paste an armored key or the output of ${PGP_BINARY_EXPORT_COMMAND}.`);

  return publicKey(packets, 'binary');
}

function publicKey(packets: string, format: 'armored' | 'binary'): PgpKeyCheck {
  const tag = packetTag(packets);

  if (tag === PGP_PACKET_TAGS.secretKey || tag === PGP_PACKET_TAGS.secretSubkey) return secretKey();
  if (tag !== PGP_PACKET_TAGS.publicKey) return invalid('This is not an OpenPGP public key.');

  return { state: 'valid', format, packets };
}

function armorBody(value: string): string {
  const lines = value.split(/\r?\n/).map((line) => line.trim());
  const start = lines.findIndex((line) => PGP_ARMOR.test(line));
  const end = lines.findIndex((line, index) => index > start && PGP_ARMOR_END.test(line));

  return lines
    .slice(start + 1, end)
    .filter((line) => line && !PGP_ARMOR_HEADER.test(line) && !PGP_ARMOR_CHECKSUM.test(line))
    .join('');
}

function packetTag(base64: string): number | undefined {
  let first: number;

  try {
    first = atob(base64.replace(WHITESPACE, '').slice(0, 4)).charCodeAt(0);
  } catch {
    return undefined;
  }

  if ((first & 0x80) === 0) return undefined;

  return (first & 0x40) !== 0 ? first & 0x3f : (first >> 2) & 0x0f;
}

function toBase64(bytes: Uint8Array): string {
  let binary = '';

  for (const byte of bytes) binary += String.fromCharCode(byte);

  return btoa(binary);
}

function secretKey(): PgpKeyCheck {
  return invalid('This is a private key. Export the public key instead, and never share the private one.');
}

function invalid(message: string): PgpKeyCheck {
  return { state: 'invalid', message };
}
