import assert from 'node:assert/strict';
import test from 'node:test';
import { PeerHub } from '../src/service/PeerHub.ts';
import {
  keeperCluster, keeperPeerList, peerTaskAvailable, prepareInitialization, systemCheckLabel
} from '../src/util/system.ts';

const serverTime = '2026-11-24T00:00:00Z';

function decodeInitialization(initialization) {
  const peer = { id: 'peer', name: 'Keeper', managed: true, state: 'UNINITIALIZED', initialization };

  return keeperPeerList({ items: [peer], serverTime }).items[0].initialization;
}

test('native peer IDs and thresholds round trip throughout the setup range', () => {
  for (let total = 1; total <= 255; total++) {
    for (let peerId = 1; peerId <= total; peerId++) {
      const threshold = total === 1 ? 1 : Math.max(2, total - peerId + 1);
      const expected = { peerId, threshold, total };
      const decoded = decodeInitialization(expected);

      assert.deepEqual(decoded, expected);
      assert.deepEqual(prepareInitialization(String(decoded.peerId), String(decoded.threshold), String(decoded.total)), expected);
    }
  }
});

test('the decoder preserves each missing deployment field and rejects numeric wire lookalikes', () => {
  for (let total = 1; total <= 255; total++) {
    const threshold = total;

    for (const initialization of [{ total }, { peerId: total, total }, { threshold, total }]) {
      const decoded = decodeInitialization(initialization);
      assert.deepEqual(JSON.parse(JSON.stringify(decoded)), initialization);
    }

    for (const invalid of [null, false, String(total), total + 0.25, 0, total + 1]) {
      assert.throws(() => decodeInitialization({ peerId: invalid, total }));
      assert.throws(() => decodeInitialization({ threshold: invalid, total }));
    }

    assert.throws(() => prepareInitialization(String(total + 1), String(threshold), String(total)));
    assert.throws(() => prepareInitialization('1', String(total + 1), String(total)));
    if (total > 1) assert.throws(() => prepareInitialization('1', '1', String(total)));
  }
  for (const total of [0, 256, null, '3', 1.5]) assert.throws(() => decodeInitialization({ total }));
});

test('cluster decoding preserves legal readiness and rejects forged readiness that exceeds the topology', () => {
  for (const total of [...Array.from({ length: 12 }, (_, index) => index + 1), 31, 127, 255]) {
    for (let threshold = total === 1 ? 1 : 2; threshold <= total; threshold++) {
      for (const readyPeers of new Set([0, threshold - 1, threshold, total])) {
        const quorumReady = readyPeers >= threshold;
        const allPeersReady = readyPeers === total;
        const status = allPeersReady ? 'HEALTHY' : quorumReady ? 'DEGRADED' : 'UNAVAILABLE';
        const cluster = {
          threshold, totalPeers: total, configuredPeers: total, readyPeers, status,
          quorumReady, allPeersReady, requestPeerReady: readyPeers !== 0, authentication: null
        };

        assert.deepEqual(keeperCluster(cluster), cluster);
        assert.throws(() => keeperCluster({ ...cluster, readyPeers: total + 1 }));
        if (!quorumReady) assert.throws(() => keeperCluster({ ...cluster, quorumReady: true }));
        if (!allPeersReady) assert.throws(() => keeperCluster({ ...cluster, allPeersReady: true }));
        if (readyPeers === 0) assert.throws(() => keeperCluster({ ...cluster, requestPeerReady: true }));
      }
    }
  }
});

test('every peer-scoped route replaces stale selectors and preserves unrelated query parameters', async () => {
  const paths = [
    '/v1/system/initialize', '/v1/system/unseal', '/v1/system/seal', '/v1/system/consistency/fix',
    '/v1/keys/quorum/promote', '/v1/compliance/audit/verify', '/v1/compliance/audit/verify/batch'
  ];
  const sent = [];
  const hub = {
    example: false,
    async request(path, options) {
      sent.push([path, options]);
      return { status: 204, body: null };
    }
  };

  for (const id of ['keeper', 'peer-1', 'peer-255', 'long_name-with-dashes']) {
    const peer = { id, name: id, managed: true, state: 'SEALED' };
    const scoped = new PeerHub(hub, peer);
    const unmanageable = new PeerHub(hub, { ...peer, managed: false });

    for (const path of paths) {
      for (const existing of ['', '&peerId=stale', '&peerId=stale&peerId=another']) {
        const request = path + '?keyId=a%2Fb%2B1' + existing;
        const options = { method: 'POST', body: { any: 'native' } };

        await scoped.request(request, options);

        const [forwarded, forwardedOptions] = sent.pop();
        const url = new URL(forwarded, 'https://hub.example');
        assert.equal(url.pathname, path);
        assert.deepEqual(url.searchParams.getAll('peerId'), [id]);
        assert.equal(url.searchParams.get('keyId'), 'a/b+1');
        assert.equal(forwardedOptions, options);

        await assert.rejects(unmanageable.request(request, options));
        assert.equal(sent.length, 0);
      }
    }
  }
});

test('an unavailable or unknown Keeper only exposes an explicitly required restart', () => {
  for (const state of ['UNAVAILABLE', 'UNKNOWN', 'FUTURE_STATE']) {
    for (const task of ['initialize', 'unseal', 'auto-unseal', 'seal', 'quorum', 'recovery', 'restart']) {
      assert.equal(peerTaskAvailable(task, { state, threshold: 1, total: 1, keeperId: 1 }), false);
      assert.equal(peerTaskAvailable(task, { state, restartRequired: true }), task === 'restart');
    }
  }
});

test('health labels distinguish unavailable and unhealthy checks and display unknown states', () => {
  for (const check of ['healthy', 'available', 'success']) {
    assert.equal(systemCheckLabel({ [check]: true }), check === 'healthy' ? 'Healthy' : 'Available');
    assert.equal(systemCheckLabel({ [check]: false }), check === 'healthy' ? 'Unhealthy' : 'Unavailable');
  }
  for (const state of ['RESTART_REQUIRED', 'NETWORK_PARTITION', 'READ_ONLY']) {
    const expected = state[0] + state.slice(1).toLowerCase().replaceAll('_', ' ');

    assert.equal(systemCheckLabel({ status: state }), expected);
    assert.equal(systemCheckLabel({ result: { status: state } }), expected);
  }
});

test('peer scoping preserves operation stream identity, cursor and cancellation', async () => {
  const operationId = 'operation';
  const signal = new AbortController().signal;
  const listener = () => {};
  const result = { status: 204, body: null };
  const path = '/v1/operations?peerId=saved&afterVersion=7';
  const watches = [];
  const hub = {
    example: false,
    async request(url) {
      assert.equal(url, path);

      return result;
    },
    async watch(id, version, onEvent, requestSignal) {
      watches.push([id, version, onEvent, requestSignal]);
    },
    close() {
      assert.fail('Disposing a peer view must preserve the shared Hub');
    }
  };
  const scoped = new PeerHub(hub, { id: 'another-peer', managed: true });

  assert.equal(await scoped.request(path), result);
  await scoped.watch(operationId, 7, listener, signal);
  assert.deepEqual(watches, [[operationId, 7, listener, signal]]);
  scoped.close();
});
