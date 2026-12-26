import { PREVIEW_FORMATS } from './transaction-preview.ts';
import { TYPE_LABELS } from './ui.ts';

export const INTENT_KIND_PREFIX = 'intent:';
export const ISSUED_TOKEN_KIND = INTENT_KIND_PREFIX + 'jwt.claims';

export const INTENT_OPERATION_LABELS: Readonly<Record<string, string>> = {
  ...PREVIEW_FORMATS,
  'bitcoin.transaction': 'Bitcoin Transaction',
  'evm.transaction': 'EVM Transaction',
  'xlm.transaction': 'Stellar Transaction',
  'tron.transaction': 'TRON Transaction',
  'solana.transaction': 'Solana Transaction',
  'xrp.transaction': 'XRP Transaction',
  'x509.tbs-certificate': 'Certificate Signing',
  'ssh.certificate': 'SSH Certificate',
  'jwt.claims': 'Access Token',
  'ap2.mandate': 'AP2 payment',
  'mcintent.mandate': 'Mastercard Verifiable Intent',
  'evm.7702': 'EVM code delegation',
  'evm.2612': 'ERC-2612 permit',
  'evm.3009': 'ERC-3009 authorization',
  custom: 'Call',
  arbitrary: 'Raw data signing'
};

export const KEY_OPERATION_LABELS: Readonly<Record<string, string>> = {
  'key.create': 'Generate Key',
  'key.refresh': 'Renew Key Shares',
  'key.rotate': 'Rotate Key'
};

export const CONTRACT_OPERATION_LABELS: Readonly<Record<string, string>> = {
  'evm.transaction': 'EVM Contract Call',
  'xlm.transaction': 'Stellar Contract Call',
  'tron.transaction': 'TRON Contract Call',
  'solana.transaction': 'Solana Program Call'
};

export const EVM_CODE_INTENTS = new Set(['evm.transaction', 'evm.2612', 'evm.3009', 'evm.7702']);
export const EVM_OPERATION_FILTER = 'evm';

const OPERATION_TYPE_LABELS: Readonly<Record<string, string>> = {
  ...Object.fromEntries(Object.entries(INTENT_OPERATION_LABELS).map(([intent, label]) => [INTENT_KIND_PREFIX + intent, label])),
  ...KEY_OPERATION_LABELS,
  ...TYPE_LABELS,
  [EVM_OPERATION_FILTER]: 'EVM',
  'intent:bitcoin.transaction': 'Bitcoin',
  'intent:xrp.transaction': 'XRP',
  'intent:xlm.transaction': 'Stellar',
  'intent:tron.transaction': 'TRON',
  'intent:solana.transaction': 'Solana'
};

const OPERATION_TYPE_SECTIONS = [
  {
    label: 'Blockchain',
    kinds: [
      EVM_OPERATION_FILTER,
      'intent:bitcoin.transaction',
      'intent:xrp.transaction',
      'intent:solana.transaction',
      'intent:xlm.transaction',
      'intent:tron.transaction'
    ]
  },
  { label: 'Agentic Payments', kinds: ['intent:ap2.mandate', 'intent:mcintent.mandate'] },
  { label: 'Certificates', kinds: ['intent:x509.tbs-certificate', 'intent:ssh.certificate'] },
  { label: 'Tokens', kinds: ['intent:jwt.claims'] },
  {
    label: 'Calls',
    kinds: ['intent:custom']
  },
  { label: 'Keys', kinds: ['key.create', 'key.refresh', 'key.rotate', 'import', 'recover', 'destroy', 'dkg'] },
  { label: 'Approvers', kinds: ['register-approver', 'update-approver', 'invite-approver', 'enroll-approver'] },
  { label: 'Keeper', kinds: ['initialize', 'seal', 'unseal', 'rotate-integrity', 'promote-quorum', 'fix-consistency'] },
  { label: 'Other', kinds: ['intent:arbitrary'] }
];

const OPERATION_TYPE_SEARCH_TERMS: Readonly<Record<string, string>> = {
  'intent:bitcoin.transaction': 'transaction BTC',
  'intent:xrp.transaction': 'transaction Ripple',
  [EVM_OPERATION_FILTER]: 'transaction Ethereum ETH contract call ERC-2612 ERC-3009 EIP-7702 permit authorization delegation',
  'intent:solana.transaction': 'transaction SOL program contract call',
  'intent:xlm.transaction': 'transaction XLM Soroban contract call',
  'intent:tron.transaction': 'transaction TRX contract call',
  'intent:ap2.mandate': 'Google',
  'intent:mcintent.mandate': 'MCVI',
  'intent:custom': 'MCP custom',
  'intent:jwt.claims': 'JWT OIDC',
  'intent:ssh.certificate': 'OpenSSH',
  'key.create': 'Create key',
  'key.refresh': 'Refresh reshare',
  destroy: 'Delete generation'
};

export const OPERATION_TYPE_OPTIONS = OPERATION_TYPE_SECTIONS.flatMap(({ label, kinds }) =>
  kinds.map((kind) => ({
    value: kind,
    label: OPERATION_TYPE_LABELS[kind],
    group: label,
    description: OPERATION_TYPE_SEARCH_TERMS[kind] ?? '',
    disabled: false
  }))
);

export const OPERATION_TYPE_FEATURES: Readonly<Record<string, readonly string[]>> = {
  'key.refresh': ['mandate'],
  'key.rotate': ['mandate'],
  destroy: ['mandate'],
  recover: ['recovery', 'recovery:ecc', 'recovery:pqc']
};

export const OPERATION_NETWORK_ICONS: Readonly<Record<string, string>> = {
  [EVM_OPERATION_FILTER]: 'evm',
  'evm.transaction': 'evm',
  'evm.7702': 'evm',
  'evm.2612': 'evm',
  'evm.3009': 'evm',
  'bitcoin.transaction': 'bitcoin',
  'xlm.transaction': 'stellar',
  'tron.transaction': 'tron',
  'solana.transaction': 'solana',
  'xrp.transaction': 'xrp',
  'ap2.mandate': 'google',
  'mcintent.mandate': 'mastercard'
};

export const OPERATION_ACTION_ICONS: Readonly<Record<string, [icon: string, tone: string]>> = {
  'x509.tbs-certificate': ['certificate', 'teal'],
  'ssh.certificate': ['certificate', 'teal'],
  'jwt.claims': ['key', 'teal'],
  custom: ['code', 'purple'],
  arbitrary: ['signature', 'blue'],
  sign: ['signature', 'blue'],
  dkg: ['key', 'blue'],
  'key.create': ['key', 'green'],
  'key.refresh': ['refresh', 'blue'],
  'key.rotate': ['refresh', 'purple'],
  destroy: ['warning', 'red'],
  import: ['upload', 'blue'],
  'register-approver': ['people', 'green'],
  'update-approver': ['people', 'blue'],
  'invite-approver': ['people', 'purple'],
  'enroll-approver': ['fingerprint', 'green'],
  seal: ['lock', 'red'],
  unseal: ['lock', 'green'],
  recover: ['archive', 'blue'],
  'rotate-integrity': ['shield', 'purple'],
  'promote-quorum': ['server', 'green'],
  initialize: ['server', 'blue'],
  'fix-consistency': ['refresh', 'amber']
};
