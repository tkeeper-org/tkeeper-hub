import test from 'node:test';
import assert from 'node:assert/strict';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { PeerHub } from '../src/service/PeerHub.ts';
import { EXAMPLE_KEYS } from './support/example/constant/example.ts';
import {
  keeperPeers,
  prepareInitialization,
  prepareUnseal,
  exampleUnsealShares,
  prepareRecovery,
  systemCheckLabel
} from '../src/util/system.ts';

test('peer list includes the responding peer without inventing roles', () => {
  assert.deepEqual(
    keeperPeers({ id: 'peer-2', state: 'READY', peers: { 'peer-1': 'NOT_READY', 'peer-3': 'UNAVAILABLE' } }),
    [
      { id: 'peer-1', name: 'peer-1', state: 'NOT_READY', managed: false },
      { id: 'peer-2', name: 'peer-2', state: 'READY', managed: true },
      { id: 'peer-3', name: 'peer-3', state: 'UNAVAILABLE', managed: false }
    ]
  );
});

test('health summaries preserve negative and unknown responses', () => {
  assert.equal(systemCheckLabel(null), 'Available');
  assert.equal(systemCheckLabel({ status: 'UP', state: 'SEALED' }), 'Healthy');
  assert.equal(systemCheckLabel({ status: 'DOWN' }), 'Unhealthy');
  assert.equal(systemCheckLabel({ ready: false }), 'Not ready');
  assert.equal(systemCheckLabel({ ready: false, peerId: 2 }), 'Not ready');
  assert.equal(systemCheckLabel({ result: false }), 'Unavailable');
  assert.equal(systemCheckLabel({ result: 3, serviceId: 3 }), '3');
  assert.equal(systemCheckLabel({ message: 'Unknown health schema' }), 'Response received');
});

test('live requests cannot accidentally manage a different selected peer', async () => {
  const calls = [];
  const hub = {
    example: false,
    request: async (...args) => {
      calls.push(args);

      return { body: null };
    }
  };
  const other = new PeerHub(hub, { id: 'peer-2', name: 'Keeper 2', state: 'READY', managed: false });

  await assert.rejects(other.request('/v1/system/seal', { method: 'POST' }), { code: 'PEER_MANAGEMENT_UNAVAILABLE' });
  await assert.rejects(other.request('/v1/system/health'), { code: 'PEER_MANAGEMENT_UNAVAILABLE' });
  assert.equal(calls.length, 0);

  const current = new PeerHub(hub, { id: 'peer-1', name: 'Keeper 1', state: 'READY', managed: true });

  await current.request('/v1/system/seal', { method: 'POST' });

  assert.equal(calls[0][0], '/v1/system/seal?peerId=peer-1');

  await current.request('/v1/keys/quorum/promote?peerId=peer-2', { method: 'POST' });

  assert.equal(calls[1][0], '/v1/keys/quorum/promote?peerId=peer-1');
  assert.deepEqual(calls[0][1], { method: 'POST' });
});

test('demo peers have independent lifecycle and partial unseal progress', async () => {
  const hub = new ExampleHub();
  const peers = (await hub.request('/v1/system/peers')).body.items;

  assert.deepEqual(
    peers.map((peer) => peer.state),
    ['UNSEALED', 'SEALED', 'UNINITIALIZED']
  );

  const third = new PeerHub(hub, peers[2]);
  const second = new PeerHub(hub, peers[1]);

  await assert.rejects(third.request('/v1/system/seal', { method: 'POST' }), { code: 'PEER_NOT_READY' });

  const initialized = (
    await third.request('/v1/system/initialize', { method: 'POST', body: { peerId: 3, threshold: 2, total: 3 } })
  ).body;

  assert.equal((await third.request('/v1/system/status')).body.state, 'SEALED');
  assert.equal(initialized.threshold, 2);
  assert.equal(initialized.total, 3);
  assert.equal(initialized.shares64.length, 3);
  assert.deepEqual(prepareUnseal(initialized.shares64).payloads64, exampleUnsealShares(peers[2].id, 3));
  assert.equal((await hub.request('/v1/system/status')).body.state, 'UNSEALED');
  assert.equal((await second.request('/v1/system/status')).body.state, 'SEALED');
  await assert.rejects(
    third.request('/v1/system/initialize', { method: 'POST', body: { peerId: 3, threshold: 2, total: 3 } }),
    { code: 'PEER_ALREADY_INITIALIZED' }
  );

  const firstShare = { payloads64: [initialized.shares64[0]] };

  assert.equal((await third.request('/v1/system/unseal', { method: 'POST', body: firstShare })).body.ready, false);
  assert.equal((await third.request('/v1/system/unseal', { method: 'POST', body: firstShare })).body.progress, 1);
  assert.equal((await third.request('/v1/system/status')).body.progress.progress, 1);

  await third.request('/v1/system/unseal', { method: 'POST', body: { payloads64: [initialized.shares64[1]] } });

  assert.equal((await third.request('/v1/system/status')).body.state, 'UNSEALED');

  await third.request('/v1/system/seal', { method: 'POST' });

  assert.equal((await third.request('/v1/system/status')).body.state, 'SEALED');
  assert.equal((await third.request('/v1/system/status')).body.progress.progress, 0);
  await assert.rejects(third.request('/v1/system/readiness'), { code: 'NOT_READY' });

  await third.request('/v1/system/auto-unseal', { method: 'POST' });

  assert.equal((await third.request('/v1/system/peer-id')).body.result, 3);
  assert.equal((await second.request('/v1/system/status')).body.state, 'SEALED');
  await assert.rejects(hub.request('/v1/system/status?peerId=missing'), { code: 'PEER_NOT_FOUND' });
});

