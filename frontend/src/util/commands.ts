import {
  KEY_MATERIAL_BASE64,
  ARBITRARY_AUTHORITY,
  MAX_KEY_GENERATION,
  OCI_DIGEST_PATTERN,
  OCI_PREFIX,
  OCI_WHITESPACE_PATTERN
} from '../constant/command.ts';
import { KEY_ID_PATTERN } from '../constant/ui.ts';
import type { AuthorityDraft, CommandDraft, KeyGenerationState, PreparedCommand } from '../model/command.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { FieldValues } from '../model/schema.ts';
import { commandFrom, fieldType, schemaFields, validateValue } from './schema.ts';
import { isRawNumber } from './json-number.ts';
import { object, parseJson, pretty, text } from './json.ts';

export function prepareCommand(draft: CommandDraft): PreparedCommand {
  if (!KEY_ID_PATTERN.test(draft.keyId) || draft.keyId.length > 255)
    throw new Error(
      'Use lowercase letters, numbers and hyphens, with an optional namespace separated by a colon. Keep the key ID within 255 characters.'
    );

  const body: JsonObject = { keyId: draft.keyId };

  if (draft.action === 'destroy') {
    const generation = Number(draft.generation);

    if (!Number.isSafeInteger(generation) || generation < 1 || generation > MAX_KEY_GENERATION)
      throw new Error('Enter the exact positive generation to delete.');

    body.generation = generation;
  } else if (draft.action === 'sign') {
    if (!draft.command) throw new Error('Complete the command fields before review.');

    body.command = object(parseJson(draft.command));
  } else {
    if (!draft.algorithm) throw new Error('Choose an algorithm.');

    body.algorithm = draft.algorithm;
    body.authorities = prepareAuthorities(draft.authorities);

    if (!['none', 'json'].includes(draft.policyChoice)) throw new Error('Choose the resulting policy explicitly.');

    if (draft.policyChoice === 'json') body.policy = object(parseJson(draft.policy));
  }

  return {
    path:
      draft.action === 'sign' ? '/v1/signatures' : draft.action === 'create' ? '/v1/keys' : `/v1/keys/${draft.action}`,
    body,
    ...(draft.action === 'create' ? {} : { idempotencyKey: crypto.randomUUID() })
  };
}

export function prepareAuthorities(rows: AuthorityDraft[]): string[] {
  if (rows.length === 0 || rows.length > 32) throw new Error('Add 1–32 authorities.');

  const seen = new Set<string>();

  return rows.map((row): string => {
    const id = row.id.trim();
    const oci = row.oci.trim();

    if (!id || id.length > 128) throw new Error('Enter an authority ID.');
    if (seen.has(id.toLowerCase())) throw new Error('Authority IDs must be unique.');

    seen.add(id.toLowerCase());

    if (id === ARBITRARY_AUTHORITY) {
      if (rows.length !== 1 || oci)
        throw new Error('The arbitrary authority must be used alone, without an OCI reference.');

      return id;
    }

    if (!oci || oci.length > 2048) throw new Error(`Enter the OCI reference for ${id}.`);

    validateAuthorityReference(oci);

    return oci;
  });
}

export function validateAuthorityReference(value: string): void {
  const target = value.slice(OCI_PREFIX.length);
  const separator = target.indexOf('@');
  const repository = target.slice(0, separator);

  if (!value.startsWith(OCI_PREFIX) || OCI_WHITESPACE_PATTERN.test(value))
    throw new Error('Use an OCI artifact reference pinned to a SHA-256 digest, without a tag.');
  if (!repository.includes('/') || repository.split('/').at(-1)!.includes(':'))
    throw new Error('Use an OCI artifact reference pinned to a SHA-256 digest, without a tag.');
  if (!OCI_DIGEST_PATTERN.test(target.slice(separator + 1)))
    throw new Error('Use an OCI artifact reference pinned to a SHA-256 digest, without a tag.');
}

export function prepareImport(draft: CommandDraft, material: string, assetOwner: string): JsonObject {
  const value64 = material.trim();

  if (!value64 || value64.length > 65536) throw new Error('Enter the private key as Base64.');
  if (!KEY_MATERIAL_BASE64.test(value64)) throw new Error('Enter the private key as Base64.');

  const { body } = prepareCommand({ ...draft, action: 'create' });

  return { ...body, value64, ...(assetOwner.trim() ? { assetOwner: assetOwner.trim() } : {}) };
}

