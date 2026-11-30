import { PGP_DECRYPT_COMMAND } from '../constant/pgp.ts';
import { IDENTITY_STATES, KEEPER_AUTH_HEADER, PEER_ENTRY_TASKS, PIN_PREVIEW_LENGTH, SPKI_PIN } from '../constant/system.ts';
import { FIRST_CHARACTER } from '../constant/text.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type {
  KeeperAuditSummary,
  KeeperCluster,
  KeeperIdentity,
  KeeperInitialization,
  KeeperPeer,
  KeeperPeerExpectation,
  KeeperPeers,
  PeerMaintenanceState,
  ShamirSeal
} from '../model/system.ts';
import { object, text, strings } from './json.ts';
import { isEncryptedShare } from './pgp.ts';

export function keeperPeerList(input: Json): KeeperPeers {
  const row = object(input);

  if (!Array.isArray(row.items) || typeof row.serverTime !== 'string')
    throw new Error('Keeper configurations could not be checked.');
  if (!Number.isFinite(Date.parse(row.serverTime))) throw new Error('Keeper configurations could not be checked.');

  const items = row.items.map((item) => {
    const value = object(item);

    if (typeof value.id !== 'string' || !value.id) throw new Error('Keeper configuration is incomplete.');
    if (typeof value.name !== 'string' || typeof value.state !== 'string')
      throw new Error('Keeper configuration is incomplete.');
    if (typeof value.managed !== 'boolean') throw new Error('Keeper configuration is incomplete.');
    if (value.ready !== undefined && typeof value.ready !== 'boolean')
      throw new Error('Keeper readiness could not be checked.');

    const actions = value.actions ? object(value.actions) : {};

    if (Object.values(actions).some((action) => typeof action !== 'boolean'))
      throw new Error('Keeper actions could not be checked.');

    return {
      ...value,
      actions,
      ...(value.audit ? { audit: keeperAuditSummary(value.audit) } : {}),
      ...(value.initialization === undefined ? {} : { initialization: keeperInitialization(value.initialization) }),
      ...(value.sealShares === undefined ? {} : { sealShares: shamirSeal(value.sealShares) }),
      ...(value.expected === undefined ? {} : { expected: peerExpectation(value.expected) }),
      ...(value.identity === undefined ? {} : { identity: keeperIdentity(value.identity) }),
      deviations: strings(value.deviations),
      features: strings(value.features),
      authorities: strings(value.authorities),
      platforms: strings(value.platforms),
      configurationMismatches: strings(value.configurationMismatches),
      dangerousFeatures: strings(value.dangerousFeatures)
    } as unknown as KeeperPeer;
  });

  return {
    items,
    serverTime: row.serverTime,
    configurationStatus: text(row.configurationStatus, 'UNAVAILABLE'),
    mismatches: strings(row.mismatches),
    dangerousFeatures: strings(row.dangerousFeatures),
    ...(row.cluster ? { cluster: keeperCluster(row.cluster) } : {})
  };
}

function keeperInitialization(input: Json): KeeperInitialization {
  const { peerId, threshold, total } = object(input);
  const invalid = 'Keeper initialization settings could not be read.';

  if (typeof total !== 'number' || !Number.isInteger(total) || total < 1 || total > 255) throw new Error(invalid);
  if (peerId !== undefined && !quorumInteger(peerId, 1, total)) throw new Error(invalid);
  if (threshold !== undefined && !quorumInteger(threshold, total === 1 ? 1 : 2, total)) throw new Error(invalid);

  return { peerId, threshold, total };
}

function shamirSeal(input: Json): ShamirSeal {
  const { total, threshold } = object(input);

  if (!quorumInteger(total, 1, 255) || !quorumInteger(threshold, 1, total))
    throw new Error('Keeper unseal settings could not be read.');

  return { total, threshold };
}

function peerExpectation(input: Json): KeeperPeerExpectation {
  const { keeperId, threshold, totalPeers, shamir } = object(input);
  const invalid = 'Expected Keeper settings could not be read.';

  if (!quorumInteger(totalPeers, 1, 255) || !quorumInteger(keeperId, 1, totalPeers)) throw new Error(invalid);
  if (!quorumInteger(threshold, 1, totalPeers)) throw new Error(invalid);

  return { keeperId, threshold, totalPeers, ...(shamir === undefined ? {} : { shamir: shamirSeal(shamir) }) };
}

