export const ALERT_EVENT_LABELS: Readonly<Record<string, string>> = {
  APPROVAL_REQUIRED: 'Approval required',
  FAILED: 'Failed or outcome unknown',
  EXPIRED: 'Expired'
};

export const INTEGRATION_ERROR_CODES = new Set([
  'INVALID_INTEGRATION_SETTINGS',
  'INTEGRATION_CONFLICT',
  'INTEGRATION_NOT_EDITABLE',
  'INTEGRATION_NOT_CONFIGURED'
]);

export const TEST_FAILURE_HINTS: Readonly<Record<string, string>> = {
  connection_failed: 'Hub couldn’t connect. Check outbound access from the Hub backend.',
  timeout: 'There was no answer in time. Check outbound access from the Hub backend.',
  rate_limited: 'Too many messages were sent. Try again in a minute.'
};
