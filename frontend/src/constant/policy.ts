import { VERDICT_AUTHORITY_TYPES } from './verdict-catalog.ts';
import { EDICT_INTENTS } from './edict.ts';
import type { PolicyTemplate } from '../model/policy.ts';

export const POLICY_TEMPLATES: PolicyTemplate[] = [
  {
    id: 'typed-purchase',
    type: 'custom',
    source:
      'schemaVersion: verdict.authority/v1\nid: typed-purchase\ntype: custom\nversion: 1.0.0\nconfig:\n  fields:\n    recipient: { type: string }\n    currency: { type: string }\n    amount: { type: decimal }\n    urgent: { type: bool, required: false, default: false }\npolicy:\n  id: office-purchase\n  fallback: DENY\n  variables:\n    officeRecipient: office-shop\n    maxAmount: "100.00"\n  allow:\n    - id: approved-purchase\n      where:\n        - "recipient == officeRecipient"\n        - "currency == \'USD\'"\n        - "decimal.gt(amount, \'0\')"\n        - "decimal.lte(amount, maxAmount)"\n  deny:\n    - id: urgent-needs-another-process\n      where:\n        - "urgent"\n',
    documentation: 'https://github.com/exploit-org/verdict/blob/main/docs/authority/examples/typed-purchase.yaml'
  },
  {
    id: 'typed-approvals',
    type: 'custom',
    source:
      "schemaVersion: verdict.authority/v1\nid: typed-approvals\ntype: custom\nversion: 1.0.0\nconfig:\n  fields:\n    recipient: { type: string }\n    currency: { type: string }\n    amount: { type: decimal }\npolicy:\n  id: purchase-with-approval\n  fallback: DENY\n  variables:\n    officeRecipient: office-shop\n  approvers:\n    manager:\n      id: manager\n      algorithm: ED25519\n      # Demonstration public key. Replace with your manager's public key.\n      publicKey64: \"11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=\"\n  allow:\n    - id: small-purchase\n      where:\n        - \"recipient == officeRecipient && currency == 'USD'\"\n        - \"decimal.gt(amount, '0') && decimal.lte(amount, '30.00')\"\n    - id: reviewed-purchase\n      where:\n        - \"recipient == officeRecipient && currency == 'USD'\"\n        - \"decimal.gt(amount, '30.00') && decimal.lte(amount, '100.00')\"\n      approvals:\n        threshold: 1\n        approvers: [ manager ]\n",
    documentation: 'https://github.com/exploit-org/verdict/blob/main/docs/authority/examples/typed-approvals.yaml'
  },
  {
    id: 'evm-transfer',
    type: 'evm.transaction',
    source:
      'schemaVersion: verdict.authority/v1\nid: evm-transfer\ntype: evm.transaction\nversion: 1.0.0\nconfig:\n  chainId: 1\n  contracts:\n    - standard: erc20\n      address: "0x1111111111111111111111111111111111111111"\npolicy:\n  id: one-token-transfer\n  fallback: DENY\n  variables:\n    tokenAddress: "0x1111111111111111111111111111111111111111"\n    recipientAddress: "0x2222222222222222222222222222222222222222"\n    maxBaseUnits: "1000000"\n  allow:\n    - id: approved-transfer\n      where:\n        - "chainId == 1"\n        - "effect.onlyTypes(effects, [\'erc20.transfer\'])"\n        - "effect.one(effects, \'erc20.transfer\')"\n        - "effect.all(effects, \'erc20.transfer\', {\'token\': tokenAddress, \'to\': recipientAddress})"\n        - "bigint.gt(effect.amount(effects, \'erc20.transfer\'), \'0\')"\n        - "bigint.lte(effect.amount(effects, \'erc20.transfer\'), maxBaseUnits)"\n',
    documentation: 'https://github.com/exploit-org/verdict/blob/main/docs/authority/examples/evm-transfer.yaml'
  },
  {
    id: 'bitcoin-transfer',
    type: 'bitcoin.transaction',
    source:
      'schemaVersion: verdict.authority/v1\nid: bitcoin-transfer\ntype: bitcoin.transaction\nversion: 1.0.0\nconfig:\n  network: MAINNET\npolicy:\n  id: bitcoin-payment-with-change\n  fallback: DENY\n  variables:\n    # Example addresses. Replace both with addresses you control or intend to pay.\n    recipientAddress: "1BoatSLRHtKNngkdXEeobR76b53LETtpyT"\n    changeAddress: "1KFHE7w8BhaENAswwryaoccDb6qcT6DbYY"\n    recipientSatoshis: "100000"\n    maxFeeSatoshis: "1000"\n  allow:\n    - id: approved-payment\n      where:\n        - "network == \'MAINNET\'"\n        - "signing.single && sighash.all && !sighash.anyoneCanPay"\n        - "effect.onlyTypes(effects, [\'utxo.spend\', \'utxo.output\', \'utxo.fee\'])"\n        - "size(outputs) >= 1 && size(outputs) <= 2"\n        - "outputs.filter(o, o.address == recipientAddress).size() == 1"\n        - "outputs.all(o, (o.address == recipientAddress && bigint.eq(o.amount, recipientSatoshis)) || o.address == changeAddress)"\n        - "bigint.lte(fee, maxFeeSatoshis)"\n',
    documentation: 'https://github.com/exploit-org/verdict/blob/main/docs/authority/examples/bitcoin-transfer.yaml'
  },
  {
    id: 'x509-server',
    type: 'x509.tbs-certificate',
    source:
      'schemaVersion: verdict.authority/v1\nid: x509-server\ntype: x509.tbs-certificate\nversion: 1.0.0\nconfig: { }\npolicy:\n  id: server-name-and-validity\n  fallback: DENY\n  variables:\n    allowedDnsNames: [ api.example.com ]\n  allow:\n    - id: named-server\n      where:\n        - "version == 3"\n        - "!extensions.basicConstraints.cA"\n        - "extensions.extKeyUsage.serverAuth"\n        - "extensions.subjectAltName.present"\n        - "lists.nonEmpty(extensions.subjectAltName.dnsNames)"\n        - "lists.hasOnly(extensions.subjectAltName.dnsNames, allowedDnsNames)"\n        - "lists.isEmpty(extensions.subjectAltName.ipAddresses)"\n        - "time.before(validity.notBefore, validity.notAfter)"\n        - "time.durationSeconds(validity.notBefore, validity.notAfter) <= 7776000"\n',
    documentation: 'https://github.com/exploit-org/verdict/blob/main/docs/authority/examples/x509-server.yaml'
  },
  {
    id: 'ap2-payment',
    type: 'ap2.mandate',
    source:
      'schemaVersion: verdict.authority/v1\nid: ap2-payment\ntype: ap2.mandate\nversion: 2.0.0\n\nconfig:\n  merchants:\n    officeShop:\n      website: https://office.example\n  methods:\n    companyCard:\n      id: card-1\n      type: card\n\npolicy:\n  id: office-purchases\n  fallback: DENY\n  variables:\n    maxPerPurchase: "100.00"\n    maxPerRequest: "150.00"\n\n  allow:\n    - id: office-purchase\n      where:\n        - "action.kind == \'purchase\'"\n        - "checkout.merchantIs(merchants.officeShop)"\n        - "payment.payeeIs(merchants.officeShop)"\n        - "payment.methodIs(methods.companyCard)"\n        - "payment.amountAtMost(maxPerPurchase, \'USD\')"\n\n  deny:\n    - id: request-total\n      where:\n        - "!request.totalAtMost(maxPerRequest, \'USD\')"\n',
    documentation: 'https://github.com/exploit-org/verdict/blob/main/docs/authority/examples/ap2-payment.yaml'
  },
  {
    id: 'mcintent-payment',
    type: 'mcintent.mandate',
    source:
      'schemaVersion: verdict.authority/v1\nid: mcintent-payment\ntype: mcintent.mandate\nversion: 2.0.0\n\nconfig:\n  merchants:\n    officeShop:\n      website: https://office.example\n  methods:\n    companyCard:\n      id: card-1\n      type: card\n\npolicy:\n  id: office-purchases\n  fallback: DENY\n  variables:\n    maxPerPurchase: "100.00"\n    maxPerRequest: "150.00"\n\n  allow:\n    - id: office-purchase\n      where:\n        - "action.kind == \'purchase\'"\n        - "checkout.merchantIs(merchants.officeShop)"\n        - "payment.payeeIs(merchants.officeShop)"\n        - "payment.methodIs(methods.companyCard)"\n        - "payment.amountAtMost(maxPerPurchase, \'USD\')"\n\n  deny:\n    - id: request-total\n      where:\n        - "!request.totalAtMost(maxPerRequest, \'USD\')"\n',
    documentation: 'https://github.com/exploit-org/verdict/blob/main/docs/authority/examples/mcintent-payment.yaml'
  }
];

