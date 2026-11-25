import type { JsonObject } from '../../../../src/model/hub.ts';

export interface DemoRegistration {
  registrationId: string;
  challenge: string;
  userHandle: string;
  metadata: JsonObject;
  expiresAt: number;
  publicKey: JsonObject;
}

export interface DemoPasskey {
  ref: string;
  fingerprint: string;
  credentialId: string;
  userHandle: string;
  publicKey64: string;
  signCount: number;
  backupEligible?: boolean;
}

export interface DemoInvitation {
  invitationId: string;
  metadata: JsonObject;
  expiresAt: number;
  state: 'PENDING' | 'REGISTERED' | 'EXPIRED';
  registration?: DemoRegistration;
  completedCredentialDigest?: string;
  completedRef?: string;
}

export interface DemoApprovalChallenge {
  operationId: string;
  context: string;
  ref: string;
  challenge: string;
  expiresAt: number;
}

export interface DemoCollectedApproval {
  session: DemoApprovalChallenge;
  credential: JsonObject;
}
