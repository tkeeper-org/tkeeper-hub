export const SIMULATION_DECISIONS = {
  ALLOW: 'Allowed',
  DENY: 'Blocked',
  REQUIRES_APPROVAL: 'Requires approval'
} as const;

export const SCENARIO_PRIMARY_FIELDS: Record<string, readonly string[]> = {
  'evm.transaction': ['to', 'value', 'effects', 'call'],
  'evm.7702': ['address', 'chainId', 'nonce'],
  'evm.2612': ['owner', 'spender', 'value', 'deadline', 'domain', 'nonce'],
  'evm.3009': ['authorizer', 'operation', 'transfer', 'domain', 'nonce'],
  'bitcoin.transaction': ['outputs', 'inputs', 'fee'],
  'tron.transaction': ['contracts', 'effects', 'feeLimit'],
  'solana.transaction': ['instructions', 'effects', 'feePayer'],
  'xrp.transaction': ['account', 'destination', 'amount', 'destinationTag'],
  'xlm.transaction': ['source', 'operations', 'effects', 'fee'],
  'x509.tbs-certificate': ['subject', 'issuer', 'validity', 'extensions', 'version'],
  'jwt.claims': ['claims'],
  'ssh.certificate': ['certificate'],
  'ap2.mandate': ['payment', 'checkout'],
  'mcintent.mandate': ['payment', 'checkout']
};

export const SIMULATION_RULE_LOCATION = /^@(\d+):\d+$/;
export const SCENARIO_HEX = /^(?:[\da-f]{2})*$/i;

export const SCENARIO_NUMBER_DEFAULTS: Record<string, string> = {
  gasLimit: '65000',
  feeLimit: '30000000',
  fee: '100',
  version: '3',
  requiredSignatures: '1',
  sequence: '1'
};
