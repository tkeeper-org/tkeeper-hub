import type { JsonObject } from './hub.ts';
import type { PolicyIssue } from './policy.ts';

export interface ParsedPolicyDocument {
  document: JsonObject | null;
  issues: PolicyIssue[];
}
export interface PolicyExpressionExplanation {
  source: string;
  text: string | null;
  notes?: string[];
}
export interface PolicyApprovalExplanation {
  threshold: number;
  approvers: string[];
  valid: boolean;
}
export interface PolicyRuleExplanation {
  id: string;
  effect: 'allow' | 'deny';
  index: number;
  where: PolicyExpressionExplanation[];
  unless: PolicyExpressionExplanation[];
  approvals: PolicyApprovalExplanation | null;
  unconditional: boolean;
}
export interface PolicyExplanationModel {
  title: string;
  type: string;
  version: string;
  fallback: string;
  fallbackApprovals: PolicyApprovalExplanation | null;
  allow: PolicyRuleExplanation[];
  deny: PolicyRuleExplanation[];
  warnings: string[];
  approverCount: number;
  untranslatedCount: number;
}
