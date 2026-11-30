export const CONFIGURATION_FIELDS: Record<string, string> = {
  threshold: 'threshold',
  totalPeers: 'total peer count',
  features: 'modules',
  authorities: 'authorities',
  platforms: 'algorithms',
  authentication: 'authentication settings',
  manifest: 'cluster manifest'
};

export const MANIFEST_DEVIATIONS: Record<string, string> = {
  keeperId: 'Peer ID',
  threshold: 'Required peers',
  totalPeers: 'Total peers',
  sealProvider: 'Seal method',
  shamirTotal: 'Unseal shares',
  shamirThreshold: 'Shares needed to unseal'
};

export const IDENTITY_STATES = ['PINNED', 'PENDING', 'MISMATCH'] as const;
export const SPKI_PIN = /^[A-Za-z0-9+/]{43}=$/;
export const PIN_PREVIEW_LENGTH = 16;

export const PEER_ENTRY_TASKS = new Set(['initialize', 'unseal', 'auto-unseal', 'restart']);

export const PEER_TASK_PERMISSIONS: Record<string, string> = {
  initialize: 'initialize',
  unseal: 'unseal',
  'auto-unseal': 'autoUnseal',
  quorum: 'promoteQuorum',
  'integrity/rotate': 'rotateIntegrity',
  'consistency/fix': 'fixConsistency',
  recovery: 'recover',
  seal: 'seal'
};

export const SYSTEM_TASKS = [
  {
    id: 'initialize',
    title: 'Initialize peer',
    detail: 'Assign its Keeper identity and set the signing quorum.',
    action: 'Initialize peer'
  },
  {
    id: 'unseal',
    title: 'Unseal with shares',
    detail: 'Unlock this peer using its unseal shares.',
    action: 'Submit shares'
  },
  {
    id: 'auto-unseal',
    title: 'Automatic unseal',
    detail: 'Unlock this peer using its configured seal provider.',
    action: 'Unseal peer'
  },
  {
    id: 'quorum',
    title: 'Promote to a peer quorum',
    detail: 'Move a single-peer setup to threshold signing across several peers.',
    action: 'Promote quorum'
  },
  {
    id: 'consistency/fix',
    title: 'Repair key consistency',
    detail: 'Reconcile a key’s state with the other peers.',
    action: 'Repair consistency'
  },
  {
    id: 'integrity/rotate',
    title: 'Rotate integrity key',
    detail: 'Replace this peer’s audit and internal-response key. Every peer must restart afterwards.',
    action: 'Rotate integrity key'
  },
  {
    id: 'recovery',
    title: 'Recover a key share',
    detail: 'Restore a share on this peer with help from other peers.',
    action: 'Recover share'
  },
  {
    id: 'seal',
    title: 'Seal peer',
    detail: 'Lock this peer’s private key shares until it is unsealed.',
    action: 'Seal peer'
  },
  {
    id: 'restart',
    title: 'Restart peer',
    detail: 'Restart the peer process to apply its pending changes.',
    action: 'Restart peer'
  }
];

export const CONFIGURATION_RISKS = [
  {
    id: 'auth-dev',
    title: 'Dev Auth',
    reason:
      'Can use a shared development token instead of normal sign-in when enabled. Exclude it from production builds.',
    applies: ['auth-dev']
  },
  {
    id: 'recovery',
    title: 'Share recovery modules',
    reason:
      'Can rebuild missing key shares when recovery mode is enabled. Keep them only where your recovery procedure requires them.',
    applies: ['recovery', 'recovery:ecc', 'recovery:pqc']
  },
  {
    id: 'arbitrary',
    title: 'Unrestricted signing',
    reason:
      'Keys can be assigned the Arbitrary signing authority to sign any data. Keeper does not support authority policies in this mode.',
    applies: ['arbitrary']
  }
];

export const INTEGRITY_ROTATION_NOTICE =
  'This changes the key used to sign audit records and internal responses. Restart every Keeper in the cluster afterwards so peers can trust the new key. Plan for key operations to be unavailable until the cluster is ready again.';

export const KEEPER_AUTH_HEADER = /^[!#$%&'*+.^_`|~A-Za-z0-9-]{1,128}$/;