export const POLICY_HELP_DOCUMENTATION =
  "# Verdict authorities in TKeeper Hub\n\nUpload a complete YAML or JSON authority document with schemaVersion: verdict.authority/v1,\nid, type, version, config and policy. Templates are adapted from Verdict's authority documentation;\nreplace example recipients, network values and demonstration public keys before publishing.\n\nAuthority ids must match Keeper's lowercase identifier format, for example office-purchase or\nteam/payment. Business versions are nonempty strings, not necessarily SemVer or OCI tags.\n\nFor custom authorities, define input fields in config.fields. Available types are string, bool,\nint, bigint, decimal, time, bytes, object and list. Use decimal.* or bigint.* functions for amounts;\navoid floating-point arithmetic for money. The validation response returns rootVariables for the\nactual configuration. Other authority types expose the roots listed in rootVariables below.\n\nPolicy evaluation: expressions inside a rule's where are AND; allow rules are OR; a matching\ndeny rule takes precedence. An empty where is unconditional. Set fallback: DENY explicitly.\nPolicy variables are available by their names. Standard CEL supports comparisons, boolean\noperators, has(), exists(), all() and map/filter macros. Verdict adds decimal, bigint, time,\ncrypto, IP/CIDR, semver and effect functions. Payment authorities also support merchantIs,\npayeeIs, methodIs, amountAtMost and totalAtMost. Use the templates for exact signatures.\n\nApprovals use policy.approvers aliases and rule.approvals with threshold and approvers.\nA public-key approver has id, algorithm and publicKey64. A Keeper registry approver has\nref: name@sha256:<fingerprint> and optional metadata. Keeper resolves references and verifies\nkey algorithms when attaching the authority. Hub does not contact Keeper while editing.\n\nValidate before saving. Create a draft with revision: 0; subsequent updates must supply its\ncurrent revision. A stale revision returns 409. Saving never changes published bytes.\nPublishing returns an immutable oci://registry/repository@sha256:... reference. Reusing a\nbusiness version with different source returns 409: increment version before publishing updates.\nThe registry must retain artifacts referenced by every active or historical Keeper key generation.\n\nIf publication fails after OCI writes, the release remains PENDING in PostgreSQL. Retry the\nsame draft revision, or POST versions/{releaseId}/publish after the draft has changed. Hub\nreuses the exact stored manifest and retained tag, so repeated or concurrent attempts converge.\n\nRegistry tags list only the operator-configured repository. OCI has no portable global catalog\nor registry user/project administration API. Import is pinned by digest and creates a validated\nHub draft; publication creates a canonical Verdict artifact. No policy is attached to a Keeper key\nautomatically. Use Keeper's existing apply/control workflow for that step.\n";

