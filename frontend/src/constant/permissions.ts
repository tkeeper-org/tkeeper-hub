export const POLICY_WRITE_REASON = 'You don’t have permission to create, edit or publish authorities.';
export const APPROVAL_REASON = 'Your account has no approval requests.';

export function permissionReason(allowed: boolean | undefined, action: string): string | undefined {
  return allowed === undefined
    ? 'Available actions are being checked.'
    : allowed
      ? undefined
      : `You don’t have permission to ${action}.`;
}