test('initialization and recovery enforce the exact peer identity and helper contracts', () => {
  assert.deepEqual(prepareInitialization('1', '1', '1'), { peerId: 1, threshold: 1, total: 1 });
  assert.deepEqual(prepareInitialization('3', '2', '3'), { peerId: 3, threshold: 2, total: 3 });

  for (const values of [
    ['2', '1', '2'],
    ['2', '1', '1'],
    ['4', '2', '3'],
    ['1', '2', '1'],
    ['0', '2', '3'],
    ['3.5', '2', '3'],
    ['1', '2', '256']
  ])
    assert.throws(() => prepareInitialization(...values));

  assert.deepEqual(prepareRecovery(' treasury ', [3, 2], 2, 3, 1), { keyId: 'treasury', helperIds: [2, 3] });

  for (const helpers of [[2], [2, 2], [1, 2], [2, 4], [2, 2.5], [2, 3, 4]])
    assert.throws(() => prepareRecovery('treasury', helpers, 2, 3, 1));

  assert.throws(() => prepareRecovery('', [2, 3], 2, 3, 1));
  assert.throws(() => prepareRecovery('treasury', [2], 1, 1, 1));
  assert.throws(() => prepareRecovery('treasury', [2, 3], 3, 3, 1));
});

test('unseal preserves native colon-separated Base64 shares and the reset choice', () => {
  const shares = ['AQ==:AD3+/w==:AQE=', 'Ag==:AA==:AQE='];

  assert.deepEqual(prepareUnseal(shares), { payloads64: shares, reset: false });
  assert.deepEqual(prepareUnseal(shares, true), { payloads64: shares, reset: true });
  assert.deepEqual(prepareUnseal(['AQ:AD3+/w:AQE']).payloads64, ['AQ:AD3+/w:AQE']);
  assert.equal(prepareUnseal(Array(255).fill(shares[0])).payloads64.length, 255);
});

test('unseal rejects incomplete shares, invalid Base64 parts and invalid share counts', () => {
  for (const share of [
    'AQ==',
    'AQ==:Ag==',
    'AQ==:Ag==:Aw==:BA==',
    ':Ag==:Aw==',
    'AQ==::Aw==',
    'AQ==:Ag==:',
    'AQ==:not-base64!:Aw==',
    'AQ==:__8=:Aw==',
    'AQ=:Ag==:Aw=='
  ]) {
    assert.throws(() => prepareUnseal([share]), /complete Keeper share/);
  }

  assert.throws(() => prepareUnseal([]), /between 1 and 255/);
  assert.throws(() => prepareUnseal(Array(256).fill('AQ==:Ag==:Aw==')), /between 1 and 255/);
});

