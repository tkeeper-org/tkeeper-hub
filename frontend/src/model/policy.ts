import type { EdictType } from './edict.ts';
import type { JsonObject } from './hub.ts';

export type PolicyFormat = 'EDICT' | 'YAML' | 'JSON';
export type PolicyEditingView = 'read' | 'source' | 'simulate';
export type PolicyCatalogState = 'DRAFT' | 'PUBLISHED';
export interface PolicySource {
  source: string;
  format: PolicyFormat;
}
export interface PolicySummary {
  id: string;
  type: string;
  version: string;
  revision: number;
  updatedAt: string;
  state?: PolicyCatalogState;
}
export interface PolicyDraft extends PolicySummary, PolicySource {
  updatedByIssuer: string;
  updatedBySubject: string;
}
export interface PolicyPage<T> {
  items: T[];
  nextCursor: string | null;
}
export interface PolicyCapabilities {
  engineVersion?: string;
  verdictVersion?: string;
  read: boolean;
  write: boolean;
  publish: boolean;
  registryConfigured: boolean;
  registryUrl: string | null;
  repository: string;
  authorityTypes: string[];
  maxSourceBytes: number;
}
export interface PolicyIssue {
  stage: string;
  message: string;
  line?: number;
  column?: number;
  from?: number;
  to?: number;
  code?: string;
  severity?: 'error' | 'warning';
  detail?: string;
  action?: { label: string; from: number; to: number; insert: string };
  target?: { kind: 'approver'; name: string };
}
export interface PolicyValidation {
  valid: boolean;
  engineVersion?: string;
  verdictVersion?: string;
  authority: JsonObject | null;
  inputTypes?: Record<string, EdictType>;
  rootVariables: string[];
  errors: PolicyIssue[];
  warnings: string[];
}
export interface PolicyVersion {
  releaseId: string;
  id: string;
  type: string;
  version: string;
  format: PolicyFormat;
  sourceDigest: string;
  registryUrl: string;
  repository: string;
  digest: string;
  state: 'PENDING' | 'PUBLISHED';
  createdAt: string;
  publishedAt: string | null;
  createdByIssuer: string;
  createdBySubject: string;
  oci: string;
}
export interface PolicyTemplate {
  id: string;
  type: string;
  source: string;
  documentation: string;
}
export interface PolicyHelp {
  engineVersion?: string;
  verdictVersion?: string;
  documentation: string;
  inputTypes?: Record<string, Record<string, EdictType>>;
  rootVariables: Record<string, string[]>;
}
export interface RegistryPolicy {
  digest: string;
  oci: string;
  source: PolicySource;
}
export interface PolicyCompletion {
  label: string;
  insert: string;
  detail: string;
  start: number;
  end: number;
}
export interface PolicyIdentity {
  id: string;
  type: string;
  version: string;
}

export type PolicyView =
  | { page: 'library' | 'registry' | 'templates' | 'choose-type' }
  | { page: 'name-authority'; type: string }
  | { page: 'edit' | 'history'; id: string; editing?: boolean }
  | { page: 'next'; id: string; source: PolicySource }
  | { page: 'new'; source: PolicySource; template?: string }
  | { page: 'template'; template: PolicyTemplate };
