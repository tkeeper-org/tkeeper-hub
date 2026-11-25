import { TYPE_LABELS } from '../constant/ui.ts';
import {
  CONTRACT_OPERATION_LABELS,
  EVM_CODE_INTENTS,
  EVM_OPERATION_FILTER,
  INTENT_KIND_PREFIX,
  INTENT_OPERATION_LABELS,
  KEY_OPERATION_LABELS,
  OPERATION_TYPE_FEATURES,
  OPERATION_TYPE_OPTIONS
} from '../constant/operation-kind.ts';
import type { RuntimeAccess } from '../model/access.ts';
import type { Operation, OperationSummary } from '../model/hub.ts';
import type { JsonObject } from '../model/hub.ts';
import type { ApprovalStatus } from '../model/approval.ts';
import type { KeeperCluster } from '../model/system.ts';
import { APPROVAL_REASONS } from '../constant/approval.ts';
import { permissionReason } from '../constant/permissions.ts';

export function operationActionReason(
  allowed: boolean | undefined,
  action: string,
  cluster?: KeeperCluster,
  type = 'dkg'
): string | undefined {
  if (allowed) return undefined;

  const reason = cluster && operationClusterReason(type, cluster);

  return reason ? APPROVAL_REASONS[reason] : permissionReason(allowed, action);
}

export function operationClusterReason(type: string, cluster?: KeeperCluster): string | null {
  if (!cluster) return 'CLUSTER_STATUS_UNAVAILABLE';
  if (cluster.status === 'MISCONFIGURED') return 'CLUSTER_CONFIGURATION_ERROR';
  if (!cluster.requestPeerReady) return 'CLUSTER_REQUEST_PEER_UNAVAILABLE';
  if (type.toLowerCase() === 'sign') return cluster.quorumReady ? null : 'CLUSTER_QUORUM_UNAVAILABLE';

  return cluster.allPeersReady ? null : 'CLUSTER_ALL_PEERS_REQUIRED';
}

export function clusterApprovalStatus(status: ApprovalStatus, type: string, cluster?: KeeperCluster): ApprovalStatus {
  if (!status.canExecute && !status.canPrepare) return status;

  const reason = operationClusterReason(type, cluster);

  return reason ? { ...status, canExecute: false, canPrepare: false, reason } : status;
}

export function available(operation: OperationSummary, now = Date.now()): boolean {
  return ['WAITING_APPROVALS', 'READY'].includes(operation.state) && operationDeadline(operation) > now;
}

export function operationDeadline(operation: Pick<OperationSummary, 'expiresAt' | 'approvalExpiresAt'>): number {
  return Math.min(
    Date.parse(operation.expiresAt),
    operation.approvalExpiresAt ? Date.parse(operation.approvalExpiresAt) : Infinity
  );
}

export function operationTitle(operation: OperationSummary, decodedCodeCall = false): string {
  const kind = operationKindOf(operation);

  if (Object.hasOwn(KEY_OPERATION_LABELS, kind)) return KEY_OPERATION_LABELS[kind];

  if (kind.startsWith(INTENT_KIND_PREFIX)) {
    const intent = kind.slice(INTENT_KIND_PREFIX.length);
    const codeCall = decodedCodeCall || operation.codeCall;

    if (codeCall && Object.hasOwn(CONTRACT_OPERATION_LABELS, intent)) return CONTRACT_OPERATION_LABELS[intent];

    return Object.hasOwn(INTENT_OPERATION_LABELS, intent) ? INTENT_OPERATION_LABELS[intent] : TYPE_LABELS.sign;
  }

  return Object.hasOwn(TYPE_LABELS, kind) ? TYPE_LABELS[kind] : operation.type;
}

export function operationKindOf(operation: OperationSummary): string {
  if (operation.kind && operation.kind !== 'compose') return operation.kind;

  const request = 'request' in operation ? (operation as Operation).request : undefined;

  return operationKind(operation.type, request, operation.mode);
}

export function operationKind(operationType: string, request?: JsonObject, savedMode?: string | null): string {
  const type = operationType === 'compose' ? 'sign' : operationType;

  if (type === 'dkg') {
    const mode = savedMode ?? (typeof request?.mode === 'string' ? request.mode : '');
    const kind = `key.${mode.toLowerCase()}`;

    return Object.hasOwn(KEY_OPERATION_LABELS, kind) ? kind : type;
  }

  const command = request?.command;

  if (type === 'sign' && command && typeof command === 'object' && !Array.isArray(command) && typeof command.type === 'string') {
    return INTENT_KIND_PREFIX + command.type;
  }

  return type;
}

export function operationBlocked(operation: OperationSummary): boolean {
  return operation.state === 'FAILED' && operation.responseStatus === 403;
}

export function operationTypeOptions(access: Pick<RuntimeAccess, 'authorityTypes' | 'builtinAuthorities' | 'features'>) {
  const intents = new Set([...access.authorityTypes, ...access.builtinAuthorities]);

  return OPERATION_TYPE_OPTIONS.filter(({ value }) => {
    if (value === EVM_OPERATION_FILTER) return access.authorityTypes.some((intent) => EVM_CODE_INTENTS.has(intent));
    if (value.startsWith(INTENT_KIND_PREFIX)) return intents.has(value.slice(INTENT_KIND_PREFIX.length));

    return OPERATION_TYPE_FEATURES[value]?.some((feature) => access.features.includes(feature)) ?? true;
  });
}

export function matchesOperationKind(kind: string, filter: string): boolean {
  if (filter !== EVM_OPERATION_FILTER) return kind === filter;

  return kind.startsWith(INTENT_KIND_PREFIX) && EVM_CODE_INTENTS.has(kind.slice(INTENT_KIND_PREFIX.length));
}

export function compactOperationCount(count: number): string {
  if (count < 1000) return String(count);

  return new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 }).format(count).toLowerCase();
}

export function dateTime(value: string): string {
  const date = new Date(value);

  return Number.isFinite(date.valueOf())
    ? new Intl.DateTimeFormat('en', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }).format(date)
    : '—';
}

export function shortId(value: string): string {
  return value.length > 17 ? `${value.slice(0, 8)}…${value.slice(-4)}` : value;
}