export const POLICY_TYPE_LABELS: Record<string, string> = {
  ...Object.fromEntries(EDICT_INTENTS.map((type) => [type.id, type.label])),
  ...Object.fromEntries(VERDICT_AUTHORITY_TYPES.map((type) => [type.id, type.label]))
};

export const POLICY_TEMPLATE_LABELS: Record<string, { title: string; description: string }> = {
  'solana-transfer': { title: 'Solana transfer', description: 'Limit native transfers, fees and recipient accounts.' },
  'tron-transfer': { title: 'TRON transfer', description: 'Limit native transfers and transaction fields.' },
  'xrp-payment': { title: 'XRP payment', description: 'Limit native payments, destinations and fees.' },
  'xlm-payment': { title: 'Stellar payment', description: 'Limit XLM payments, operations and fees.' },
  'soroban-call': {
    title: 'Soroban contract call',
    description: 'Declare contract arguments and limit the calls in a transaction.'
  },
  'typed-purchase': {
    title: 'Purchase limit',
    description: 'Allow purchases from one recipient within an amount limit.'
  },
  'typed-approvals': {
    title: 'Purchase with approval',
    description: 'Allow small purchases and request a manager for larger ones.'
  },
  'evm-transfer': {
    title: 'Ethereum token transfer',
    description: 'Limit the token, recipient and amount on a specific network.'
  },
  'evm-7702': { title: 'EIP-7702 delegation', description: 'Pin the chain, delegate contract and account nonce.' },
  'evm-2612': { title: 'ERC-2612 permit', description: 'Limit the token domain, spender, allowance and deadline.' },
  'evm-3009': {
    title: 'ERC-3009 authorization',
    description: 'Constrain transfer, receive and cancellation authorizations.'
  },
  'bitcoin-transfer': {
    title: 'Bitcoin payment',
    description: 'Review the recipient, change address, signing mode and fee.'
  },
  'x509-server': {
    title: 'Server certificate',
    description: 'Restrict server names, certificate purpose and validity period.'
  },
  'ap2-payment': { title: 'AP2 payment', description: 'Limit merchants, payment methods and purchase totals.' },
  'mcintent-payment': {
    title: 'Mastercard Verifiable Intent',
    description: 'Limit merchants, payment methods and purchase totals.'
  }
};

