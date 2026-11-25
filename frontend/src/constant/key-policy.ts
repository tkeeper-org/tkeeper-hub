export const MAX_KEY_APPROVERS = 256;
export const APPROVER_REFERENCE = /^[A-Za-z0-9][A-Za-z0-9._-]{0,127}@sha256:[a-f0-9]{64}$/;
export const KEY_POLICY_FIELDS = new Set(['apply', 'process', 'fourEye', 'allowHistoricalProcess']);
export const EXPIRY_FIELDS = new Set(['unit', 'notAfter']);
export const FOUR_EYE_FIELDS = new Set(['m', 'n', 'keys', 'mode']);
