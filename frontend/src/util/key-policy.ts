import {
  APPROVER_REFERENCE,
  EXPIRY_FIELDS,
  FOUR_EYE_FIELDS,
  KEY_POLICY_FIELDS,
  MAX_KEY_APPROVERS
} from '../constant/key-policy.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { KeyPolicyDraft, KeyPolicyRead } from '../model/key-policy.ts';
import { object, parseJson } from './json.ts';

function dateInput(value: Json | undefined): string {
  if (value == null) return '';

  const expiry = object(value);

  if (
    Object.keys(expiry).some((key) => !EXPIRY_FIELDS.has(key)) ||
    !['SECONDS', 'MILLISECONDS'].includes(String(expiry.unit))
  )
    throw new Error('This expiration format needs the JSON editor.');
  if (expiry.notAfter == null) return '';
  if (!Number.isSafeInteger(expiry.notAfter))
    throw new Error('This expiration cannot be represented exactly in the date field.');

  const milliseconds = Number(expiry.notAfter) * (expiry.unit === 'SECONDS' ? 1000 : 1);
  const date = new Date(milliseconds);

  if (!Number.isSafeInteger(milliseconds) || !Number.isFinite(date.getTime()))
    throw new Error('This expiration is outside the date field range.');

  return new Date(milliseconds - date.getTimezoneOffset() * 60000).toISOString().slice(0, -1);
}

export function readKeyPolicy(input: string): KeyPolicyRead {
  try {
    const original = input.trim() ? object(parseJson(input)) : {};

    if (Object.keys(original).some((key) => !KEY_POLICY_FIELDS.has(key)))
      throw new Error('This policy contains additional settings. Use JSON to preserve them.');
    if (original.allowHistoricalProcess !== undefined && typeof original.allowHistoricalProcess !== 'boolean')
      throw new Error('The historical processing setting needs a boolean value.');

    const applyDate = dateInput(original.apply);
    const processDate = dateInput(original.process);
    const group = original.fourEye == null ? null : object(original.fourEye);
    const invalidFourEyeShape =
      group &&
      (Object.keys(group).some((key) => !FOUR_EYE_FIELDS.has(key)) ||
        !['STRICT', 'LENIENT'].includes(String(group.mode ?? 'STRICT')) ||
        !Array.isArray(group.keys));

    if (invalidFourEyeShape) throw new Error('This approval group needs the JSON editor.');

    const keys = group ? (group.keys as Json[]).map(object) : [];

    if (
      keys.some((key) => !('ref' in key) && (typeof key.algorithm !== 'string' || typeof key.publicKey64 !== 'string'))
    )
      throw new Error('This external credential needs the JSON editor.');

    const invalidFourEyeThreshold = group && (!Number.isSafeInteger(group.m) || group.n !== keys.length);

    if (invalidFourEyeThreshold) throw new Error('Review the approval count and group size in JSON.');

    return {
      reason: null,
      draft: {
        original,
        applyEnabled: Boolean(applyDate),
        applyDate,
        processEnabled: Boolean(processDate),
        processDate,
        allowHistoricalProcess: original.allowHistoricalProcess !== false,
        approvalsEnabled: group !== null,
        threshold: String(group?.m ?? 1),
        mode: group?.mode === 'LENIENT' ? 'LENIENT' : 'STRICT',
        keys
      }
    };
  } catch (failure) {
    return { draft: null, reason: failure instanceof Error ? failure.message : 'Use JSON to edit this policy.' };
  }
}

function expiryFrom(enabled: boolean, input: string, now: number): JsonObject | undefined {
  if (!enabled) return undefined;

  const date = new Date(input);
  const milliseconds = date.getTime();

  if (!input || !Number.isFinite(milliseconds))
    throw new Error('Choose a valid date and time for each enabled expiration.');
  if (milliseconds <= now) throw new Error('Expiration dates must be in the future.');

  return milliseconds % 1000 === 0
    ? { unit: 'SECONDS', notAfter: milliseconds / 1000 }
    : { unit: 'MILLISECONDS', notAfter: milliseconds };
}

export function writeKeyPolicy(draft: KeyPolicyDraft, now = Date.now()): JsonObject {
  const result: JsonObject = { ...draft.original };
  const apply = expiryFrom(draft.applyEnabled, draft.applyDate, now);
  const process = expiryFrom(draft.processEnabled, draft.processDate, now);

  if (apply && process) {
    const seconds = (expiry: JsonObject) => Number(expiry.notAfter) / (expiry.unit === 'MILLISECONDS' ? 1000 : 1);

    if (Math.floor(seconds(process)) <= Math.floor(seconds(apply)))
      throw new Error('The processing deadline must be later than the deadline for new actions.');
  }

  for (const [key, enabled, input, expiry] of [
    ['apply', draft.applyEnabled, draft.applyDate, apply],
    ['process', draft.processEnabled, draft.processDate, process]
  ] as const) {
    const previous = dateInput(draft.original[key]);
    const unchangedPolicy = enabled === Boolean(previous) && (!enabled || input === previous);

    if (unchangedPolicy) continue;

    if (expiry) result[key] = expiry;
    else delete result[key];
  }

  if (Object.hasOwn(result, 'allowHistoricalProcess') || draft.allowHistoricalProcess !== true)
    result.allowHistoricalProcess = draft.allowHistoricalProcess;
  if (!draft.approvalsEnabled) delete result.fourEye;
  else {
    const threshold = Number(draft.threshold);

    if (!Number.isSafeInteger(threshold) || threshold < 1)
      throw new Error(`Choose 1–${MAX_KEY_APPROVERS} approvers and a required count no larger than the group.`);
    if (threshold > draft.keys.length || draft.keys.length > MAX_KEY_APPROVERS)
      throw new Error(`Choose 1–${MAX_KEY_APPROVERS} approvers and a required count no larger than the group.`);

    const references = draft.keys.filter((key) => typeof key.ref === 'string').map((key) => String(key.ref));

    if (references.some((reference) => !APPROVER_REFERENCE.test(reference)))
      throw new Error('Use a complete registered approver reference, including its SHA-256 fingerprint.');
    if (
      new Set(
        draft.keys.map((key) =>
          typeof key.ref === 'string' ? `ref:${key.ref}` : `${String(key.algorithm)}:${String(key.publicKey64)}`
        )
      ).size !== draft.keys.length
    )
      throw new Error('Each approver must appear only once.');

    for (const key of draft.keys) {
      if ('ref' in key && Object.keys(key).length !== 1)
        throw new Error('A registered approver reference cannot include inline key fields.');

      const invalidInlineApprover =
        !('ref' in key) && (typeof key.algorithm !== 'string' || typeof key.publicKey64 !== 'string');

      if (invalidInlineApprover) throw new Error('Review the external verification key in the JSON editor.');
    }

    result.fourEye = { m: threshold, n: draft.keys.length, mode: draft.mode, keys: draft.keys };
  }

  return result;
}
