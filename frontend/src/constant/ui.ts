import type { KeyAction, OperationState, Page } from '../model/hub.ts';

export const NAVIGATION_GROUPS = [
  { id: 'access', label: 'Keys & access' },
  { id: 'control', label: 'Control' }
] as const;

export const NAVIGATION: { id: Page; label: string; icon: string; group?: (typeof NAVIGATION_GROUPS)[number]['id'] }[] =
  [
    { id: 'operations', label: 'Overview', icon: 'operations' },
    { id: 'keys', label: 'Identity Keys', icon: 'key', group: 'access' },
    { id: 'policies', label: 'Authorities', icon: 'shield', group: 'access' },
    { id: 'approvers', label: 'Approvers', icon: 'people', group: 'access' },
    { id: 'signing', label: 'Signing', icon: 'signature', group: 'access' },
    { id: 'inventory', label: 'Inventory', icon: 'archive', group: 'control' },
    { id: 'audit', label: 'Audit', icon: 'audit', group: 'control' },
    { id: 'integrations', label: 'Integrations', icon: 'plug', group: 'control' },
    { id: 'system', label: 'System', icon: 'server', group: 'control' }
  ];

export const STATE_LABELS: Record<OperationState, string> = {
  WAITING_APPROVALS: 'Needs approval',
  READY: 'Ready',
  EXECUTING: 'Running',
  SUCCEEDED: 'Completed',
  FAILED: 'Failed',
  OUTCOME_UNKNOWN: 'Outcome unknown',
  CANCELLED: 'Cancelled',
  EXPIRED: 'Expired'
};

export const OPERATION_EVENT_LABELS: Readonly<Record<string, string>> = {
  CREATED: 'Request created',
  APPROVAL_PREPARED: 'Approval request prepared',
  APPROVAL_SUBMITTED: 'Confirmation received'
};

export const TYPE_LABELS: Record<string, string> = {
  dkg: 'Key update',
  sign: 'Other signing',
  destroy: 'Generation deletion',
  import: 'Key import',
  'promote-quorum': 'Quorum promotion',
  initialize: 'Keeper initialization',
  unseal: 'Unseal Keeper',
  seal: 'Seal Keeper',
  'rotate-integrity': 'Integrity key rotation',
  'fix-consistency': 'Consistency repair',
  recover: 'Key recovery',
  'register-approver': 'Approver registration',
  'update-approver': 'Approver update',
  'invite-approver': 'Approver invitation',
  'enroll-approver': 'Passkey registration'
};
export const ACTION_LABELS: Record<KeyAction, string> = {
  create: 'Create key',
  refresh: 'Refresh key',
  rotate: 'Rotate key',
  destroy: 'Delete generation',
  sign: 'Sign'
};
export const OPERATION_STATES = Object.keys(STATE_LABELS) as OperationState[];
export const PAGE_SIZE = 100;
export const MAX_RESPONSE_BYTES = 12 * 1024 * 1024;
export const MAX_PROOF_BYTES = 1024 * 1024;
export const MAX_PROOFS = 128;
export const TOKEN_LIMIT = 8192;
export const REQUEST_TIMEOUT_MS = 35_000;
export const POLL_INTERVAL_MS = 15_000;
export const COPY_FEEDBACK_MS = 2_000;
export const NAVIGATION_GUARD_EVENT = 'tkeeper:before-navigate';
export const CONFIRMATION_EVENT = 'tkeeper:confirm';

export const KEY_ID_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?::[a-z0-9]+(?:-[a-z0-9]+)*)?$/;
export const KEY_LOOKUP_MAX_LENGTH = 255;

export const UNSAFE_KEYS = new Set(['__proto__', 'prototype', 'constructor']);
export const TOKEN_WHITESPACE = /\s/;
export const SSE_BOUNDARY = /\r?\n\r?\n/;
