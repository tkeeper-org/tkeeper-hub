import { parseDocument } from 'yaml';
import {
  AUDIT_CONCURRENCY,
  AUDIT_REQUEST_BYTES,
  AUDIT_REQUEST_RECORDS,
  MAX_AUDIT_BYTES,
  MAX_AUDIT_RECORDS
} from '../constant/audit.ts';
import { BUILDER_BASE64 as AUDIT_BASE64 } from '../constant/policy-builder.ts';
import type { AuditGroup, AuditRecord, AuditResult, AuditVerificationOptions } from '../model/audit.ts';
import type { Hub, Json } from '../model/hub.ts';
import type { KeeperPeer } from '../model/system.ts';
import { PeerHub } from '../service/PeerHub.ts';
import { object, parseJson, text } from './json.ts';

function parseAuditJson(input: string): Json {
  const value = parseJson(input, MAX_AUDIT_BYTES);
  const document = parseDocument(input.trim(), { schema: 'json', strict: true, uniqueKeys: true });

  if (document.errors.length) throw new Error('Audit JSON must not contain duplicate fields.');

  return value;
}

export function parseAuditRecords(input: string): AuditRecord[] {
  if (new TextEncoder().encode(input).length > MAX_AUDIT_BYTES)
    throw new Error('Choose an audit file smaller than 20 MB.');

  let parsed: Json;

  try {
    parsed = parseAuditJson(input);
  } catch (failure) {
    try {
      parsed = input
        .split('\n')
        .filter((line) => line.trim())
        .map(parseAuditJson);
    } catch {
      throw failure;
    }
  }

  const values = Array.isArray(parsed)
    ? parsed
    : parsed && typeof parsed === 'object' && 'logs' in parsed
      ? parsed.logs
      : [parsed];

  if (!Array.isArray(values) || !values.length) throw new Error('Provide between 1 and 25,000 signed audit records.');

  if (values.length > MAX_AUDIT_RECORDS) throw new Error('Provide between 1 and 25,000 signed audit records.');

  const records = values.map((value) => {
    if (!value || typeof value !== 'object') {
      throw new Error('Each record must contain a signed event and a Base64 signature.');
    }

    if (Array.isArray(value) || !value.event) {
      throw new Error('Each record must contain a signed event and a Base64 signature.');
    }

    if (typeof value.event !== 'object' || Array.isArray(value.event)) {
      throw new Error('Each record must contain a signed event and a Base64 signature.');
    }

    const line = object(value);
    const event = object(line.event);
    const id = text(event.id, '');

    if (!id.trim() || id.length > 255) throw new Error('Each record needs an event ID of 1–255 characters.');

    const { peerId, integrityKeyVersion, timestamp } = event;

    if (!validInteger(peerId, 1, 255)) {
      throw new Error(`Record ${id} needs a Keeper peer ID between 1 and 255.`);
    }

    if (!validInteger(integrityKeyVersion, 0, 2_147_483_647)) {
      throw new Error(`Record ${id} needs an integrity key version between 0 and 2147483647.`);
    }

    if (!validInteger(timestamp, 0, Number.MAX_SAFE_INTEGER)) {
      throw new Error(`Record ${id} needs an event name and timestamp.`);
    }

    if (!text(event.event, '').trim()) throw new Error(`Record ${id} needs an event name and timestamp.`);

    const signature = text(line.signature, '');

    try {
      if (!AUDIT_BASE64.test(signature) || !atob(signature).length) throw new Error();
    } catch {
      throw new Error(`Record ${id} needs a Base64 signature.`);
    }

    return {
      id,
      peerId,
      keyVersion: integrityKeyVersion,
      timestamp,
      event: text(event.event),
      line
    };
  });

  if (new Set(records.map((record) => record.id)).size !== records.length)
    throw new Error('Audit records must have unique event IDs.');

  return records;
}

export function groupAuditRecords(records: AuditRecord[], peers: KeeperPeer[]): AuditGroup[] {
  if (!records.length) throw new Error('Provide at least one signed audit record.');
  if (new Set(peers.map((peer) => peer.id)).size !== peers.length)
    throw new Error('Configured peers must use distinct request routes. Review the peers in System.');

  const groups = new Map<string, AuditGroup>();

  for (const record of records) {
    const matches = peers.filter((peer) => (peer.keeperId ?? Number(peer.id)) === record.peerId);

    if (matches.length !== 1)
      throw new Error(
        matches.length
          ? `Keeper ID ${record.peerId} belongs to multiple configured peers. Choose distinct Keeper identities in System.`
          : `No peer is configured for Keeper ID ${record.peerId}. Check this record’s origin and the peers in System.`
      );

    const peer = matches[0];

    if (peer.managed !== true || !peer.id.trim())
      throw new Error(
        `Hub has no request route to ${peer.name}. This record must be verified by Keeper ${record.peerId}.`
      );

    const group = groups.get(peer.id) ?? { peer, records: [] };

    group.records.push(record);
    groups.set(peer.id, group);
  }

  return [...groups.values()];
}

