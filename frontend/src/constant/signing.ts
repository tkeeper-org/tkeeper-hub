export const SIGNING_SCHEMES = ['ECDSA', 'EdDSA', 'SCHNORR', 'BIP340', 'TAPROOT', 'MLDSA'];

export const SIGNING_VALUE_LABELS: Record<string, string> = {
  NONE: 'No hashing',
  SHA256: 'SHA-256',
  SHA512: 'SHA-512',
  KECCAK256: 'Keccak-256',
  PAIRED: 'Checkout and payment pairs',
  PAYMENTS: 'Payments',
  CHECKOUTS: 'Checkouts',
  true: 'Yes',
  false: 'No'
};

export const SIGNING_PAYLOAD_NOTES: Record<string, Record<string, string>> = {
  arbitrary: { data64: 'Data encoded as Base64.' },
  'evm.transaction': { message64: 'Unsigned EVM transaction encoded as Base64.' },
  'bitcoin.transaction': {
    transaction64: 'Unsigned Bitcoin transaction encoded as Base64.',
    previousTransactions64: 'Full previous transactions encoded as Base64.',
    input: '0 selects the first transaction input.',
    merkleRoot64: 'Taproot Merkle root encoded as Base64.',
    redeemScript64: 'Redeem script encoded as Base64.',
    witnessScript64: 'Witness script encoded as Base64.'
  },
  'tron.transaction': { transaction: 'Unsigned TRON transaction as JSON.' },
  'solana.transaction': { transaction: 'Unsigned Solana transaction encoded as Base64.' },
  'xrp.transaction': { transaction: 'Unsigned XRP transaction encoded as hexadecimal.' },
  'xlm.transaction': {
    transaction: 'Unsigned Stellar transaction envelope encoded as Base64 XDR.',
    networkPassphrase: 'Must match the network configured in the authority.'
  },
  'jwt.claims': { claims: 'The exact claims to sign. Times are Unix seconds.' },
  'ssh.certificate': {
    publicKey64: 'Base64 part of the OpenSSH public key line to certify.',
    nonce64: '16 to 64 random bytes encoded as Base64.',
    authorityKeyFingerprint: 'Fingerprint of the signing CA key, as ssh-keygen -l prints it.'
  },
  'x509.tbs-certificate': { der64: 'DER TBSCertificate encoded as Base64.' },
  'ap2.mandate': {
    signingInput: 'Unsigned JWS header and payload, joined by a period.',
    disclosures: 'Add each signed disclosure separately.'
  },
  'mcintent.mandate': {
    signingInput: 'Unsigned JWS header and payload, joined by a period.',
    disclosures: 'Add each signed disclosure separately.'
  }
};
export const SIGNING_TASKS = [
  { id: 'sign', label: 'Sign', permission: 'sign' },
  { id: 'compose', label: 'Compose', permission: 'compose' },
  { id: 'verify', label: 'Verify', permission: 'verifySignature' }
];
