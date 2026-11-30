import type { SHARE_DELIVERY } from '../constant/pgp.ts';

export type PgpKeyFormat = 'armored' | 'binary';

export type PgpKeyCheck =
  | { state: 'empty' }
  | { state: 'valid'; format: PgpKeyFormat; packets: string }
  | { state: 'invalid'; message: string };

export type ShareDelivery = (typeof SHARE_DELIVERY)[keyof typeof SHARE_DELIVERY];

export interface EncryptedShare {
  index: number;
  payload64: string;
  fingerprint: string;
}
