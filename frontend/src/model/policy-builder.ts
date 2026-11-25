import type { JsonObject } from './hub.ts';

export type BuilderFieldType = 'string' | 'bool' | 'int' | 'bigint' | 'decimal';
export type BuilderOperator = 'eq' | 'ne' | 'lt' | 'lte' | 'gt' | 'gte';

export interface BuilderField {
  uid: string;
  name: string;
  type: BuilderFieldType;
  required: boolean;
  hasDefault: boolean;
  defaultValue: string;
  original: JsonObject;
}

export interface BuilderCondition {
  uid: string;
  field: string;
  operator: BuilderOperator;
  value: string;
  variable?: string;
}

export interface BuilderRule {
  uid: string;
  id: string;
  outcome: 'allow' | 'deny';
  match: 'all' | 'always' | 'never';
  conditions: BuilderCondition[];
  approvers: string[];
  threshold: string;
  original: JsonObject;
}

export interface PolicyBuilderModel {
  original: JsonObject;
  id: string;
  version: string;
  title: string;
  policyId: string;
  fields: BuilderField[];
  rules: BuilderRule[];
  approvers: Record<string, JsonObject>;
}

export interface BuilderReadResult {
  model: PolicyBuilderModel | null;
  reasons: string[];
}
export interface BuilderIssue {
  path: string;
  message: string;
}