export const POLICY_ROOTS: Record<string, string[]> = {
  custom: [],
  'evm.transaction': [
    'type',
    'chainId',
    'nonce',
    'gasPrice',
    'gasLimit',
    'maxPriorityFeePerGas',
    'maxFeePerGas',
    'to',
    'value',
    'data',
    'selector',
    'transaction',
    'call',
    'effects'
  ],
  'bitcoin.transaction': [
    'protocol',
    'network',
    'asset',
    'assetDecimals',
    'txId',
    'wtxId',
    'version',
    'lockTime',
    'lockTimeType',
    'segwit',
    'weight',
    'vsize',
    'inputCount',
    'outputCount',
    'rbf',
    'transaction',
    'sighash',
    'signing',
    'inputs',
    'outputs',
    'previousTransactions',
    'totalInput',
    'totalOutput',
    'fee',
    'effects'
  ],
  'tron.transaction': [
    'hash',
    'timestamp',
    'expiration',
    'feeLimit',
    'refBlockBytes',
    'refBlockHash',
    'memoHex',
    'contracts',
    'transaction',
    'effects'
  ],
  'solana.transaction': [
    'version',
    'feePayer',
    'recentBlockhash',
    'requiredSignatures',
    'computeUnitLimit',
    'computeUnitPrice',
    'instructions',
    'transaction',
    'effects'
  ],
  'xrp.transaction': [
    'type',
    'account',
    'fee',
    'sequence',
    'lastLedgerSequence',
    'sourceTag',
    'flags',
    'signingPublicKey',
    'destination',
    'amount',
    'destinationTag',
    'payments',
    'transaction',
    'effects'
  ],
  'x509.tbs-certificate': [
    'encodedDerHex',
    'encodedSha256',
    'version',
    'serialNumber',
    'signature',
    'issuer',
    'validity',
    'subject',
    'subjectPublicKeyInfo',
    'issuerUniqueID',
    'subjectUniqueID',
    'extensions'
  ],
  'ap2.mandate': ['action', 'checkout', 'payment', 'request', 'merchants', 'methods'],
  'mcintent.mandate': ['action', 'checkout', 'payment', 'request', 'merchants', 'methods']
};

