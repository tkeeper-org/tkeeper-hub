import type { JsonObject } from './hub.ts';
import type { KeeperPeer } from './system.ts';

export interface AuditRecord {
  id: string;
  peerId: number;
  keyVersion: number | null;
  timestamp: number;
  event: string;
  requestId?: string;
  line: JsonObject;
}

export type AuditWorkerRecord = Omit<AuditRecord, 'line'> & { line: string };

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
