export const MAX_REGISTRATION_TIMEOUT_MS = 600_000;
export const REGISTRATION_RETRY_STATUSES = [400, 422];
export const WEBAUTHN_BASE64URL = /^[A-Za-z0-9_-]+$/;

export const APPROVAL_REASONS: Record<string, string> = {
  APPROVER_REGISTRATION_REQUIRED:
    'Ask an administrator for an approver invitation, then register your passkey through its link.',
  NOT_ELIGIBLE: 'This request needs approval from other approvers.',
  ALREADY_RECEIVED: 'Your confirmation has been received.',
  HUB_APPROVAL_COLLECTION_UNAVAILABLE: 'Approvals are currently unavailable.',
  APPROVAL_PREPARATION_REQUIRED: 'Approval setup could not be completed. Try again.',
  OPERATION_NOT_AVAILABLE: 'This request is no longer accepting approvals.',
  REGISTRATION_IN_PROGRESS: 'Registration is being completed. Check its status before trying again.',
  CLUSTER_STATUS_UNAVAILABLE: 'Wait until the cluster availability has been checked before executing this request.',
  CLUSTER_CONFIGURATION_ERROR:
    'Keeper configurations differ. Correct the cluster configuration before executing this request.',
  CLUSTER_REQUEST_PEER_UNAVAILABLE: 'Hub cannot reach a ready Keeper. Wait for a peer to recover before executing.',
  CLUSTER_QUORUM_UNAVAILABLE: 'Not enough Keepers are ready to sign. Wait for the required threshold before executing.',
  CLUSTER_ALL_PEERS_REQUIRED:
    'This key lifecycle operation requires every Keeper to be ready. You can execute it once all peers recover.'
};
