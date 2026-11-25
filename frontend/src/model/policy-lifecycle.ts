import type { PolicyVersion } from './policy.ts';

export interface PolicyKeyUsage {
  keyId: string;
  generation: number;
  oci: string | null;
  version: string | null;
}
export interface PolicyContext {
  versions: PolicyVersion[];
  keys: PolicyKeyUsage[] | null;
  usageError: Error | null;
}