export function prepareQuorum(thresholdInput: string, totalInput: string): JsonObject {
  const threshold = Number(thresholdInput);
  const total = Number(totalInput);

  if (!Number.isSafeInteger(threshold) || !Number.isSafeInteger(total))
    throw new Error('Choose between 2 and 255 peers, with at least 2 required and no more than the total.');
  if (threshold < 2 || total < threshold)
    throw new Error('Choose between 2 and 255 peers, with at least 2 required and no more than the total.');
  if (total > 255)
    throw new Error('Choose between 2 and 255 peers, with at least 2 required and no more than the total.');

  return { threshold, total };
}

export function commandFieldValues(schema: JsonObject, input: string): FieldValues {
  const command = object(parseJson(input));

  validateValue(schema, command);

  const values: FieldValues = {};

  for (const field of schemaFields(schema)) {
    let value: unknown = command;

    for (const name of field.path)
      value = value && typeof value === 'object' ? (value as Record<string, unknown>)[name] : undefined;

    if (value !== undefined)
      values[JSON.stringify(field.path)] = isRawNumber(value)
        ? value.rawJSON
        : ['string', 'number', 'integer', 'boolean'].includes(fieldType(field.schema)) && value !== null
          ? String(value)
          : pretty(value);
  }

  if (sortedJson(commandFrom(schema, values)) !== sortedJson(command))
    throw new Error('This command has fields the form cannot represent. Continue in the JSON editor to preserve them.');

  return values;
}

function sortedJson(value: unknown): string {
  return JSON.stringify(value, (_key, item: unknown) =>
    item && typeof item === 'object' && !Array.isArray(item) && !isRawNumber(item)
      ? Object.fromEntries(Object.entries(item).sort(([left], [right]) => left.localeCompare(right)))
      : item
  );
}

function currentInventoryItem(value: Json, keyId: string) {
  const inventory = object(object(value).inventory);

  if (!Array.isArray(inventory.items)) throw new Error('Keeper did not return the key settings.');

  const row = inventory.items.map(object).find((item) => item.logicalId === keyId);

  if (!row || row.hasActiveKey === false)
    throw new Error('This key no longer has an active generation. Refresh the key list.');
  if (row.tampered === true)
    throw new Error('The key metadata failed its integrity check. Review the key in Inventory before changing it.');

  const generation = row.currentGeneration;

  if (typeof generation !== 'number' || !Number.isSafeInteger(generation) || generation < 1 || generation > MAX_KEY_GENERATION)
    throw new Error('Keeper returned an invalid active generation.');

  return { inventory, row, generation };
}

export function currentKeyGeneration(value: Json, keyId: string): KeyGenerationState {
  const { inventory, row, generation } = currentInventoryItem(value, keyId);
  const threshold = inventory.threshold;

  return {
    generation,
    threshold: typeof threshold === 'number' && Number.isSafeInteger(threshold) && threshold >= 1 ? threshold : null,
    pending: row.lastPendingGeneration != null
  };
}

export function lastDeletableGeneration(active?: number, threshold?: number | null): number | undefined {
  if (!active || !Number.isSafeInteger(active)) return undefined;

  return Math.max(0, active - (threshold != null && threshold > 1 ? 2 : 1));
}

export function keyGenerationHistory(value: Json, keyId: string) {
  const page = object(value);
  const inventory = object(page.inventory);

  if (!Array.isArray(inventory.items)) throw new Error('Keeper did not return the generation history.');

  const generations = inventory.items.map(object).flatMap((row) => {
    const generation = row.currentGeneration;

    if (row.logicalId !== keyId || row.tampered !== false || row.hasActiveKey !== true) return [];
    if (row.status === 'DESTROYED' || row.status === 'UNKNOWN') return [];

    return typeof generation === 'number' && Number.isSafeInteger(generation) && generation >= 1 && generation <= MAX_KEY_GENERATION
      ? [generation] : [];
  });

  return { generations, nextCursor: text(page.nextCursor, '') };
}

export function currentKeySettings(value: Json, keyId: string) {
  const { row, generation } = currentInventoryItem(value, keyId);

  if (!Array.isArray(row.authorities)) throw new Error('Keeper did not return the signing authorities.');

  const authorities: AuthorityDraft[] = row.authorities.map((item) => {
    const authority = object(item);

    return { id: text(authority.id, ''), oci: text(authority.oci, '') };
  });

  prepareAuthorities(authorities);

  if (typeof row.algorithm !== 'string') throw new Error('Keeper returned incomplete key settings.');

  return {
    authorities,
    algorithm: row.algorithm,
    generation: String(generation),
    assetOwner: text(row.assetOwner, ''),
    policyChoice: row.policy == null ? 'none' : 'json',
    policy: row.policy == null ? '' : pretty(object(row.policy))
  };
}
