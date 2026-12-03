import { journalRequest, operationPayloadVisible } from './operation-privacy.ts';
import { MAX_PROOF_BYTES, MAX_PROOFS, OPERATION_STATES, UNSAFE_KEYS } from '../constant/ui.ts';
import { operationKind } from './operation.ts';
import type {
  Actor,
  Identity,
  IdentityPage,
  Json,
  JsonObject,
  Operation,
  OperationState,
  OperationSummary,
  OperationStats,
  OperationPolicy,
  OperationPage,
  OperationHistoryEvent
} from '../model/hub.ts';
import type { JsonParseContext } from '../model/json.ts';
import { exactNumber, isRawNumber } from './json-number.ts';

export function object(value: unknown): JsonObject {
  if (!value || typeof value !== 'object') throw new Error('The server returned an invalid response.');
  if (Array.isArray(value) || isRawNumber(value)) throw new Error('The server returned an invalid response.');

  return value as JsonObject;
}

export function text(value: unknown, fallback = '—'): string {
  return typeof value === 'string' ? value : fallback;
}

export function number(value: unknown, fallback = 0): number {
  return typeof value === 'number' && Number.isSafeInteger(value) ? value : fallback;
}

export function strings(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
}

export function parseJson(input: string, maxBytes = MAX_PROOF_BYTES): Json {
  if (new TextEncoder().encode(input).length > maxBytes) throw new Error('The file or text exceeds the size limit.');

  try {
    return JSON.parse(input, (key: string, value: Json, context?: JsonParseContext) => {
      if (UNSAFE_KEYS.has(key)) throw new Error('Invalid JSON field.');

      if (typeof value === 'number') {
        if (!context?.source) throw new Error('Update your browser to preserve JSON numbers.');

        return exactNumber(context.source, value);
      }

      return value;
    }) as Json;
  } catch (error) {
    if (error instanceof Error && !(error instanceof SyntaxError)) throw error;

    throw new Error('Enter valid JSON.');
  }
}

export function proofsFrom(input: string): JsonObject[] {
  const parsed = parseJson(input);
  const list = Array.isArray(parsed) ? parsed : object(parsed).proofs;

  if (!Array.isArray(list) || list.length === 0) throw new Error('Provide an array of 1–128 approval proofs.');
  if (list.length > MAX_PROOFS) throw new Error('Provide an array of 1–128 approval proofs.');

  return list.map(object);
}

export function identityPage(value: Json): IdentityPage {
  const envelope = object(value);

  if (envelope.isError === true) throw new Error(text(object(envelope.result).error, 'Keeper rejected the request.'));

  const page = object(envelope.result);

  if (!Array.isArray(page.items)) throw new Error('Keeper did not return a key list.');

  const items: Identity[] = page.items.map((item) => {
    const row = object(item);

    if (typeof row.keyId !== 'string' || typeof row.algorithm !== 'string') throw new Error('Invalid key data.');
    if (!Number.isSafeInteger(row.generation)) throw new Error('Invalid key data.');

    return {
      keyId: row.keyId,
      algorithm: row.algorithm,
      generation: number(row.generation),
      authorities: strings(row.authorities)
    };
  });

  return { items, nextCursor: typeof page.nextCursor === 'string' ? page.nextCursor : null };
}

export function operationSummary(value: Json): OperationSummary {
  const row = object(value);

  if (typeof row.operationId !== 'string' || typeof row.type !== 'string') throw new Error('Invalid operation data.');
  if (!OPERATION_STATES.includes(row.state as OperationState) || !Number.isSafeInteger(row.version))
    throw new Error('Invalid operation data.');

  for (const key of ['expiresAt', 'createdAt', 'updatedAt']) {
    if (typeof row[key] !== 'string' || !Number.isFinite(Date.parse(row[key])))
      throw new Error('Invalid operation timestamp.');
  }

  const invalidApprovalExpiry =
    row.approvalExpiresAt !== undefined &&
    row.approvalExpiresAt !== null &&
    (typeof row.approvalExpiresAt !== 'string' || !Number.isFinite(Date.parse(row.approvalExpiresAt)));

  if (invalidApprovalExpiry) throw new Error('Invalid approval deadline.');

  const invalidServerTime =
    row.serverTime !== undefined &&
    (typeof row.serverTime !== 'string' || !Number.isFinite(Date.parse(row.serverTime)));

  if (invalidServerTime) throw new Error('Invalid server timestamp.');

  return {
    ...(row.serverTime === undefined ? {} : { serverTime: row.serverTime as string }),
    operationId: row.operationId,
    type: row.type,
    state: row.state as OperationState,
    version: number(row.version),
    expiresAt: text(row.expiresAt),
    ...(row.approvalExpiresAt === undefined ? {} : { approvalExpiresAt: row.approvalExpiresAt as string | null }),
    createdAt: text(row.createdAt),
    updatedAt: text(row.updatedAt),
    responseStatus: typeof row.responseStatus === 'number' ? number(row.responseStatus) : null,
    errorCode: typeof row.errorCode === 'string' ? row.errorCode : null,
    owner:
      row.owner &&
      typeof row.owner === 'object' &&
      !Array.isArray(row.owner) &&
      typeof row.owner.subject === 'string' &&
      typeof row.owner.issuer === 'string'
        ? (row.owner as { issuer: string; subject: string })
        : null,
    keyId: typeof row.keyId === 'string' ? row.keyId : null,
    mode: typeof row.mode === 'string' ? row.mode : null,
    needsMyApproval: row.needsMyApproval === true,
    receivedByMe: row.receivedByMe === true,
    ...(typeof row.kind === 'string' ? { kind: row.kind } : {}),
    ...(row.codeCall === true ? { codeCall: true } : {})
  };
}

