export const EXPLAIN_IDENTIFIER = /^[A-Za-z_]\w*$/;
export const EXPLAIN_PATH = /^[A-Za-z_]\w*(?:\.[A-Za-z_]\w*|\[(?:"(?:[^"\\]|\\["\\])*"|'(?:[^'\\]|\\['\\])*')\])*$/;
export const EXPLAIN_UINT = /^(?:0|[1-9]\d*)u$/;
export const EXPLAIN_BYTES = /^b"((?:\\x[a-fA-F0-9]{2})*)"$/;
export const EXPLAIN_NUMERIC_HELPER = /^(decimal|bigint|semver)\.(eq|ne|lt|lte|gt|gte)$/;
export const EXPLAIN_ARITHMETIC: Record<string, string> = {
  add: 'sum of',
  sub: 'difference between',
  mul: 'product of',
  div: 'division of',
  mod: 'remainder of'
};
export const EXPLAIN_NETWORK: Record<string, string> = {
  isValid: 'a valid IP address',
  isV4: 'an IPv4 address',
  isV6: 'an IPv6 address',
  isPrivate: 'a private IP address',
  isPublic: 'a public IP address',
  isLoopback: 'a loopback address',
  isLinkLocal: 'a link-local address'
};
export const EXPLAIN_CONVERSIONS: Record<string, string> = {
  int: 'signed whole number',
  uint: 'unsigned whole number',
  double: 'floating point number',
  string: 'text',
  bytes: 'UTF-8 bytes',
  bool: 'yes-or-no value',
  timestamp: 'timestamp',
  duration: 'duration',
  dyn: 'dynamic value',
  type: 'CEL value type'
};
export const EXPLAIN_EMPTY_ALL =
  'An empty list satisfies this check. Add a nonempty check if at least one entry is required.';
export const EXPLAIN_MONEY_UNITS =
  'Payment limits are in major currency units, such as dollars. The signed payment stores integer minor units.';
export const EXPLAIN_TIME_CLOCK =
  'The current time comes from the evaluating peer. Use a shared trusted timestamp when peers must reach the same decision.';
export const EXPLAIN_UNITS: Record<string, Record<string, string>> = {
  'evm.transaction': {
    value: 'wei',
    gasPrice: 'wei per gas',
    maxFeePerGas: 'wei per gas',
    maxPriorityFeePerGas: 'wei per gas'
  },
  'bitcoin.transaction': { fee: 'satoshis', totalInput: 'satoshis', totalOutput: 'satoshis' },
  'tron.transaction': { feeLimit: 'Sun', timestamp: 'epoch milliseconds', expiration: 'epoch milliseconds' },
  'solana.transaction': { computeUnitPrice: 'micro-lamports per compute unit' },
  'xrp.transaction': { amount: 'drops', fee: 'drops' }
};
export const EXPLAIN_EFFECT_UNITS: Record<string, Record<string, string>> = {
  'evm.transaction': {
    'native.transfer': 'wei',
    'erc20.transfer': 'token base units',
    'erc20.approval': 'token base units',
    'erc20.transferFrom': 'token base units'
  },
  'bitcoin.transaction': { 'utxo.spend': 'satoshis', 'utxo.output': 'satoshis', 'utxo.fee': 'satoshis' },
  'tron.transaction': {
    'native.transfer': 'Sun',
    'trc20.transfer': 'token base units',
    'trc20.approval': 'token base units',
    'trc20.transferFrom': 'token base units'
  },
  'solana.transaction': { 'native.transfer': 'lamports', 'spl.transfer': 'token base units' },
  'xrp.transaction': { 'native.transfer': 'drops' }
};

export const EXPLAIN_CEL_TYPES = new Set([
  'int',
  'uint',
  'double',
  'bool',
  'string',
  'bytes',
  'list',
  'map',
  'null_type',
  'type',
  'dyn',
  'timestamp',
  'duration'
]);

export const EXPLAIN_QUOTED_PATH = /\[("(?:[^"\\]|\\["\\])*"|'(?:[^'\\]|\\['\\])*')\]/g;
export const EXPLAIN_EXTENSION_STATE = /^extensions\.([A-Za-z_]\w*)\.(present|critical|valueHex)$/;
export const EXPLAIN_TRANSACTION_PREFIX = /^transaction\./;
export const EXPLAIN_EXPONENT = /e/i;
export const EXPLAIN_ABBREVIATION_PREFIX = /^[A-Z]{2}/;
export const EXPLAIN_INDEFINITE_ARTICLE = /^(?:[aeiou]|SPL |XRP )/i;
