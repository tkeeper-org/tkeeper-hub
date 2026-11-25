import type { JsonObject } from './hub.ts';

export interface KeyPolicyDraft {
  original: JsonObject;
  applyEnabled: boolean;
  applyDate: string;
  processEnabled: boolean;
  processDate: string;
  allowHistoricalProcess: boolean;
  approvalsEnabled: boolean;
  threshold: string;
  mode: 'STRICT' | 'LENIENT';
  keys: JsonObject[];
}
export interface KeyPolicyRead {
  draft: KeyPolicyDraft | null;
  reason: string | null;
}