export function operation(value: Json): Operation {
  const row = object(value);

  if (!Array.isArray(row.requirements)) throw new Error('Invalid approval requirements.');

  const summary = operationSummary(value);
  const rawRequest = row.request && typeof row.request === 'object' && !Array.isArray(row.request)
    ? row.request : undefined;
  const approvalWorkflow = operationPayloadVisible({
    type: summary.type,
    approvalWorkflow: row.approvalWorkflow !== false
  });
  const responseHeaders: Record<string, string[]> = Object.create(null);
  const headers = row.responseHeaders;
  const hasResponseHeaders = headers && typeof headers === 'object' && !Array.isArray(headers);

  if (hasResponseHeaders) {
    for (const [key, value] of Object.entries(headers)) responseHeaders[key] = strings(value);
  }

  return {
    ...summary,
    request: approvalWorkflow ? object(row.request) : journalRequest(row.request),
    requirements: row.requirements,
    response: approvalWorkflow ? (row.response ?? null) : null,
    errorMessage: approvalWorkflow && typeof row.errorMessage === 'string' ? row.errorMessage : null,
    responseHeaders: approvalWorkflow ? responseHeaders : {},
    keeperOrigin: typeof row.keeperOrigin === 'string' ? row.keeperOrigin : null,
    approvalWorkflow,
    automaticExecution: row.automaticExecution === true,
    kind: summary.kind ?? operationKind(summary.type, rawRequest, summary.mode),
    signingPolicies: summary.type === 'dkg' ? signingPolicies(row.signingPolicies) : null,
    policyBaseline: summary.type === 'dkg' ? signingPolicyBaseline(row.policyBaseline) : null
  };
}

function signingPolicyBaseline(value: Json) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;

  const { generation } = value;
  const policies = signingPolicies(value.policies);

  if (typeof generation !== 'number' || !Number.isSafeInteger(generation) || generation < 1 || !policies) return null;

  return { generation, policies };
}

function signingPolicies(value: Json): OperationPolicy[] | null {
  if (!Array.isArray(value)) return null;

  return value.map((item) => {
    const policy = object(item);

    if (typeof policy.reference !== 'string' || !policy.reference) throw new Error('Invalid signing policy reference.');

    return {
      reference: policy.reference,
      id: typeof policy.id === 'string' ? policy.id : null,
      version: typeof policy.version === 'string' ? policy.version : null,
      ...(typeof policy.type === 'string' ? { type: policy.type } : {})
    };
  });
}

export function operationStats(value: Json): OperationStats {
  const { total, blocked, requiresReview } = object(value);

  for (const count of [total, blocked, requiresReview]) {
    if (typeof count !== 'number' || !Number.isSafeInteger(count) || count < 0) {
      throw new Error('Hub did not return operation totals.');
    }
  }

  return { total: total as number, blocked: blocked as number, requiresReview: requiresReview as number };
}

export function operationPage(value: Json): OperationPage {
  const row = object(value);

  if (!Array.isArray(row.items) || !Number.isSafeInteger(row.pendingCount))
    throw new Error('Hub did not return an operation page.');
  if (Number(row.pendingCount) < 0 || typeof row.approvalParticipant !== 'boolean')
    throw new Error('Hub did not return an operation page.');
  if (typeof row.canReadAll !== 'boolean') throw new Error('Hub did not return an operation page.');

  return {
    items: row.items.map(operationSummary),
    nextCursor: typeof row.nextCursor === 'string' ? row.nextCursor : null,
    pendingCount: Number(row.pendingCount),
    approvalParticipant: row.approvalParticipant,
    canReadAll: row.canReadAll
  };
}

export function operationHistory(value: Json): OperationHistoryEvent[] {
  if (!Array.isArray(value)) throw new Error('Hub did not return operation history.');

  return value.map((value) => {
    const row = object(value);

    if (typeof row.eventId !== 'string' || typeof row.operationId !== 'string')
      throw new Error('Invalid operation history.');
    if (!Number.isSafeInteger(row.version) || !OPERATION_STATES.includes(row.state as OperationState))
      throw new Error('Invalid operation history.');
    if (typeof row.occurredAt !== 'string' || !Number.isFinite(Date.parse(row.occurredAt)))
      throw new Error('Invalid operation history.');

    const actor =
      row.actor &&
      typeof row.actor === 'object' &&
      !Array.isArray(row.actor) &&
      typeof row.actor.subject === 'string' &&
      typeof row.actor.issuer === 'string'
        ? (row.actor as { issuer: string; subject: string })
        : null;

    return {
      eventId: row.eventId,
      operationId: row.operationId,
      version: Number(row.version),
      state: row.state as OperationState,
      occurredAt: row.occurredAt,
      eventType: typeof row.eventType === 'string' ? row.eventType : 'STATE_CHANGED',
      actor
    };
  });
}

export function actor(value: Json): Actor {
  const row = object(value);

  if (typeof row.issuer !== 'string' || !row.issuer) throw new Error('Hub did not verify this account.');
  if (typeof row.subject !== 'string' || !row.subject) throw new Error('Hub did not verify this account.');

  return {
    issuer: row.issuer,
    subject: row.subject,
    permissions: strings(row.permissions),
    ...(Array.isArray(row.limit) ? { limit: strings(row.limit) } : {}),
    ...(typeof row.displayName === 'string' && row.displayName ? { displayName: row.displayName } : {})
  };
}

export function pretty(value: unknown): string {
  return JSON.stringify(value, null, 2) ?? 'null';
}
