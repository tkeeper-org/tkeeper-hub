export interface PolicyPreviewRule {
  id: string;
  outcome: 'allow' | 'deny';
  matched: boolean;
  conditions: boolean[];
}

export interface PolicyPreview {
  outcome: 'blocked' | 'approval' | 'allowed';
  reason: string;
  rules: PolicyPreviewRule[];
  groups: Array<{ rule: string; threshold: number; approvers: string[] }>;
}