export const POLICY_MAX_BYTES = 1024 * 1024;
export const POLICY_ID = /^[a-z0-9]+(?:[-_:/][a-z0-9]+)*$/;
export const POLICY_ID_MAX_LENGTH = 255;
export const YAML_ROOT_SCALAR = /^([A-Za-z][\w]*):[ \t]*(.*?)[ \t]*$/gm;
export const YAML_KEY = /^(\s*)(?:-\s+)?([\w.-]+):(?:\s|$)/;
export const COMPLETION_TOKEN = /[A-Za-z_][\w.]*$/;
export const DIAGNOSTIC_LINE = /(?:line\s*[:=]?\s*|:(\d+):)(\d+)?/i;

export const JSON_FIELD_VALUES: Record<string, unknown> = {
  schemaVersion: 'verdict.authority/v1',
  id: 'new-authority',
  type: 'custom',
  version: '1',
  metadata: { title: 'New authority' },
  config: { fields: { purpose: { type: 'string' } } },
  policy: { id: 'new-policy', fallback: 'DENY', allow: [] },
  fallback: 'DENY',
  variables: { maxAmount: '100.00' },
  approvers: { reviewer: { ref: 'reviewer@sha256:REPLACE_WITH_FINGERPRINT' } },
  allow: [{ id: 'approved-action', where: ['false'] }],
  deny: [{ id: 'blocked-action', where: ['false'] }],
  where: ['false'],
  unless: ['false'],
  approvals: { threshold: 1, approvers: ['reviewer'] },
  fallbackApprovals: { threshold: 1, approvers: ['reviewer'] },
  threshold: 1,
  fields: { purpose: { type: 'string' } },
  effects: [{ type: 'action.execute', fields: { purpose: '$purpose' } }]
};

export const POLICY_FIELDS: Record<string, Array<[string, string, string]>> = {
  root: [
    ['schemaVersion', 'schemaVersion: verdict.authority/v1', 'Authority document format'],
    ['id', 'id: new-authority', 'Stable, lowercase authority identifier'],
    ['type', 'type: custom', 'Command type accepted by this authority'],
    ['version', "version: '1'", 'Choose a new version for each changed publication'],
    ['config', 'config:\n  fields:\n    purpose: { type: string }', 'Trusted configuration and custom input fields'],
    ['policy', 'policy:\n  id: new-policy\n  fallback: DENY\n  allow: []', 'Rules for the commands this key may sign'],
    ['metadata', 'metadata:\n  title: New authority', 'An optional human-readable title']
  ],
  policy: [
    ['id', 'id: new-policy', 'Policy identifier'],
    ['fallback', 'fallback: DENY', 'Deny commands when no allow rule matches'],
    ['variables', 'variables:\n  maxAmount: "100.00"', 'Named constants usable in expressions'],
    [
      'approvers',
      'approvers:\n  reviewer:\n    ref: reviewer@sha256:REPLACE_WITH_FINGERPRINT',
      'Pin an approver from the Keeper registry'
    ],
    [
      'allow',
      'allow:\n  - id: approved-action\n    where:\n      - "false"',
      'Any matching allow rule can permit a command'
    ],
    ['deny', 'deny:\n  - id: blocked-action\n    where:\n      - "false"', 'Any matching deny rule prevents signing'],
    [
      'fallbackApprovals',
      'fallbackApprovals:\n  threshold: 1\n  approvers: [reviewer]',
      'Requires fallback REQUIRES_APPROVAL'
    ]
  ],
  rule: [
    ['id', 'id: approved-action', 'Unique rule identifier'],
    ['where', 'where:\n  - "false"', 'Every condition must be true'],
    ['unless', 'unless:\n  - "false"', 'Any true expression prevents this rule matching'],
    ['approvals', 'approvals:\n  threshold: 1\n  approvers: [reviewer]', 'Approval group for an allow rule']
  ],
  approvals: [
    ['threshold', 'threshold: 1', 'Required approvers, from 1 to the group size'],
    ['approvers', 'approvers: [reviewer]', 'Aliases from policy.approvers']
  ],
  fields: [
    ['string', 'purpose: { type: string }', 'Text field'],
    ['decimal', 'amount: { type: decimal }', 'Exact decimal input'],
    ['bigint', 'sequence: { type: bigint }', 'Large integral input'],
    ['bool', 'urgent: { type: bool, required: false, default: false }', 'Optional boolean with default'],
    ['time', 'expiresAt: { type: time }', 'Timestamp input'],
    ['list', 'roles:\n  type: list\n  items: { type: string }', 'A list of typed items']
  ],
  config: [
    ['fields', 'fields:\n  purpose: { type: string }', 'Input fields for a custom action'],
    [
      'effects',
      'effects:\n  - type: action.execute\n    fields:\n      purpose: "$purpose"',
      'Consequences exposed to policy expressions'
    ]
  ]
};

