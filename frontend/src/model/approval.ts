import type { JsonObject } from './hub.ts';

export interface ApprovalCredential {
  ref: string;
  fingerprint: string;
  displayName: string;
}

export interface ApproverInvitation {
  invitationId: string;
  metadata: JsonObject;
  expiresAt: string;
  serverTime: string;
  state: 'PENDING' | 'REGISTERED' | 'EXPIRED';
  reason: string | null;
  token?: string;
}

export interface CreatedApproverInvitation extends ApproverInvitation {
  token: string;
}
export type EnrollmentAction = 'REGISTER' | 'COMPLETE' | 'CHECK' | 'EXPIRED' | 'DONE';

export interface ApprovalStatus {
  canApprove: boolean;
  canExecute: boolean;
  canCancel: boolean;
  canPrepare: boolean;
  receivedByMe: boolean;
  approvalExpiresAt: string | null;
  serverTime: string;
  reason: string | null;
  credentials: ApprovalCredential[];
  requirements: JsonObject[];
}
