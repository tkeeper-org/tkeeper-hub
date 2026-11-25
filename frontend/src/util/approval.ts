import type { ApprovalStatus } from '../model/approval.ts';
import type { Json, OperationSummary } from '../model/hub.ts';
import { object, text } from './json.ts';

export function approvalStatus(value: Json): ApprovalStatus {
  const row = object(value);

  for (const key of ['canApprove', 'canExecute', 'canCancel', 'receivedByMe'])
    if (typeof row[key] !== 'boolean') throw new Error('Approval availability could not be checked.');

  if (row.canPrepare !== undefined && typeof row.canPrepare !== 'boolean')
    throw new Error('Approval availability could not be checked.');
  if (!Array.isArray(row.credentials) || !Array.isArray(row.requirements))
    throw new Error('Approval availability could not be checked.');
  if (typeof row.serverTime !== 'string' || !Number.isFinite(Date.parse(row.serverTime)))
    throw new Error('The server time could not be checked.');

  const invalidApprovalExpiry =
    row.approvalExpiresAt !== null &&
    (typeof row.approvalExpiresAt !== 'string' || !Number.isFinite(Date.parse(row.approvalExpiresAt)));

  if (invalidApprovalExpiry) throw new Error('The approval deadline could not be checked.');

  return {
    canApprove: row.canApprove === true,
    canExecute: row.canExecute === true,
    canCancel: row.canCancel === true,
    canPrepare: row.canPrepare === true,
    receivedByMe: row.receivedByMe === true,
    reason: typeof row.reason === 'string' ? row.reason : null,
    approvalExpiresAt: row.approvalExpiresAt as string | null,
    serverTime: row.serverTime,
    credentials: row.credentials.map((value) => {
      const credential = object(value);

      if (!text(credential.ref, '') || !text(credential.fingerprint, ''))
        throw new Error('Invalid approval credential.');

      return {
        ref: text(credential.ref),
        fingerprint: text(credential.fingerprint),
        displayName: text(credential.displayName, 'Your passkey')
      };
    }),
    requirements: row.requirements.map(object)
  };
}

export function distinctApprovalRequirements(requirements: Json[]): Json[] {
  const seen = new Set<string>();

  return requirements.filter((value) => {
    const group = approvalGroupIdentity(value);

    if (group === null) return true;
    if (seen.has(group)) return false;

    seen.add(group);

    return true;
  });
}

function approvalGroupIdentity(value: Json): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const { threshold, total, received, approvers } = value;

  if (!Array.isArray(approvers) || !approvers.length) return null;
  if (!approvers.every(hasApprovalIdentity)) return null;

  return JSON.stringify([threshold, total, received, approvers.map((person) => JSON.stringify(person)).sort()]);
}

function hasApprovalIdentity(person: Json): boolean {
  if (!person || typeof person !== 'object' || Array.isArray(person)) return false;

  const { key, ref, fingerprint } = person;
  const hasKey = !!key && typeof key === 'object' && !Array.isArray(key) && Object.keys(key).length > 0;

  return hasKey || !!text(ref, '') || !!text(fingerprint, '');
}

export function approvalWindowDeadline(
  operation: Pick<OperationSummary, 'expiresAt' | 'approvalExpiresAt'>,
  status?: Pick<ApprovalStatus, 'approvalExpiresAt'>
): number | null {
  const deadlines = [operation.approvalExpiresAt, status?.approvalExpiresAt]
    .filter((value): value is string => Boolean(value))
    .map((value) => Date.parse(value));

  return deadlines.length ? Math.min(Date.parse(operation.expiresAt), ...deadlines) : null;
}

export function remainingApprovalTime(deadline: number, now: number): string {
  const seconds = Math.max(0, Math.ceil((deadline - now) / 1000));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = String(seconds % 60).padStart(2, '0');

  return hours ? `${hours}:${String(minutes).padStart(2, '0')}:${rest}` : `${minutes}:${rest}`;
}