export const POLICY_FUNCTIONS: Array<[string, string, string]> = [
  ['decimal.lte', "decimal.lte(amount, '100.00')", 'Compare exact amounts without floating-point rounding'],
  ['decimal.gt', "decimal.gt(amount, '0')", 'Require a positive exact amount'],
  ['bigint.lte', "bigint.lte(value, '1000000')", 'Compare exact integral values'],
  ['bigint.gt', "bigint.gt(value, '0')", 'Require a positive integral value'],
  ['effect.onlyTypes', "effect.onlyTypes(effects, ['native.transfer'])", 'Reject consequences outside this list'],
  ['effect.one', "effect.one(effects, 'native.transfer')", 'Require exactly one consequence of a type'],
  [
    'effect.all',
    "effect.all(effects, 'native.transfer', {'to': recipientAddress})",
    'Require every consequence of this type to match'
  ],
  ['effect.amount', "effect.amount(effects, 'native.transfer')", 'Sum amounts for matching consequences'],
  ['has', 'has(transaction.field)', 'Check that an optional field exists'],
  ['lists.containsAll', 'lists.containsAll(roles, requiredRoles)', 'Require every expected list value'],
  ['time.before', 'time.before(requestedAt, expiresAt)', 'Compare timestamps'],
  ['time.durationSeconds', 'time.durationSeconds(requestedAt, expiresAt)', 'Count seconds between timestamps'],
  ['cidr.matchesAny', 'cidr.matchesAny(sourceIp, allowedCidrs)', 'Check an address against allowed networks'],
  ['crypto.sha256', 'crypto.sha256(changeProof)', 'Compute the SHA-256 digest'],
  ['semver.gte', "semver.gte(releaseVersion, '1.0.0')", 'Compare semantic versions']
];

export const PAYMENT_FUNCTIONS: Array<[string, string, string]> = [
  ['checkout.merchantIs', 'checkout.merchantIs(merchants.officeShop)', 'Match a configured merchant'],
  ['payment.payeeIs', 'payment.payeeIs(merchants.officeShop)', 'Match the payment recipient'],
  ['payment.methodIs', 'payment.methodIs(methods.companyCard)', 'Match a configured payment method'],
  ['payment.amountAtMost', "payment.amountAtMost(maxPerPurchase, 'USD')", 'Limit a single payment'],
  ['request.totalAtMost', "request.totalAtMost(maxPerRequest, 'USD')", 'Limit the complete request total']
];

export const NEW_POLICY_SOURCE = `schemaVersion: verdict.authority/v1
id: new-authority
type: custom
version: '1'

config:
  fields: {}

policy:
  id: new-policy
  fallback: DENY
  allow: []
`;

export const POLICY_TRAILING_SLASH = /\/$/;
export const POLICY_CONTROL_CHARACTER = /[\u0000-\u001f\u007f]/;
export const POLICY_INDENT_CAPTURE = /^(\s*)/;
export const POLICY_JSON_COLON = /^\s*:/;
export const POLICY_YAML_EXPRESSION = /^\s*-\s*["']/;
export const POLICY_YAML_KEY_PREFIX = /^\s*([\w]+):\s*["']?[^"']*$/;
export const POLICY_COMPLETION_END = /^[\w.]*/;
export const POLICY_LEADING_WHITESPACE = /^\s*/;
export const POLICY_FILENAME_UNSAFE = /[^a-zA-Z0-9._-]/g;
export const POLICY_FORMATS: ReadonlySet<unknown> = new Set(['EDICT', 'YAML', 'JSON']);
