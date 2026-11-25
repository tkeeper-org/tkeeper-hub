import { setEdictVersion } from './edict-document.ts';
import { isScalar, parseDocument } from 'yaml';
import { INTEGER_POLICY_VERSION } from '../constant/policy-lifecycle.ts';
import type { Hub, Json, JsonObject } from '../model/hub.ts';
import type { PolicyContext, PolicyKeyUsage } from '../model/policy-lifecycle.ts';
import type { PolicySource, PolicyVersion } from '../model/policy.ts';
import { object, text } from './json.ts';
import { policyPage, policyVersion } from './policy.ts';
import { parsePolicyDocument, policyObject } from './policy-document.ts';

export function nextPolicyVersion(versions: PolicyVersion[], current: string): string {
  const integers = [current, ...versions.map((version) => version.version)]
    .filter((value) => INTEGER_POLICY_VERSION.test(value))
    .map((value) => BigInt(value));
  const highest = integers.reduce((max, value) => (value > max ? value : max), BigInt(versions.length));

  return String(highest + 1n);
}

export function withPolicyVersion(input: PolicySource, version: string): PolicySource {
  if (!version.trim()) throw new Error('Enter a version.');
  if (input.format === 'EDICT') return { source: setEdictVersion(input.source, version), format: 'EDICT' };

  const checked = parsePolicyDocument(input.source, input.format);

  if (!checked.document) throw new Error('Correct the document before creating another version.');

  const parsed = parseDocument(input.source, { schema: input.format === 'JSON' ? 'json' : 'core' });
  const node = parsed.get('version', true);

  if (!isScalar(node) || !node.range) throw new Error('Add a version field in Source before continuing.');

  return {
    source: input.source.slice(0, node.range[0]) + JSON.stringify(version) + input.source.slice(node.range[1]),
    format: input.format
  };
}

export function policyKeyUsage(items: JsonObject[], id: string, versions: PolicyVersion[]): PolicyKeyUsage[] {
  const usage: PolicyKeyUsage[] = [];

  for (const row of items) {
    if (row.hasActiveKey === false) continue;
    if (!Array.isArray(row.authorities)) throw new Error('The inventory did not include signing policy references.');
    if (
      row.authorities.some(
        (value) => !value || typeof value !== 'object' || Array.isArray(value) || typeof value.id !== 'string'
      )
    )
      throw new Error('The inventory did not include complete signing policy references.');

    const authority = row.authorities.map(policyObject).find((value) => value.id === id);

    if (!authority) continue;
    if (typeof row.logicalId !== 'string' || !Number.isSafeInteger(row.currentGeneration))
      throw new Error('The inventory did not identify a current key generation.');

    const oci = typeof authority.oci === 'string' ? authority.oci : null;
    const release = versions.find(
      (version) => version.state === 'PUBLISHED' && version.id === id && version.oci === oci
    );

    usage.push({
      keyId: row.logicalId,
      generation: Number(row.currentGeneration),
      oci,
      version: release?.version ?? null
    });
  }

  return usage;
}

async function pages<T>(
  hub: Hub,
  path: string,
  cursorName: string,
  decode: (body: Json) => { items: T[]; nextCursor: string | null },
  signal: AbortSignal
): Promise<T[]> {
  const items: T[] = [];
  const seen = new Set<string>();
  let cursor: string | null = null;

  do {
    const result = await hub.request(path + (cursor ? `&${cursorName}=${encodeURIComponent(cursor)}` : ''), { signal });

    const page = decode(result.body);

    items.push(...page.items);
    cursor = page.nextCursor;

    if (cursor && seen.has(cursor))
      throw new Error('A repeated page prevented checking every current key. Refresh to try again.');

    if (cursor) seen.add(cursor);
  } while (cursor && !signal.aborted);

  return items;
}

export async function loadPolicyContext(
  hub: Hub,
  id: string,
  signal: AbortSignal,
  readInventory = true
): Promise<PolicyContext> {
  const [versions, inventory] = await Promise.allSettled([
    pages(
      hub,
      `/v1/policies/versions?id=${encodeURIComponent(id)}&limit=100`,
      'cursor',
      policyPage(policyVersion),
      signal
    ),
    readInventory
      ? pages(
          hub,
          '/v1/compliance/inventory?historical=false&limit=100',
          'lastSeen',
          (value) => {
            const page = object(value);
            const inventory = object(page.inventory);

            if (!Array.isArray(inventory.items)) throw new Error('The current key inventory could not be read.');

            const nextCursor = text(page.nextCursor, '') || null;

            if (page.hasMore === true && !nextCursor)
              throw new Error('The inventory response is incomplete. Refresh before relying on key usage.');

            return { items: inventory.items.map(object), nextCursor };
          },
          signal
        )
      : Promise.resolve(null)
  ]);

  if (versions.status === 'rejected') throw versions.reason;
  if (inventory.status === 'fulfilled' && inventory.value === null)
    return { versions: versions.value, keys: null, usageError: null };
  if (inventory.status === 'rejected')
    return {
      versions: versions.value,
      keys: null,
      usageError:
        inventory.reason instanceof Error ? inventory.reason : new Error('Current key usage could not be checked.')
    };

  try {
    return {
      versions: versions.value,
      keys: policyKeyUsage(inventory.value ?? [], id, versions.value),
      usageError: null
    };
  } catch (failure) {
    return {
      versions: versions.value,
      keys: null,
      usageError: failure instanceof Error ? failure : new Error('The current key inventory could not be read.')
    };
  }
}

export function publishedVersionFor(versions: PolicyVersion[], version: string): PolicyVersion | null {
  return versions.find((item) => item.state === 'PUBLISHED' && item.version === version) ?? null;
}

export function latestPublishedVersion(versions: PolicyVersion[]): PolicyVersion | null {
  return versions.reduce<PolicyVersion | null>(
    (latest, item) =>
      item.state === 'PUBLISHED' &&
      (!latest || Date.parse(item.publishedAt ?? item.createdAt) > Date.parse(latest.publishedAt ?? latest.createdAt))
        ? item
        : latest,
    null
  );
}
