import type { JsonObject, KeyAction } from './hub.ts';

export interface CommandDraft {
  action: KeyAction;
  keyId: string;
  algorithm: string;
  generation: string;
  authorities: AuthorityDraft[];
  policyChoice: string;
  policy: string;
  command: string;
}

export interface PreparedCommand {
  path: string;
  body: JsonObject;
  idempotencyKey?: string;
}

export interface KeyGenerationState {
  generation: number;
  threshold: number | null;
  pending: boolean;
}
export interface AuthorityDraft {
  id: string;
  oci: string;
  type?: string;
  version?: string;
}
