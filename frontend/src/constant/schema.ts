export const MAX_SCHEMA_DEPTH = 8;
export const MAX_SCHEMA_FIELDS = 128;
export const FIELD_LABELS: Record<string, string> = {
  data64: 'Data (Base64)',
  scheme: 'Signing scheme',
  hash: 'Hash method',
  to: 'Recipient',
  amount: 'Amount',
  network: 'Network',
  typed: 'Command fields',
  artifact: 'Command',
  payload: 'Payload',
  nonce: 'Nonce',
  gasLimit: 'Gas limit',
  chainId: 'Chain ID',
  message64: 'Unsigned transaction',
  transaction64: 'Unsigned transaction',
  previousTransactions64: 'Previous transactions',
  input: 'Input index',
  merkleRoot64: 'Taproot Merkle root',
  redeemScript64: 'Redeem script',
  witnessScript64: 'Witness script',
  der64: 'Certificate to sign',
  signingInput: 'Signing input',
  disclosures: 'Disclosures'
};
export const CAMEL_CASE_PATTERN = /([a-z0-9])([A-Z])/g;
export const FIELD_SEPARATOR_PATTERN = /[_-]/g;
