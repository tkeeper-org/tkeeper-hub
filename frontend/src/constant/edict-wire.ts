const ABI_WIRE_TYPES = [
  'address',
  'bool',
  'string',
  'bytes',
  ...Array.from({ length: 32 }, (_, index) => `bytes${index + 1}`),
  ...Array.from({ length: 32 }, (_, index) => `uint${(index + 1) * 8}`),
  ...Array.from({ length: 32 }, (_, index) => `int${(index + 1) * 8}`)
];

export const EDICT_ABI_MODULES = new Set(['evm', 'tron']);
export const EDICT_NATIVE_MODULES: Record<string, string> = {
  'evm.transaction': 'evm',
  'tron.transaction': 'tron',
  'solana.transaction': 'solana',
  'xlm.transaction': 'soroban'
};

export const EDICT_WIRE_TYPES: Record<string, string[]> = {
  evm: ABI_WIRE_TYPES,
  tron: ABI_WIRE_TYPES,
  solana: ['pubkey', 'string', 'bytes', 'bool', 'u8', 'u16', 'u32', 'u64', 'u128', 'i8', 'i16', 'i32', 'i64', 'i128'],
  soroban: ['symbol', 'address', 'string', 'bytes', 'bool', 'u32', 'u64', 'u128', 'u256', 'i32', 'i64', 'i128', 'i256']
};

export const EDICT_EVM_ADDRESS = /^0x[0-9a-fA-F]{40}$/;
export const EDICT_TRON_ADDRESS = /^(?:T[1-9A-HJ-NP-Za-km-z]{33}|(?:0[xX])?41[0-9a-fA-F]{40})$/;
export const EDICT_TRON_ADDRESS_ERROR = 'Use a TRON Base58Check address or 21-byte hex address beginning with 41.';
export const EDICT_DISCRIMINATOR = /^(?:[0-9a-f]{2})+$/;

export const EDICT_POSITIVE_SIZE = /^[1-9][0-9]*$/;
