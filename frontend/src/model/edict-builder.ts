import type { EdictDeclaration, EdictRule } from './edict.ts';

export interface EdictBuilderDetail {
  kind: string;
  declaration?: EdictDeclaration;
  rule?: EdictRule;
  effect?: 'allow' | 'deny' | 'require';
}

export type EdictConditionDraft =
  | { kind: 'comparison'; left: string; operator: string; right: string }
  | { kind: 'group'; join: 'and' | 'or'; items: EdictConditionDraft[] }
  | {
      kind: 'collection';
      collection: string;
      operation: 'all' | 'any';
      parameter: string;
      condition: EdictConditionDraft;
    }
  | { kind: 'expression'; source: string };

export interface EdictFieldDraft {
  name: string;
  type: string;
  defaultSource: string;
  jsonName?: string;
}
export interface EdictRuleDraft {
  effect: 'allow' | 'deny' | 'require';
  label: string;
  condition: EdictConditionDraft;
  unconditional: boolean;
  approvers: string[];
  threshold: string;
}
