import { EDICT_TEMPLATES } from '../../../../src/constant/edict-templates.ts';
import type { Identity, JsonObject } from '../../../../src/model/hub.ts';

export const EXAMPLE_JOURNAL_TYPES: Record<string, string> = {
  '/v1/keys': 'dkg',
  '/v1/keys/import': 'import',
  '/v1/keys/refresh': 'dkg',
  '/v1/keys/rotate': 'dkg',
  '/v1/keys/destroy': 'destroy',
  '/v1/keys/quorum/promote': 'promote-quorum',
  '/v1/signatures': 'sign',
  '/v1/signatures/compose': 'compose',
  '/v1/system/initialize': 'initialize',
  '/v1/system/unseal': 'unseal',
  '/v1/system/auto-unseal': 'unseal',
  '/v1/system/seal': 'seal',
  '/v1/system/rotate': 'rotate-integrity',
  '/v1/system/fix': 'fix-consistency',
  '/v1/system/recovery': 'recover',
  '/v1/approvers': 'register-approver',
  '/v1/approvers/invitations': 'invite-approver',
  '/v1/approvers/webauthn/registration/options': 'invite-approver',
  '/v1/approvers/webauthn/registration/finish': 'enroll-approver'
};

export const EXAMPLE_KEYS: Identity[] = [
  { keyId: 'treasury-production', algorithm: 'ED25519', generation: 4, authorities: ['typed-purchase'] },
  { keyId: 'payments-europe', algorithm: 'SECP256K1', generation: 2, authorities: ['evm-transfer'] },
  { keyId: 'identity-signing', algorithm: 'ED25519', generation: 2, authorities: ['typed-approvals'] },
  { keyId: 'settlement-bitcoin', algorithm: 'SECP256K1', generation: 6, authorities: ['bitcoin-transfer'] },
  { keyId: 'documents-legal', algorithm: 'P256', generation: 3, authorities: ['x509-server'] },
  { keyId: 'service-credentials', algorithm: 'ED25519', generation: 2, authorities: ['typed-approvals'] },
  { keyId: 'backup-archive', algorithm: 'P256', generation: 1, authorities: ['typed-purchase'] },
  { keyId: 'payments-tron', algorithm: 'SECP256K1', generation: 1, authorities: ['tron-transfer'] },
  { keyId: 'payments-solana', algorithm: 'ED25519', generation: 1, authorities: ['solana-transfer'] },
  { keyId: 'payments-stellar', algorithm: 'ED25519', generation: 1, authorities: ['xlm-payment'] },
  { keyId: 'soroban-contracts', algorithm: 'ED25519', generation: 1, authorities: ['soroban-call'] },
  { keyId: 'payments-xrp', algorithm: 'SECP256K1', generation: 1, authorities: ['xrp-payment'] },
  { keyId: 'mandates-ap2', algorithm: 'P256', generation: 1, authorities: ['ap2-payment'] },
  { keyId: 'mandates-mcintent', algorithm: 'P256', generation: 1, authorities: ['mcintent-payment'] }
];

export const EXAMPLE_PUBLISHED_REFERENCES: Record<string, string> = Object.fromEntries(
  EDICT_TEMPLATES.map((template, index) => [
    template.id,
    'oci://registry.example/tkeeper/authorities@sha256:' + (index + 1).toString(16).repeat(64)
  ])
);

export const EXAMPLE_APPROVAL_KEYS: JsonObject[] = [
  { algorithm: 'ED25519', publicKey64: '11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=' },
  { algorithm: 'ED25519', publicKey64: 'AQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQEBAQE=' },
  { algorithm: 'ED25519', publicKey64: 'AgICAgICAgICAgICAgICAgICAgICAgICAgICAgICAgI=' }
];

export const EXAMPLE_KEY_POLICY: JsonObject = {
  fourEye: { m: 2, n: 3, keys: EXAMPLE_APPROVAL_KEYS, mode: 'STRICT' },
  allowHistoricalProcess: true
};

export const EXAMPLE_PEERS: JsonObject[] = [
  {
    id: 'node-1',
    name: 'Keeper 1',
    keeperId: 1,
    state: 'UNSEALED',
    managed: true,
    threshold: 1,
    totalPeers: 1,
    sealedBy: 'shamir'
  },
  {
    id: 'node-2',
    name: 'Keeper 2',
    keeperId: 2,
    state: 'SEALED',
    managed: true,
    threshold: 2,
    totalPeers: 3,
    sealedBy: 'shamir'
  },
  { id: 'node-3', name: 'Keeper 3', state: 'UNINITIALIZED', managed: true, threshold: 0, totalPeers: 0 }
];

export function exampleSchema(id: string): JsonObject {
  return {
    type: 'object',
    additionalProperties: false,
    required: ['type', 'authorityId', 'artifact'],
    properties: {
      type: { const: 'custom' },
      authorityId: { const: id },
      artifact: {
        type: 'object',
        additionalProperties: false,
        required: ['scheme', 'typed'],
        properties: {
          scheme: { type: 'string', enum: ['ED25519', 'ECDSA'] },
          typed: {
            type: 'object',
            additionalProperties: false,
            required: ['recipient', 'amount', 'reference'],
            properties: {
              recipient: { type: 'string' },
              amount: { type: 'string', description: 'Use the exact decimal amount.' },
              reference: { type: 'string' }
            }
          }
        }
      }
    }
  };
}

export const EXAMPLE_PUBLIC_KEY_ROUTE = /^\/v1\/keys\/[^/]+\/public$/;
export const EXAMPLE_KEY_CREATION_PATHS = new Set(['/v1/keys', '/v1/keys/import']);
export const EDICT_BOOLEAN_REQUEST = /^(not\s+)?request\.([A-Za-z_][A-Za-z_0-9]*)$/;
