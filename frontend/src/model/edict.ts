import type { PolicyIssue } from './policy.ts';

export interface EdictRange {
  from: number;
  to: number;
  line: number;
  column: number;
}
export interface EdictTextChange {
  from: number;
  to: number;
  insert: string;
}
export interface EdictNode extends EdictRange {
  kind: string;
  text: string;
  children: EdictNode[];
}
export interface EdictToken extends EdictRange {
  text: string;
  kind: 'keyword' | 'name' | 'type' | 'number' | 'string' | 'operator' | 'comment';
}
export interface EdictField extends EdictRange {
  name: string;
  type: string;
  jsonName?: string;
  defaultSource?: string;
  node: EdictNode;
}
export interface EdictDeclaration extends EdictRange {
  kind: string;
  name: string;
  node: EdictNode;
  fields: EdictField[];
  type?: string;
  value?: string;
}
export interface EdictRule extends EdictRange {
  effect: 'allow' | 'deny' | 'require' | 'default';
  label: string;
  condition: EdictNode | null;
  requirement: string | null;
  fallback?: 'allow' | 'deny';
  node: EdictNode;
}
export interface EdictDocument {
  id: string;
  intent: string;
  version: string;
  title: string;
  description: string;
  node: EdictNode;
  policy: EdictNode | null;
  policyId: string;
  properties: EdictDeclaration[];
  declarations: EdictDeclaration[];
  rules: EdictRule[];
}
export interface EdictAnalysis {
  document: EdictDocument | null;
  issues: PolicyIssue[];
  warnings: PolicyIssue[];
  tokens: EdictToken[];
}
export interface EdictType {
  kind: string;
  fields?: Record<string, EdictType>;
  element?: EdictType;
  defaultSource?: string;
  minimum?: string;
  maximum?: string;
  literal?: string;
}
export interface EdictSymbol {
  name: string;
  type: EdictType;
  detail: string;
  label?: string;
  range?: EdictRange;
  mutable?: boolean;
}
export interface EdictCompletion {
  label: string;
  apply: string;
  detail: string;
  info?: string;
  type: string;
  from: number;
}
export interface EdictCompletionContext {
  document: EdictDocument;
  symbols: EdictSymbol[];
}
export interface EdictFunction {
  module: string;
  name: string;
  parameters: EdictType[];
  result: EdictType;
  receiver?: EdictType;
  constant: boolean;
}
export interface EdictFunctionReference extends EdictFunction {
  label: string;
  signature: string;
  insert: string;
  detail: string;
}
export interface EdictPhrase {
  text: string;
  exact: boolean;
  children?: EdictPhrase[];
  join?: 'all' | 'any';
  notes?: string[];
}
