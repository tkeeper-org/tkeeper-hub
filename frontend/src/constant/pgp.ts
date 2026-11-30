export const PGP_LIMITS = {
  maxKeys: 255,
  maxKeyChars: 64 * 1024,
  maxTotalChars: 1024 * 1024,
  minKeyBase64Chars: 44
} as const;

export const PGP_PACKET_TAGS = {
  publicKeyEncryptedSession: 1,
  symmetricKeyEncryptedSession: 3,
  secretKey: 5,
  publicKey: 6,
  secretSubkey: 7
} as const;

export const PGP_ARMOR = /^-----BEGIN PGP ([A-Z ]+)-----$/m;
export const PGP_ARMOR_END = /^-----END PGP ([A-Z ]+)-----$/m;
export const PGP_ARMOR_HEADER = /^[A-Za-z][A-Za-z-]*: /;
export const PGP_ARMOR_CHECKSUM = /^=[A-Za-z0-9+/]{4}$/;
export const PGP_PUBLIC_BLOCK = 'PUBLIC KEY BLOCK';
export const BASE64 = /^[A-Za-z0-9+/]+={0,2}$/;
export const WHITESPACE = /\s+/g;

export const PGP_KEY_FILE_TYPES = '.asc,.gpg,.pgp,.pub,.key,.txt';
export const PGP_EXPORT_COMMAND = 'gpg --armor --export <key-id>';
export const PGP_BINARY_EXPORT_COMMAND = 'gpg --export <key-id> | base64';
export const PGP_DECRYPT_COMMAND = 'gpg --decrypt';

export const SHARE_DELIVERY = {
  plain: 'plain',
  pgp: 'pgp'
} as const;

export const SHARE_DELIVERY_OPTIONS = [
  {
    value: SHARE_DELIVERY.plain,
    icon: 'eye',
    title: 'Show once',
    detail: 'Keeper returns the plain shares on the next screen. You save and hand them out.'
  },
  {
    value: SHARE_DELIVERY.pgp,
    icon: 'lock',
    title: 'Encrypt to PGP keys',
    detail: 'Each share is encrypted to one custodian’s public key. No plain share is shown.'
  }
] as const;
