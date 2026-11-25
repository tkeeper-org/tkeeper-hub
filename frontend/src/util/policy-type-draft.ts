import { createEdict } from './edict-document.ts';
import { EDICT_INTENTS } from '../constant/edict.ts';
import { VERDICT_AUTHORITY_TYPES } from '../constant/verdict-catalog.ts';
import type { JsonObject } from '../model/hub.ts';
import type { PolicySource } from '../model/policy.ts';
import type { PolicyTypeDraftCache } from '../model/policy-type-draft.ts';
import { policyObject } from './policy-document.ts';

export function newAuthoritySource(authorityTypes: readonly string[]): PolicySource | null {
  const selected = authorityTypes.includes('custom')
    ? 'custom'
    : EDICT_INTENTS.find((type) => authorityTypes.includes(type.id))?.id;

  if (!selected) return null;

  return { source: createEdict(selected), format: 'EDICT' };
}

export function switchPolicyType(document: JsonObject, nextType: string, drafts: PolicyTypeDraftCache): JsonObject {
  const selected = VERDICT_AUTHORITY_TYPES.find((item) => item.id === nextType);

  if (!selected) throw new Error('Choose a supported request type.');
  if (document.type === nextType) return document;

  if (typeof document.type === 'string') drafts.set(document.type, structuredClone(document));

  const cached = drafts.get(nextType);
  const policy = policyObject(document.policy);

  return {
    ...document,
    type: nextType,
    config: structuredClone(cached?.config ?? selected.starter ?? {}),
    policy: cached?.policy
      ? structuredClone(cached.policy)
      : { id: typeof policy.id === 'string' ? policy.id : 'request-rules', fallback: 'DENY', allow: [], deny: [] }
  };
}