function keeperIdentity(input: Json): KeeperIdentity {
  const { state, expectedSpkiSha256, observedSpkiSha256 } = object(input);
  const pins = [expectedSpkiSha256, observedSpkiSha256].filter((pin) => pin !== undefined);

  if (!IDENTITY_STATES.includes(state as KeeperIdentity['state']) || pins.some((pin) => !SPKI_PIN.test(String(pin))))
    throw new Error('Keeper identity could not be read.');

  return {
    state: state as KeeperIdentity['state'],
    ...(expectedSpkiSha256 === undefined ? {} : { expectedSpkiSha256: String(expectedSpkiSha256) }),
    ...(observedSpkiSha256 === undefined ? {} : { observedSpkiSha256: String(observedSpkiSha256) })
  };
}

export function manifestDeviation(peer: KeeperPeer, field: string): string {
  const expected = peer.expected;
  const shares = peer.sealShares;
  const values: Record<string, [unknown, unknown]> = {
    keeperId: [peer.keeperId, expected?.keeperId],
    threshold: [peer.threshold, expected?.threshold],
    totalPeers: [peer.totalPeers, expected?.totalPeers],
    sealProvider: [peer.sealProvider ?? peer.sealedBy, 'shamir'],
    shamirTotal: [shares?.total, expected?.shamir?.total],
    shamirThreshold: [shares?.threshold, expected?.shamir?.threshold]
  };
  const [reported, wanted] = values[field] ?? [undefined, undefined];

  return `reports ${reported ?? 'another value'}, the manifest expects ${wanted ?? 'a different value'}.`;
}

export function pinPreview(pin: string): string {
  return `${pin.slice(0, PIN_PREVIEW_LENGTH)}…`;
}

function quorumInteger(value: Json | undefined, min: number, max: number): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= min && value <= max;
}

export function keeperCluster(input: Json): KeeperCluster {
  const row = object(input);

  const count = (value: Json | undefined, nullable = false) =>
    (nullable && value === null) ||
    (typeof value === 'number' && Number.isSafeInteger(value) && value >= (nullable ? 1 : 0) && value <= 255);

  if (!count(row.threshold, true) || !count(row.totalPeers, true))
    throw new Error('Cluster availability could not be checked.');
  if (!count(row.readyPeers) || !count(row.configuredPeers))
    throw new Error('Cluster availability could not be checked.');
  if (
    !['HEALTHY', 'DEGRADED', 'UNAVAILABLE', 'MISCONFIGURED'].includes(text(row.status)) ||
    ['quorumReady', 'allPeersReady', 'requestPeerReady'].some((field) => typeof row[field] !== 'boolean')
  )
    throw new Error('Cluster availability could not be checked.');
  if (Number(row.readyPeers) > Number(row.configuredPeers)) throw new Error('Cluster availability is inconsistent.');

  const invalidThreshold =
    row.threshold !== null && row.totalPeers !== null && Number(row.threshold) > Number(row.totalPeers);

  if (invalidThreshold) throw new Error('Cluster availability is inconsistent.');

  const inconsistentQuorumReadiness =
    row.quorumReady &&
    (row.threshold === null ||
      Number(row.readyPeers) < Number(row.threshold) ||
      row.totalPeers !== row.configuredPeers);

  if (inconsistentQuorumReadiness) throw new Error('Cluster availability is inconsistent.');

  const inconsistentAllPeersReadiness =
    row.allPeersReady && (!row.quorumReady || row.readyPeers !== row.configuredPeers);

  if (inconsistentAllPeersReadiness) throw new Error('Cluster availability is inconsistent.');
  if (row.requestPeerReady && row.readyPeers === 0) throw new Error('Cluster availability is inconsistent.');
  if (row.status === 'HEALTHY' && !row.allPeersReady) throw new Error('Cluster availability is inconsistent.');
  if (row.status === 'DEGRADED' && !row.quorumReady) throw new Error('Cluster availability is inconsistent.');

  if (row.authentication !== null) {
    const auth = object(row.authentication);

    if (!['TOKEN', 'OIDC'].includes(text(auth.id)) || typeof auth.header !== 'string')
      throw new Error('Keeper authentication could not be checked.');
    if (
      !KEEPER_AUTH_HEADER.test(auth.header) ||
      ['clientId', 'audience', 'discoveryUrl', 'callbackUrl'].some(
        (field) => auth[field] !== undefined && auth[field] !== null && typeof auth[field] !== 'string'
      )
    )
      throw new Error('Keeper authentication could not be checked.');
  }

  return row as unknown as KeeperCluster;
}