test('demo maintenance uses native consistency and recovery results and rejects threshold promotion', async () => {
  const hub = new ExampleHub();
  const peers = (await hub.request('/v1/system/peers')).body.items;
  const first = new PeerHub(hub, peers[0]),
    second = new PeerHub(hub, peers[1]),
    third = new PeerHub(hub, peers[2]);
  const check = (await first.request('/v1/system/consistency/fix?keyId=treasury-production', { method: 'POST' })).body;

  assert.equal(check.verdict, 'OK');
  assert.equal(check.targetGeneration, 4);
  assert.equal(
    (await first.request('/v1/system/consistency/fix?keyId=missing', { method: 'POST' })).body.verdict,
    'MISSING'
  );
  await assert.rejects(first.request('/v1/keys/quorum/promote', { method: 'POST', body: { threshold: 2, total: 3 } }), {
    code: 'TARGET_PEERS_NOT_READY'
  });
  await assert.rejects(
    first.request('/v1/system/recovery', { method: 'POST', body: { keyId: 'treasury-production', helperIds: [2, 3] } }),
    { code: 'INVALID_RECOVERY_HELPERS' }
  );

  await second.request('/v1/system/unseal', { method: 'POST', body: { payloads64: ['QQ==', 'Qg=='] } });
  await third.request('/v1/system/initialize', { method: 'POST', body: { peerId: 3, threshold: 2, total: 3 } });
  await third.request('/v1/system/unseal', { method: 'POST', body: { payloads64: ['QQ==', 'Qg=='] } });

  await assert.rejects(
    third.request('/v1/system/recovery', { method: 'POST', body: { keyId: 'treasury-production', helperIds: [1, 2] } }),
    { code: 'HELPER_NOT_READY' }
  );
  await assert.rejects(third.request('/v1/keys/quorum/promote', { method: 'POST', body: { threshold: 2, total: 3 } }), {
    code: 'NOT_MONO'
  });

  const promoted = (
    await first.request('/v1/keys/quorum/promote', { method: 'POST', body: { threshold: 2, total: 3 } })
  ).body;

  assert.equal(promoted.threshold, 2);
  assert.equal(promoted.total, 3);
  assert.equal(promoted.peerId, 1);
  assert.equal(promoted.restartRequired, true);
  assert.equal(promoted.promotedKeys, EXAMPLE_KEYS.length);
  assert.equal((await first.request('/v1/system/controls')).body.threshold, 2);
  assert.equal((await hub.request('/v1/compliance/inventory')).body.inventory.totalPeers, 3);
  await assert.rejects(
    third.request('/v1/system/recovery', { method: 'POST', body: { keyId: 'treasury-production', helperIds: [1, 2] } }),
    { code: 'HELPER_NOT_READY' }
  );

  await first.request('/v1/system/restart', { method: 'POST' });

  assert.equal((await first.request('/v1/system/ping')).body.ready, true);

  const recovered = (
    await third.request('/v1/system/recovery', {
      method: 'POST',
      body: { keyId: 'treasury-production', helperIds: [1, 2] }
    })
  ).body;

  assert.equal(recovered.targetPeerId, 3);
  assert.equal(recovered.currentGeneration, 5);
  assert.deepEqual(recovered.recoveredGenerations, [5]);
  assert.deepEqual(recovered.helpers, [1, 2]);
  await assert.rejects(first.request('/v1/system/restart', { method: 'POST' }), { code: 'RESTART_NOT_REQUIRED' });

  await first.request('/v1/system/integrity/rotate', { method: 'POST' });

  assert.equal((await first.request('/v1/system/ping')).body.ready, false);
  await assert.rejects(first.request('/v1/system/readiness'), { code: 'NOT_READY' });
});

test('demo lifecycle-only key approvals do not block signing', async () => {
  const hub = new ExampleHub();
  const policy = { fourEye: { m: 1, n: 1, mode: 'LENIENT', keys: [{ ref: 'treasury-01@sha256:' + 'a'.repeat(64) }] } };

  await hub.request('/v1/keys', {
    method: 'POST',
    body: { keyId: 'lifecycle.demo', algorithm: 'ED25519', authorities: [{ id: 'arbitrary' }], policy }
  });
  const sign = await hub.request('/v1/signatures', {
    method: 'POST',
    body: {
      keyId: 'lifecycle.demo',
      command: { type: 'arbitrary', authorityId: 'arbitrary', artifact: { scheme: 'ED25519', data64: 'AA==' } }
    }
  });

  assert.equal(sign.status, 200);

  const rotate = await hub.request('/v1/keys/rotate', {
    method: 'POST',
    body: { keyId: 'lifecycle.demo', generation: 1, algorithm: 'ED25519', authorities: [{ id: 'arbitrary' }], policy }
  });

  assert.equal(rotate.status, 202);
  assert.equal(rotate.body.requirements[0].threshold, 1);
  assert.deepEqual(rotate.body.requirements[0].keys, policy.fourEye.keys);
});
