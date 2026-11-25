export const REVIEW_VIEWS = [
  { id: 'overview', label: 'Overview' },
  { id: 'activity', label: 'Activity' },
  { id: 'data', label: 'Data' }
] as const;

export const REQUEST_REVIEW_VIEWS = [
  { id: 'overview', label: 'Review' },
  REVIEW_VIEWS[2]
] as const;

export const RESULT_VIEWS = [
  { id: 'overview', label: 'Result' },
  REVIEW_VIEWS[2]
] as const;

export const POLICY_READER_VIEWS = [
  { id: 'rules', label: 'Rules' },
  { id: 'reference', label: 'Reference' }
] as const;

export const REQUEST_SUMMARY_HIDDEN = new Set(['approvals', 'policy', 'command', 'authorities', 'value64', 'mode']);
export const COMMAND_SUMMARY_HIDDEN = new Set(['type', 'authorityId']);
export const COMMAND_SUMMARY_WRAPPERS = new Set(['artifact', 'typed', 'payload']);

export const MAX_COMMAND_SUMMARY_ROWS = 32;
export const MAX_COMMAND_SUMMARY_DEPTH = 4;

export const TASK_DECISION_MESSAGES: Readonly<Record<string, string>> = {
  DENY: 'This request would be blocked.',
  REQUIRES_APPROVAL: 'This request would need approval.',
  ALLOW: 'This request would pass the signing policies.',
  UNAVAILABLE: 'This request could not be checked.'
};

export const TASK_OUTPUT_LABELS = {
  signature64: 'Signature',
  data64: 'Public key',
  transaction64: 'Signed transaction'
};
