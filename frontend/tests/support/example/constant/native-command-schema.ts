import type { JsonObject } from '../../../../src/model/hub.ts';
import evmSigningSchemas from './evm-signing-schemas.json' with { type: 'json' };

const HASH = { type: 'string', enum: ['NONE', 'SHA256', 'SHA512', 'KECCAK256'] };
const BASE64 = { type: 'string', contentEncoding: 'base64' };
const NONEMPTY_BASE64 = { ...BASE64, minLength: 1 };
const PAYMENT = {
  type: 'object',
  additionalProperties: false,
  required: ['mode', 'signingInput', 'disclosures'],
  properties: {
    mode: { type: 'string', enum: ['PAIRED', 'PAYMENTS', 'CHECKOUTS'] },
    signingInput: { type: 'string', minLength: 1, description: 'Unsigned JWS protected header and payload.' },
    disclosures: { type: 'array', minItems: 1, items: { type: 'string', minLength: 1 } }
  }
};

export const NATIVE_ARTIFACT_SCHEMAS: Record<string, JsonObject> = {
  arbitrary: {
    type: 'object',
    additionalProperties: false,
    required: ['scheme', 'data64'],
    properties: {
      scheme: { type: 'string' },
      hash: HASH,
      data64: BASE64
    }
  },
  custom: {
    type: 'object',
    additionalProperties: false,
    required: ['scheme', 'typed'],
    properties: {
      scheme: { type: 'string' },
      hash: HASH,
      typed: { type: 'object' }
    }
  },
  'evm.transaction': {
    type: 'object',
    additionalProperties: false,
    required: ['message64'],
    properties: {
      message64: { ...NONEMPTY_BASE64, description: 'Base64 encoded unsigned EVM transaction' }
    }
  },
  ...(evmSigningSchemas as unknown as Record<string, JsonObject>),
  'bitcoin.transaction': {
    type: 'object',
    additionalProperties: false,
    required: ['transaction64', 'previousTransactions64', 'input'],
    properties: {
      transaction64: NONEMPTY_BASE64,
      previousTransactions64: { type: 'array', minItems: 1, items: NONEMPTY_BASE64 },
      input: { type: 'integer', minimum: 0, maximum: 2147483647 },
      merkleRoot64: NONEMPTY_BASE64,
      redeemScript64: NONEMPTY_BASE64,
      witnessScript64: NONEMPTY_BASE64
    }
  },
  'tron.transaction': {
    type: 'object',
    additionalProperties: false,
    required: ['transaction'],
    properties: {
      transaction: { type: 'string', minLength: 1, description: 'Unsigned TRON transaction JSON' }
    }
  },
  'solana.transaction': {
    type: 'object',
    additionalProperties: false,
    required: ['transaction'],
    properties: {
      transaction: { ...NONEMPTY_BASE64, description: 'Base64 encoded unsigned Solana transaction' }
    }
  },
  'xrp.transaction': {
    type: 'object',
    additionalProperties: false,
    required: ['transaction'],
    properties: {
      transaction: { type: 'string', minLength: 1, description: 'Unsigned XRP transaction hex' }
    }
  },
  'xlm.transaction': {
    type: 'object',
    additionalProperties: false,
    required: ['transaction', 'networkPassphrase'],
    properties: {
      transaction: { ...NONEMPTY_BASE64, description: 'Unsigned Stellar transaction envelope encoded as Base64 XDR' },
      networkPassphrase: { type: 'string', minLength: 1, description: 'The exact passphrase of the Stellar network' }
    }
  },
  'x509.tbs-certificate': {
    type: 'object',
    additionalProperties: false,
    required: ['der64'],
    properties: {
      der64: { ...NONEMPTY_BASE64, description: 'Base64 encoded DER TBSCertificate' }
    }
  },
  'ap2.mandate': PAYMENT,
  'mcintent.mandate': PAYMENT
};
