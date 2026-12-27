export type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
export type JsonObject = { [key: string]: Json };

export interface Identity {
  keyId: string;
  algorithm: string;
  generation: number;
  authorities: string[];
}

export interface IdentityPage {
  items: Identity[];
  nextCursor: string | null;
}

export type OperationState =
  | 'WAITING_APPROVALS'
  | 'READY'
  | 'EXECUTING'
  | 'SUCCEEDED'
  | 'FAILED'
  | 'OUTCOME_UNKNOWN'
  | 'CANCELLED'
  | 'EXPIRED';

export interface OperationSummary {
  operationId: string;
  type: string;
  state: OperationState;
  version: number;
  expiresAt: string;
  approvalExpiresAt?: string | null;
  serverTime?: string;
  createdAt: string;
  updatedAt: string;
  responseStatus: number | null;
  errorCode: string | null;
  owner?: { issuer: string; subject: string } | null;
  keyId?: string | null;
  mode?: string | null;
  needsMyApproval?: boolean;
  receivedByMe?: boolean;
  kind?: string;
  codeCall?: boolean;
}

export interface OperationPage {
  items: OperationSummary[];
  nextCursor: string | null;
  pendingCount: number;
  approvalParticipant: boolean;
  canReadAll: boolean;
}

export interface OperationStats {
  total: number;
  blocked: number;
  requiresReview: number;
}

export interface OperationPolicy {
  reference: string;
  id: string | null;
  version: string | null;
  type?: string | null;
}

export interface OperationPolicyBaseline {
  generation: number;
  policies: OperationPolicy[];
}

export interface OperationHistoryEvent extends OperationEvent {
  eventId: string;
  occurredAt: string;
  eventType?: string;
  actor?: { issuer: string; subject: string } | null;
}

export interface Operation extends OperationSummary {
  request: JsonObject;
  requirements: Json[];
  response: Json;
  errorMessage: string | null;
  responseHeaders: Record<string, string[]>;
  keeperOrigin?: string | null;
  approvalWorkflow?: boolean;
  automaticExecution?: boolean;
  signingPolicies?: OperationPolicy[] | null;
  policyBaseline?: OperationPolicyBaseline | null;
}

export interface ApiResult {
  status: number;
  body: Json;
  etag: string | null;
  warnings: string[];
}
export interface Credentials {
  accessToken: string;
}
export interface Actor {
  issuer?: string;
  subject: string;
  displayName?: string;
  permissions: string[];
  limit?: string[];
}
export type KeyAction = 'create' | 'refresh' | 'rotate' | 'destroy' | 'sign';
export type Page =
  | 'keys'
  | 'operations'
  | 'policies'
  | 'signing'
  | 'approvers'
  | 'inventory'
  | 'audit'
  | 'integrations'
  | 'system'
  | 'invite'
  | 'auth-callback'
  | 'auth-popup'
  | 'signed-out'
  | 'not-found';
export interface OperationEvent {
  operationId: string;
  version: number;
  state: OperationState;
}

export interface RequestOptions {
  method?: string;
  body?: Json;
  idempotencyKey?: string;
  headers?: { 'If-Match'?: string };
  signal?: AbortSignal;
}

export interface Hub {
  readonly example: boolean;
  readonly actions?: Record<string, boolean>;
  request(path: string, options?: RequestOptions): Promise<ApiResult>;
  watch(
    operationId: string,
    afterVersion: number,
    onEvent: (event: OperationEvent) => void,
    signal: AbortSignal
  ): Promise<void>;
  close(): void;
}
