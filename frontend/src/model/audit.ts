import type { JsonObject } from './hub.ts';
import type { KeeperPeer } from './system.ts';

export interface AuditRecord {
  id: string;
  peerId: number;
  keyVersion: number;
  timestamp: number;
  event: string;
  line: JsonObject;
}

export interface AuditGroup {
  peer: KeeperPeer;
  records: AuditRecord[];
}
export interface AuditResult {
  record: AuditRecord;
  peer: KeeperPeer;
  valid: boolean | null;
  error?: string;
}
export interface AuditProgress {
  completed: number;
  total: number;
  requestsCompleted: number;
  totalRequests: number;
}
export interface AuditVerificationOptions {
  signal?: AbortSignal;
  onProgress?: (progress: AuditProgress, results: AuditResult[]) => void;
}
