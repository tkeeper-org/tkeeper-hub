import { OCI_REFERENCE_DIGEST } from '../constant/command.ts';
import { POLICY_ID } from '../constant/policy.ts';
import type { AssignedKey, KeyAuthorityReference } from '../model/key-authority.ts';
import type { Json } from '../model/hub.ts';
import { object } from './json.ts';
import { policyIdentity, registryPolicy } from './policy.ts';

export function assignedKey(value: Json, keyId: string): AssignedKey | null {
  const inventory = object(object(value).inventory);

  if (!Array.isArray(inventory.items) || inventory.items.length > 1)
    throw new Error('The key’s assigned authorities could not be checked.');
  if (!inventory.items.length) return null;

  const row = object(inventory.items[0]);

  if (row.logicalId !== keyId || row.hasActiveKey !== true)
    throw new Error('The key’s assigned authorities could not be checked.');
  if (row.tampered !== false) throw new Error('The key metadata failed its integrity check.');
  if (typeof row.currentGeneration !== 'number' || !Number.isSafeInteger(row.currentGeneration))
    throw new Error('The key’s assigned authorities could not be checked.');
  if (row.currentGeneration < 1 || !Array.isArray(row.authorities))
    throw new Error('The key’s assigned authorities could not be checked.');

  const authorities = row.authorities.map((value) => {
    const authority = object(value);

    if (typeof authority.id !== 'string' || authority.id.length > 255)
      throw new Error('The key has an invalid authority ID.');
    if (!POLICY_ID.test(authority.id)) throw new Error('The key has an invalid authority ID.');
    if (authority.id === 'arbitrary' ? authority.oci != null : typeof authority.oci !== 'string')
      throw new Error('The key has an invalid authority reference.');

    const result = { id: authority.id, oci: typeof authority.oci === 'string' ? authority.oci : null };

    if (result.oci) authorityDigest(result.oci);

    return result;
  });

  if (new Set(authorities.map((authority) => authority.id)).size !== authorities.length)
    throw new Error('The key has conflicting authorities.');
  if (authorities.length > 1 && authorities.some((authority) => authority.id === 'arbitrary'))
    throw new Error('The key has conflicting authorities.');

  return { keyId, generation: row.currentGeneration, authorities };
}

export function authorityDigest(reference: string): string {
  const url = new URL(reference);
  const digest = url.pathname.match(OCI_REFERENCE_DIGEST)?.groups?.digest;

  if (url.protocol !== 'oci:' || !url.hostname)
    throw new Error('The authority reference must be pinned to a SHA-256 digest.');
  if (url.username || url.password) throw new Error('The authority reference must be pinned to a SHA-256 digest.');
  if (url.search || url.hash) throw new Error('The authority reference must be pinned to a SHA-256 digest.');
  if (!digest) throw new Error('The authority reference must be pinned to a SHA-256 digest.');

  return digest;
}

export function assignedAuthoritySource(value: Json, expected: KeyAuthorityReference) {
  if (!expected.oci) throw new Error('The key has no policy reference.');

  return pinnedAuthoritySource(value, expected.oci, expected.id);
}

export function pinnedAuthoritySource(value: Json, reference: string, id?: string | null, version?: string | null) {
  const published = registryPolicy(value);

  if (published.oci !== reference || published.digest !== authorityDigest(reference))
    throw new Error('The returned rules do not match this policy reference.');

  const identity = policyIdentity(published.source.source, published.source.format);

  if ((id && identity.id !== id) || (version && identity.version !== version))
    throw new Error('The returned rules do not match this policy version.');

  return published.source;
}