export function keeperAuditSummary(input: Json): KeeperAuditSummary {
  const row = object(input);

  if (!['AVAILABLE', 'DEGRADED', 'UNAVAILABLE', 'DISABLED', 'UNKNOWN'].includes(text(row.state)))
    throw new Error('Keeper audit status could not be checked.');
  if (row.enabled !== null && typeof row.enabled !== 'boolean')
    throw new Error('Keeper audit status could not be checked.');
  if (
    [row.availableDestinations, row.totalDestinations].some(
      (value) => typeof value !== 'number' || !Number.isSafeInteger(value) || value < 0
    ) ||
    Number(row.availableDestinations) > Number(row.totalDestinations)
  )
    throw new Error('Keeper audit status could not be checked.');

  const expected =
    row.enabled === null
      ? 'UNKNOWN'
      : !row.enabled
        ? 'DISABLED'
        : row.availableDestinations === 0
          ? 'UNAVAILABLE'
          : row.availableDestinations === row.totalDestinations
            ? 'AVAILABLE'
            : 'DEGRADED';

  if (row.state !== expected) throw new Error('Keeper audit status is inconsistent.');

  const unknownAuditHasDestinations =
    row.enabled === null && (row.availableDestinations !== 0 || row.totalDestinations !== 0);

  if (unknownAuditHasDestinations) throw new Error('Keeper audit status is inconsistent.');

  return row as unknown as KeeperAuditSummary;
}

export function peerStatus(peer: KeeperPeer): string {
  return peer.ready === true ? 'READY' : peer.state === 'UNSEALED' && peer.ready === false ? 'NOT_READY' : peer.state;
}

export function peerTaskAvailable(task: string, peer: PeerMaintenanceState): boolean {
  if (peer.restartRequired) return task === 'restart';

  switch (peer.state) {
    case 'UNINITIALIZED':
      return task === 'initialize';
    case 'SEALED': {
      const manual = !peer.sealProvider || peer.sealProvider.toLowerCase() === 'shamir';

      return task === (manual ? 'unseal' : 'auto-unseal');
    }
    case 'UNSEALED':
      if (PEER_ENTRY_TASKS.has(task)) return false;
      if (task === 'quorum') return peer.threshold === 1 && peer.total === 1;
      if (task === 'recovery') {
        const thresholdQuorum = peer.threshold > 1 && peer.threshold < peer.total;

        return thresholdQuorum && peer.keeperId > 0;
      }

      return true;
    default:
      return false;
  }
}

export function keeperPeers(controls: JsonObject): KeeperPeer[] {
  const id = text(controls.id, '');
  const peers =
    controls.peers && typeof controls.peers === 'object' && !Array.isArray(controls.peers)
      ? object(controls.peers)
      : {};
  const states = { ...peers, ...(id ? { [id]: controls.state ?? 'UNAVAILABLE' } : {}) };

  return Object.entries(states)
    .map(([peerId, state]) => ({ id: peerId, name: peerId, state: text(state, 'UNAVAILABLE'), managed: peerId === id }))
    .sort((left, right) => left.id.localeCompare(right.id, undefined, { numeric: true }));
}

