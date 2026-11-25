import { WEBAUTHN_BASE64URL } from '../constant/approval.ts';
import type { ApproverInvitation, CreatedApproverInvitation, EnrollmentAction } from '../model/approval.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import { approverNameProblem } from './approver-name.ts';
import { object, text } from './json.ts';

export function approverInvitation(value: Json): ApproverInvitation {
  const row = object(value);

  if (!text(row.invitationId, '') || !['PENDING', 'REGISTERED', 'EXPIRED'].includes(text(row.state, '')))
    throw new Error('The invitation could not be read.');

  for (const name of ['expiresAt', 'serverTime'])
    if (typeof row[name] !== 'string' || !Number.isFinite(Date.parse(row[name])))
      throw new Error('The invitation deadline could not be checked.');

  const invalidReason = row.reason !== undefined && row.reason !== null && typeof row.reason !== 'string';

  if (invalidReason) throw new Error('The invitation status could not be checked.');

  const invalidInvitationToken =
    row.token !== undefined &&
    (typeof row.token !== 'string' || row.token.length !== 43 || !WEBAUTHN_BASE64URL.test(row.token));

  if (invalidInvitationToken) throw new Error('The invitation link could not be read.');

  return {
    invitationId: text(row.invitationId),
    metadata: object(row.metadata),
    expiresAt: row.expiresAt as string,
    serverTime: row.serverTime as string,
    state: row.state as ApproverInvitation['state'],
    reason: typeof row.reason === 'string' ? row.reason : null,
    ...(row.token === undefined ? {} : { token: row.token as string })
  };
}

export function createdApproverInvitation(value: Json): CreatedApproverInvitation {
  const invitation = approverInvitation(value);

  if (!invitation.token) throw new Error('The invitation link is missing. Check Invitations before creating another.');

  return { ...invitation, token: invitation.token };
}

export function enrollmentAction(
  invitation: ApproverInvitation,
  hasCredential: boolean,
  now: number
): EnrollmentAction {
  if (invitation.state === 'REGISTERED') return 'DONE';
  if (hasCredential) return 'COMPLETE';
  if (invitation.reason === 'REGISTRATION_IN_PROGRESS') return 'CHECK';
  if (invitation.state === 'EXPIRED' || Date.parse(invitation.expiresAt) <= now) return 'EXPIRED';

  return invitation.state === 'PENDING' && invitation.reason === null ? 'REGISTER' : 'CHECK';
}

export function cleanMetadata(value: JsonObject): JsonObject {
  if (Object.values(value).some((item) => typeof item !== 'string')) throw new Error('Metadata values must be text.');

  const problem = 'displayName' in value ? approverNameProblem(text(value.displayName, '')) : null;

  if (problem) throw new Error(problem);

  return Object.fromEntries(Object.entries(value).filter(([, item]) => typeof item === 'string' && item.trim()));
}

export function metadataOf(row: JsonObject): JsonObject {
  return row.metadata && typeof row.metadata === 'object' && !Array.isArray(row.metadata) ? object(row.metadata) : {};
}

export function approverName(row: JsonObject): string {
  return text(metadataOf(row).displayName, text(row.id, 'Approver'));
}

export function credentialName(row: JsonObject): string {
  const credential = row.credential ? object(row.credential) : {};

  return credential.type === 'WEBAUTHN' ? 'Person · Passkey' : `Machine · ${text(credential.algorithm, 'Signing key')}`;
}