export function auditRequestChunks(groups: AuditGroup[]): AuditGroup[] {
  const chunks: AuditGroup[] = [];

  for (const group of groups) {
    let records: AuditRecord[] = [];
    let bytes = 0;

    for (const record of group.records) {
      const size = new TextEncoder().encode(JSON.stringify(record.line)).length;

      if (size > AUDIT_REQUEST_BYTES)
        throw new Error(`Record ${record.id} is larger than the 2 MB verification request limit.`);

      const batchBytes = 11 + bytes + size + records.length;
      const batchLimitReached =
        records.length && (records.length === AUDIT_REQUEST_RECORDS || batchBytes > AUDIT_REQUEST_BYTES);

      if (batchLimitReached) {
        chunks.push({ peer: group.peer, records });
        records = [];
        bytes = 0;
      }

      records.push(record);
      bytes += size;
    }

    if (records.length) chunks.push({ peer: group.peer, records });
  }

  return chunks;
}

export async function verifyAuditGroups(
  hub: Hub,
  groups: AuditGroup[],
  options: AuditVerificationOptions = {}
): Promise<AuditResult[]> {
  validateAuditGroups(groups);

  const chunks = auditRequestChunks(groups);
  const results: AuditResult[][] = [];
  const total = groups.reduce((count, group) => count + group.records.length, 0);

  let next = 0;
  let completed = 0;
  let requestsCompleted = 0;

  options.onProgress?.({ completed, total, requestsCompleted, totalRequests: chunks.length }, []);

  async function run() {
    while (next < chunks.length && !options.signal?.aborted) {
      const index = next++;

      const rows = await verifyAuditChunk(hub, chunks[index]);

      results[index] = rows;
      completed += rows.length;
      requestsCompleted++;
      options.onProgress?.({ completed, total, requestsCompleted, totalRequests: chunks.length }, rows);
    }
  }

  await Promise.all(Array.from({ length: Math.min(AUDIT_CONCURRENCY, chunks.length) }, run));

  return results.flat();
}

function validInteger(value: Json, min: number, max: number): value is number {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) return false;

  return value >= min && value <= max;
}

async function verifyAuditChunk(hub: Hub, group: AuditGroup): Promise<AuditResult[]> {
  try {
    const scoped = new PeerHub(hub, group.peer);
    const batch = group.records.length > 1;

    const result = await scoped.request(`/v1/compliance/audit/${batch ? 'verify-batch' : 'verify'}`, {
      method: 'POST',
      body: batch ? { logs: group.records.map((record) => record.line) } : group.records[0].line
    });

    if (result.status < 200 || result.status >= 300)
      throw new Error(`Keeper could not verify these records (HTTP ${result.status}).`);

    const body = object(result.body);

    return group.records.map((record) => {
      try {
        if (batch && !Object.hasOwn(body, record.id))
          throw new Error('Keeper did not return a verification result for this record.');

        const row = batch ? object(body[record.id]) : body;

        if (typeof row.valid !== 'boolean') throw new Error('Keeper did not return a boolean verification result.');

        return { record, peer: group.peer, valid: row.valid };
      } catch (failure) {
        return unavailable(record, group.peer, failure);
      }
    });
  } catch (failure) {
    return group.records.map((record) => unavailable(record, group.peer, failure));
  }
}

function validateAuditGroups(groups: AuditGroup[]): void {
  if (groups.some((group) => !group.records.length))
    throw new Error('Every verification group needs at least one audit record.');

  const records = groups.flatMap((group) => group.records);

  groupAuditRecords(
    records,
    groups.map((group) => group.peer)
  );

  if (new Set(records.map((record) => record.id)).size !== records.length)
    throw new Error('Audit records must have unique event IDs.');

  for (const group of groups)
    for (const record of group.records) {
      const event = object(record.line.event);
      const origin = group.peer.keeperId ?? Number(group.peer.id);

      if (record.peerId !== origin || event.peerId !== record.peerId)
        throw new Error('An audit record or its origin changed after review. Review the original records again.');
      if (event.id !== record.id || event.integrityKeyVersion !== record.keyVersion)
        throw new Error('An audit record or its origin changed after review. Review the original records again.');
      if (event.timestamp !== record.timestamp || event.event !== record.event)
        throw new Error('An audit record or its origin changed after review. Review the original records again.');
    }
}

function unavailable(record: AuditRecord, peer: KeeperPeer, failure: unknown): AuditResult {
  return {
    record,
    peer,
    valid: null,
    error: failure instanceof Error ? failure.message : 'Verification is unavailable.'
  };
}