export function systemCheckLabel(value: Json): string {
  if (value === null) return 'Available';
  if (typeof value === 'boolean') return value ? 'Available' : 'Unavailable';
  if (typeof value === 'number') return String(value);
  if (typeof value === 'string')
    return (
      (
        {
          UP: 'Healthy',
          DOWN: 'Unhealthy',
          OK: 'Available',
          READY: 'Ready',
          NOT_READY: 'Not ready',
          UNAVAILABLE: 'Unavailable'
        } as Record<string, string>
      )[value] ??
      value
        .toLowerCase()
        .replaceAll('_', ' ')
        .replace(FIRST_CHARACTER, (letter) => letter.toUpperCase())
    );
  if (Array.isArray(value)) return 'Response received';
  if (typeof value.ready === 'boolean') return value.ready ? 'Ready' : 'Not ready';

  for (const name of ['healthy', 'available', 'success'])
    if (typeof value[name] === 'boolean')
      return value[name]
        ? name === 'healthy'
          ? 'Healthy'
          : 'Available'
        : name === 'healthy'
          ? 'Unhealthy'
          : 'Unavailable';

  if (typeof value.status === 'string') return systemCheckLabel(value.status);
  if ('result' in value && value.result !== null) return systemCheckLabel(value.result);
  if (typeof value.peerId === 'string' || typeof value.peerId === 'number') return String(value.peerId);

  return 'Response received';
}

export function prepareInitialization(
  peerIdInput: string,
  thresholdInput: string,
  totalInput: string,
  pgp?: string[]
): JsonObject {
  const [peerId, threshold, total] = [peerIdInput, thresholdInput, totalInput].map(Number);

  if (!quorumInteger(total, 1, 255)) throw new Error('Enter a total of 1 to 255 peers.');
  if (!quorumInteger(peerId, 1, total)) throw new Error(`Enter a peer ID from 1 to ${total}.`);
  if (!quorumInteger(threshold, total === 1 ? 1 : 2, total)) {
    throw new Error(total === 1 ? 'A single-peer setup requires 1 peer.' : `Enter a threshold from 2 to ${total}.`);
  }

  return pgp ? { peerId, threshold, total, pgp } : { peerId, threshold, total };
}

export function prepareUnseal(shares: string[], reset = false): JsonObject {
  if (!shares.length || shares.length > 255) throw new Error('Enter between 1 and 255 unseal shares.');

  for (const [index, share] of shares.entries()) {
    if (isEncryptedShare(share))
      throw new Error(`Share ${index + 1} is still encrypted. Decrypt it with ${PGP_DECRYPT_COMMAND} and paste the result.`);

    const parts = share.split(':');

    try {
      if (parts.length !== 3 || parts.some((part) => !part || !atob(part).length)) throw new Error();
    } catch {
      throw new Error('Enter each complete Keeper share with its three Base64 parts separated by colons.');
    }
  }

  return { payloads64: shares, reset };
}

export function exampleUnsealShares(peerId: string, total: number): string[] {
  return Array.from({ length: total }, (_, index) =>
    [
      btoa(String.fromCharCode(index + 1)),
      btoa(`Demo ${peerId} unseal share ${index + 1}`),
      btoa('Demo unseal prime')
    ].join(':')
  );
}

export function prepareRecovery(
  keyId: string,
  helperIds: number[],
  threshold: number,
  total: number,
  targetId: number
): JsonObject {
  if (!keyId.trim()) throw new Error('Choose a key to recover.');
  if (!(threshold > 1 && threshold < total))
    throw new Error(
      'Share recovery requires a quorum with more than one required peer and at least one additional peer.'
    );
  if (helperIds.length !== threshold || new Set(helperIds).size !== helperIds.length)
    throw new Error(`Choose exactly ${threshold} different helper peers.`);
  if (helperIds.some((id) => !Number.isSafeInteger(id) || id < 1 || id > total || id === targetId))
    throw new Error('Choose other peer IDs within the configured quorum.');

  return { keyId: keyId.trim(), helperIds: [...helperIds].sort((left, right) => left - right) };
}

export function systemTaskSafety(task: string, keyId = ''): { destructive: boolean; confirmation?: string } {
  return {
    destructive: ['seal', 'recovery', 'integrity/rotate'].includes(task),
    confirmation:
      task === 'seal'
        ? 'seal'
        : task === 'initialize'
          ? 'initialize'
          : task === 'recovery'
            ? keyId
            : task === 'integrity/rotate'
              ? 'rotate'
              : undefined
  };
}
