import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { render } from './support/render.mjs';

const { PeerManifestFields, PeerManifestNotices } = await import('../src/component/system/PeerManifest.tsx');
const { PeerList } = await import('../src/component/system/PeerList.tsx');
const { keeperPeerList } = await import('../src/util/system.ts');

const expectedPin = `${'A'.repeat(43)}=`;
const observedPin = `${'B'.repeat(43)}=`;
const base = {
  id: 'acme-2',
  name: 'acme-2',
  state: 'SEALED',
  managed: true,
  expected: { keeperId: 2, threshold: 2, totalPeers: 3, shamir: { total: 3, threshold: 2 } },
  identity: { state: 'PINNED', expectedSpkiSha256: expectedPin },
  deviations: []
};

function parse(peer) {
  return keeperPeerList({ items: [peer], serverTime: '2026-11-30T00:00:00Z' }).items[0];
}

function text(component, props) {
  const dom = new JSDOM(render(component, props));
  const value = dom.window.document.body.textContent.replace(/\s+/g, ' ');

  dom.window.close();

  return value;
}

test('expected values, share split and the pinned key are shown from the manifest', () => {
  const value = text(PeerManifestFields, { peer: parse(base) });

  assert.match(value, /Expected by the cluster manifest/);
  assert.match(value, /Peer ID2/);
  assert.match(value, /Quorum2 of 3 peers/);
  assert.match(value, /Unseal shares2 of 3/);
  assert.match(value, /Identity keySHA-256 AAAAAAAAAAAAAAAA…/);
  assert.equal(text(PeerManifestNotices, { peer: parse(base) }).trim(), '');
  assert.match(text(PeerManifestFields, { peer: parse({ ...base, identity: undefined }) }), /certificate authority/);
});

test('deviations name what the peer reported and what the manifest expects', () => {
  const peer = parse({
    ...base,
    keeperId: 1,
    sealedBy: 'shamir',
    sealShares: { total: 5, threshold: 3 },
    deviations: ['keeperId', 'shamirTotal', 'shamirThreshold']
  });
  const value = text(PeerManifestNotices, { peer });

  assert.match(value, /This peer differs from the cluster manifest/);
  assert.match(value, /Peer ID reports 1, the manifest expects 2\./);
  assert.match(value, /Unseal shares reports 5, the manifest expects 3\./);
  assert.match(value, /Shares needed to unseal reports 3, the manifest expects 2\./);
});

test('a pending or changed identity explains why Hub stopped talking to the peer', () => {
  assert.match(
    text(PeerManifestNotices, { peer: parse({ ...base, identity: { state: 'PENDING' } }) }),
    /Waiting for the peer certificate.*does not contact it/
  );

  const changed = text(PeerManifestNotices, {
    peer: parse({ ...base, identity: { state: 'MISMATCH', expectedSpkiSha256: expectedPin, observedSpkiSha256: observedPin } })
  });

  assert.match(changed, /presented a different key/);
  assert.ok(changed.includes(expectedPin) && changed.includes(observedPin));
});

test('the peer list flags manifest problems ahead of generic configuration states', () => {
  const peers = [
    parse({ ...base, id: 'acme-1', name: 'acme-1', identity: { state: 'MISMATCH', expectedSpkiSha256: expectedPin, observedSpkiSha256: observedPin } }),
    parse({ ...base, id: 'acme-2', name: 'acme-2', identity: { state: 'PENDING' } }),
    parse({ ...base, id: 'acme-3', name: 'acme-3', deviations: ['threshold'], configurationMismatches: ['manifest'] })
  ];
  const value = text(PeerList, { peers, onSelect() {} });

  assert.match(value, /acme-1Presented a different key/);
  assert.match(value, /acme-2Waiting for its certificate/);
  assert.match(value, /acme-3Differs from the cluster manifest/);
  assert.doesNotMatch(value, /Configuration differs/);
});

test('malformed identity or expectations from Hub are rejected', () => {
  for (const peer of [
    { ...base, identity: { state: 'TRUSTED' } },
    { ...base, identity: { state: 'PINNED', expectedSpkiSha256: 'short' } },
    { ...base, expected: { keeperId: 4, threshold: 2, totalPeers: 3 } },
    { ...base, expected: { ...base.expected, shamir: { total: 2, threshold: 3 } } }
  ]) {
    assert.throws(() => parse(peer));
  }
});
