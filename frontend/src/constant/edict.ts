import type { EdictSymbol, EdictType } from '../model/edict.ts';

export const EDICT_LIMITS = { source: 65_536, tokens: 8_192, depth: 128, diagnostics: 40 } as const;
export const EDICT_IDENTIFIER = /^[A-Za-z_][A-Za-z_0-9]*$/;
export const EDICT_APPROVER_REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}@sha256:[0-9a-f]{64}$/;
export const EDICT_PRIMITIVES = ['Text', 'Integer', 'Number', 'Boolean', 'Bytes', 'Time', 'Duration'] as const;
export const EDICT_INTENTS = [
  {
    id: 'custom',
    example: 'approve-request',
    label: 'Custom request',
    detail: 'A JSON request with fields declared by this policy.'
  },
  {
    id: 'jwt.claims',
    example: 'issue-token',
    label: 'JSON Web Token',
    detail: 'Short-lived access tokens with claims declared by this policy.'
  },
  {
    id: 'evm.transaction',
    example: 'send-transaction',
    label: 'EVM transaction',
    detail: 'Native value, fees and declared contract calls.'
  },
  {
    id: 'evm.7702',
    example: 'delegate-account',
    label: 'EIP-7702 delegation',
    detail: 'Authorize a contract to act for an EVM account, or revoke delegation.'
  },
  {
    id: 'evm.2612',
    example: 'approve-token-spending',
    label: 'ERC-2612 permit',
    detail: 'Authorize a spender to use tokens, with an amount and deadline.'
  },
  {
    id: 'evm.3009',
    example: 'authorize-token-transfer',
    label: 'ERC-3009 authorization',
    detail: 'Authorize a token transfer, receive tokens, or cancel an authorization.'
  },
  {
    id: 'bitcoin.transaction',
    example: 'send-transaction',
    label: 'Bitcoin transaction',
    detail: 'Outputs, fee and the scope of the signature.'
  },
  {
    id: 'tron.transaction',
    example: 'send-transaction',
    label: 'TRON transaction',
    detail: 'Native transfers, declared contract calls and fees.'
  },
  {
    id: 'solana.transaction',
    example: 'send-transaction',
    label: 'Solana transaction',
    detail: 'Instructions, accounts and declared programs.'
  },
  {
    id: 'xrp.transaction',
    example: 'send-transaction',
    label: 'XRP transaction',
    detail: 'Payments, recipients and transaction flags.'
  },
  {
    id: 'xlm.transaction',
    example: 'send-transaction',
    label: 'XLM transaction',
    detail: 'Stellar operations and declared Soroban calls.'
  },
  {
    id: 'x509.tbs-certificate',
    example: 'issue-certificate',
    label: 'X.509 certificate',
    detail: 'Names, validity and certificate extensions.'
  },
  {
    id: 'ssh.certificate',
    example: 'issue-certificate',
    label: 'OpenSSH certificate',
    detail: 'Accounts, validity, forced command and source addresses.'
  },
  {
    id: 'ap2.mandate',
    example: 'approve-payment',
    label: 'AP2 payment',
    detail: 'Merchants, payment methods and purchase limits.'
  },
  {
    id: 'mcintent.mandate',
    example: 'approve-payment',
    label: 'Mastercard Verifiable Intent',
    detail: 'Merchants, payment methods and purchase limits.'
  }
];
export const EDICT_DECLARED_INPUTS: Readonly<Record<string, { name: string; fields: string }>> = {
  custom: { name: 'request', fields: '' },
  'jwt.claims': {
    name: 'claims',
    fields: ['iss: Text', 'sub: Text', 'aud: Text', 'iat: Integer', 'exp: Integer', 'jti: Text']
      .map((field) => `        ${field}\n`)
      .join('')
  }
};
export const EDICT_KEYWORDS = new Set([
  'language',
  'authority',
  'policy',
  'input',
  'struct',
  'config',
  'approver',
  'pdp',
  'contract',
  'program',
  'fn',
  'let',
  'var',
  'if',
  'else',
  'for',
  'return',
  'allow',
  'deny',
  'require',
  'default',
  'when',
  'and',
  'or',
  'not',
  'in',
  'of',
  'true',
  'false',
  'null'
]);
export const EDICT_METHODS = {
  List: [
    ['count', 'count()', 'Integer', 'Count items, or count items matching a condition.'],
    ['all', 'all(item -> true)', 'Boolean', 'Every item must match. An empty list passes.'],
    ['any', 'any(item -> true)', 'Boolean', 'At least one item must match. An empty list fails.'],
    ['filter', 'filter(item -> true)', 'List', 'Keep matching items in their original order.'],
    ['map', 'map(item -> item)', 'List', 'Calculate one value for each item.'],
    ['sum', 'sum()', 'Number', 'Add numeric values, or use a numeric selector. An empty list totals zero.']
  ],
  Map: [
    ['count', 'count()', 'Integer', 'Count entries.'],
    ['keys', 'keys()', 'List<Text>', 'Text keys in case-sensitive UTF-16 order.'],
    ['values', 'values()', 'List', 'Values in sorted-key order.'],
    ['entries', 'entries()', 'List', 'Records with key and value, in sorted-key order.']
  ]
} as const;
export const EDICT_FUNCTIONS = [
  {
    name: 'integer',
    insert: 'integer(value)',
    parameters: ['Number'],
    result: 'Integer',
    detail: 'Convert an exact whole numeric value to Integer. Fractions fail.'
  },
  {
    name: 'divide',
    insert: 'divide(amount, count, 2, "HALF_UP")',
    parameters: ['Number', 'Number', 'Integer', 'Text'],
    result: 'Number',
    detail: 'Divide with an explicit decimal scale and rounding mode.'
  }
];
export const EDICT_CONFIG_FIELDS: Record<
  string,
  Array<{ name: string; label: string; type: string; initial: string; help: string }>
