import type { Json, JsonObject, Operation } from '../model/hub.ts';

export function operationPayloadVisible(value: Pick<Operation, 'type' | 'approvalWorkflow'>): boolean {
  return value.approvalWorkflow !== false && ['dkg', 'sign', 'destroy'].includes(value.type.toLowerCase());
}

export function journalRequest(value: Json): JsonObject {
  if (!value || typeof value !== 'object') return {};
  if (Array.isArray(value)) return {};

  return Object.fromEntries(
    Object.entries(value).filter(
      ([name, field]) =>
        ['keyId', 'generation', 'mode', 'algorithm'].includes(name) && (field === null || typeof field !== 'object')
    )
  );
}
