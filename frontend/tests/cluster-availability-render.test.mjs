import assert from 'node:assert/strict';
import test from 'node:test';
import { FULL_ACCESS, render, visibleText } from './support/render.mjs';

const { ClusterAvailabilityNotice } = await import('../src/component/common/ClusterAvailabilityNotice.tsx');
const { KeysPage } = await import('../src/component/key/KeysPage.tsx');
const { CommandPage } = await import('../src/component/key/CommandPage.tsx');
const { ImportKeyPage } = await import('../src/component/key/ImportKeyPage.tsx');
const { SigningPage } = await import('../src/component/workspace/SigningPage.tsx');
const { ApproversPage, RegisterApprover } = await import('../src/component/approver/ApproversPage.tsx');

const healthy = {
  threshold: 2,
  totalPeers: 3,
  readyPeers: 3,
  configuredPeers: 3,
  status: 'HEALTHY',
  quorumReady: true,
  allPeersReady: true,
  requestPeerReady: true,
  authentication: { id: 'TOKEN', header: 'X-JWT-TOKEN' }
};
const degraded = { ...healthy, readyPeers: 2, status: 'DEGRADED', allPeersReady: false };
const unavailable = { ...degraded, readyPeers: 1, status: 'UNAVAILABLE', quorumReady: false };
const handlers = {
  hub: {
    example: false,
    request() {
      assert.fail('Rendering must not send native operations');
    }
  },
  onOperation() {},
  onConnect() {},
  onClose() {},
  onBack() {},
  onComplete() {}
};

const access = (cluster, actions = FULL_ACCESS.actions) => ({ ...FULL_ACCESS, cluster, actions });

const button = (html, label) =>
  [...html.matchAll(/<button\b[\s\S]*?<\/button>/g)].find((value) => visibleText(value[0]) === label)?.[0] ?? '';

test('key and approver pages explain all-peer requirements without turning an outage into an access denial', () => {
  for (const [page, title] of [
    [KeysPage, 'Key creation and updates temporarily unavailable'],
    [ApproversPage, 'Approver registration temporarily unavailable']
  ]) {
    const html = render(page, handlers, access(degraded, {}));
    const text = visibleText(html);

    assert.match(text, new RegExp(title));
    assert.match(text, /Every Keeper must be ready/);
    assert.doesNotMatch(text, /No access|permission|Switch account|Choose another section/);
    assert.match(html, /aria-disabled="true"/);
  }
});

test('readable key and approver resources remain visible while creation and registration are unavailable', () => {
  const keys = render(KeysPage, handlers, access(degraded, { identityList: true, readPublicKey: true }));

  assert.match(keys, /aria-label="Search keys by ID"/);
  assert.match(visibleText(keys), /Open key|All algorithms/);
  assert.match(keys, /aria-disabled="true"/);

  const approvers = render(ApproversPage, handlers, access(degraded, { readApprovers: true }));

  assert.match(approvers, /aria-label="Search approvers on this page"/);
  assert.match(approvers, /aria-disabled="true"/);
});

test('below-threshold signing states explain the threshold and retain independent verification', () => {
  const html = render(SigningPage, handlers, access(unavailable, { verifySignature: true }));
  const text = visibleText(html);

  assert.match(text, /Signing temporarily unavailable.*Signing requires 2 ready Keepers/);
  assert.match(text, /Signed request/);
  assert.doesNotMatch(text, /Choose another section|No signing tasks available|Sign request|Compose artifact/);

  const none = visibleText(render(SigningPage, handlers, access(unavailable, {})));

  assert.match(none, /Wait for more peers to recover/);
  assert.doesNotMatch(none, /Choose another section|No signing tasks available/);
});

test('threshold-ready signing stays available while lifecycle operations require the remaining peer', () => {
  const text = visibleText(render(SigningPage, handlers, access(degraded)));

  assert.match(text, /Sign a request.*Identity Key/);
  assert.doesNotMatch(text, /Signing temporarily unavailable|Every Keeper must be ready/);
});

test('configuration errors and a failed request peer name the recovery step instead of blaming permissions', () => {
  for (const purpose of ['keys', 'signing', 'approvers']) {
    const mismatch = visibleText(
      render(ClusterAvailabilityNotice, { purpose, cluster: { ...unavailable, status: 'MISCONFIGURED' } })
    );

    assert.match(
      mismatch,
      /Cluster configuration error.*Correct the Keeper configuration and authentication settings in System/
    );
    assert.doesNotMatch(mismatch, /permission|sign in|Switch account/);

    const requestDown = visibleText(
      render(ClusterAvailabilityNotice, { purpose, cluster: { ...degraded, requestPeerReady: false } })
    );

    assert.match(requestDown, /Hub cannot reach a ready Keeper.*Wait for a peer to recover/);
  }

  assert.equal(visibleText(render(ClusterAvailabilityNotice, { purpose: 'keys' })), '');
  assert.equal(visibleText(render(ClusterAvailabilityNotice, { purpose: 'keys', cluster: healthy })), '');
});

test('already open create, refresh, rotate, destroy and import forms block Review using current cluster readiness', () => {
  for (const action of ['create', 'refresh', 'rotate', 'destroy']) {
    const html = render(
      CommandPage,
      { ...handlers, action, keyId: 'treasury' },
      access(degraded, { ...FULL_ACCESS.actions, destroyKey: true })
    );

    assert.match(button(html, 'Review request'), /\bdisabled\b/, action);
    assert.match(visibleText(html), /Every Keeper must be ready/);
    if (action === 'refresh') assert.match(visibleText(html), /Current settings treasury Reading current key settings/);
    else assert.match(html, /value="treasury"/);
  }

  const imported = render(ImportKeyPage, handlers, access(degraded));

  assert.match(button(imported, 'Review import'), /\bdisabled\b/);
  assert.match(visibleText(imported), /Every Keeper must be ready/);
  assert.match(visibleText(imported), /Private key in Base64/);

  const ready = render(ImportKeyPage, handlers, access(healthy));

  assert.doesNotMatch(button(ready, 'Review import'), /\bdisabled\b/);
});

test('already open registration retains editable details but cannot create an invitation during an outage', () => {
  const html = render(RegisterApprover, handlers, access(degraded));

  assert.match(visibleText(html), /Approver registration temporarily unavailable/);
  assert.match(visibleText(html), /Person’s name/);
  assert.match(button(html, 'Create invitation'), /\bdisabled\b/);

  const ready = render(RegisterApprover, handlers, access(healthy));

  assert.doesNotMatch(button(ready, 'Create invitation'), /\bdisabled\b/);
});