> = {
  'jwt.claims': [
    {
      name: 'issuer',
      label: 'Issuer',
      type: 'Text',
      initial: '"https://hub.example.com/v1/openid/KEY_ID"',
      help: 'Must equal the iss claim. Use the public Hub address and the key ID, so that verifiers can find the key.'
    },
    {
      name: 'maxTtlSeconds',
      label: 'Maximum lifetime (seconds)',
      type: 'Integer',
      initial: '900',
      help: 'The longest token lifetime, from 1 to 3600 seconds.'
    }
  ],
  'evm.transaction': [
    { name: 'chainId', label: 'Chain ID', type: 'Integer', initial: '1', help: 'Required for declared contract calls.' }
  ],
  'evm.7702': [
    {
      name: 'chainId',
      label: 'Chain ID',
      type: 'Integer',
      initial: '1',
      help: 'Pins the signed chain. Zero authorizes use across chains.'
    }
  ],
  'evm.2612': [
    { name: 'chainId', label: 'Chain ID', type: 'Integer', initial: '1', help: 'Must match the signed token domain.' }
  ],
  'evm.3009': [
    { name: 'chainId', label: 'Chain ID', type: 'Integer', initial: '1', help: 'Must match the signed token domain.' }
  ],
  'bitcoin.transaction': [
    {
      name: 'network',
      label: 'Network',
      type: 'Text',
      initial: '"MAINNET"',
      help: 'Bitcoin address network: MAINNET, TESTNET or REGTEST.'
    }
  ],
  'xlm.transaction': [
    {
      name: 'networkPassphrase',
      label: 'Network passphrase',
      type: 'Text',
      initial: '"Public Global Stellar Network ; September 2015"',
      help: 'Must match the transaction network.'
    }
  ]
};
export const EDICT_NATIVE_UNITS: Record<string, string> = {
  'jwt.claims': 'Token times are Unix seconds. The issuer and maximum lifetime are checked before the rules.',
  'ssh.certificate':
    'Compare a forced command in full. A null forced command permits any command; null source addresses permit any address.',
  'evm.transaction':
    'Transaction value and gas fees use wei. Contract amounts use the declared integer units, such as token base units.',
  'evm.7702':
    'Address is the delegate contract. The zero address revokes delegation; a zero chain ID permits use across chains.',
  'evm.2612': 'Value uses token base units. Deadline is Unix time in seconds. Constrain the token domain and spender.',
  'evm.3009':
    'Value uses token base units; validity bounds are Unix time in seconds. Transfer is null for cancellation. Guard it before reading its fields.',
  'bitcoin.transaction': 'Amounts and fees use satoshis. Check which outputs the signature covers.',
  'tron.transaction':
    'TRX amounts and fees use sun. Contract amounts use raw token units. Constrain attached TRX and TRC-10 assets for contract calls.',
  'solana.transaction': 'Native SOL amounts use lamports. Declared arguments retain their wire units.',
  'xrp.transaction': 'Native XRP amounts use drops.',
  'xlm.transaction': 'Native XLM amounts use stroops. Soroban arguments retain their declared wire units.',
  'ap2.mandate': 'Payment amounts use the currency’s minor units. Every payment action must be allowed.',
  'mcintent.mandate': 'Payment amounts use the currency’s minor units. Every payment action must be allowed.'
};
export const EDICT_UNKNOWN_TYPE: EdictType = { kind: 'Unknown' };
export const EDICT_CALLER: EdictSymbol = {
  name: 'caller',
  type: { kind: 'Record', fields: { subject: { kind: 'Text' }, issuer: { kind: 'Optional', element: { kind: 'Text' } } } },
  detail: 'Who requested the operation, taken from the verified credential.'
};

export const EDICT_APPROVAL_GROUP = /^(\d+)\s+of\s+\[([\s\S]*)\]$/;
export const EDICT_STANDALONE_CR = /\r(?!\n)/g;
export const EDICT_WHITESPACE_RUN = /\s+/g;
export const EDICT_MIXED_CASE_ADDRESS = /0x[0-9a-fA-F]*[A-F][0-9a-fA-F]*/;
export const EDICT_REQUEST_PREFIX = /^request\./;
export const EDICT_LABEL_SEPARATORS = /[._-]/g;
export const EDICT_NUMERIC_PREFIX = /^\d/;
export const EDICT_WHITESPACE = /\s/g;
export const EDICT_WIRE_INTEGER = /^(u?int\d*|[ui]\d+)$/;
export const EDICT_WIRE_INTEGER_PREFIX = /^u?int|^[ui]/;
export const EDICT_FIXED_BYTES = /^bytes\d+$/;
