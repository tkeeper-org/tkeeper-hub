import test from 'node:test';
import assert from 'node:assert/strict';
import { render, visibleText, FULL_ACCESS } from './support/render.mjs';
import { clusterApprovalStatus } from '../src/util/operation.ts';
import { runtimeAccess } from '../src/util/access.ts';

const { ApprovalControls } = await import('../src/component/operation/ApprovalPanel.tsx');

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
const ready = {
  canExecute: true,
  canPrepare: false,
  canApprove: true,
  canCancel: true,
  credentials: [{ ref: 'alice', fingerprint: 'alice', displayName: 'Alice' }],
  receivedByMe: false,
  reason: null,
  serverTime: '2026-10-16T00:00:00Z',
  approvalExpiresAt: '2026-10-16T00:05:00Z',
  requirements: []
};
const handlers = { onApprove() {}, onCancel() {}, onPrepare() {} };

test('threshold signing remains executable while lifecycle waits for every peer', () => {
  assert.equal(clusterApprovalStatus(ready, 'sign', degraded).canExecute, true);

  for (const type of ['dkg', 'destroy', 'import']) {
    const status = clusterApprovalStatus(ready, type, degraded);

    assert.equal(status.canExecute, false);

    const html = render(ApprovalControls, { ...handlers, status });
    const text = visibleText(html);

    assert.match(text, /requires every Keeper to be ready/);
    assert.doesNotMatch(html, />Execute<\/button>/);
    assert.match(text, /Approve with passkey/);
    assert.match(text, /Cancel operation/);
    assert.deepEqual(status.credentials, ready.credentials);
  }

  for (const type of ['sign', 'dkg', 'destroy']) assert.equal(clusterApprovalStatus(ready, type, healthy), ready);
});

test('unavailable threshold, request peer, configuration and unknown state prevent dispatch without removing receipts or cancellation', () => {
  for (const cluster of [
    undefined,
    { ...healthy, status: 'UNAVAILABLE', readyPeers: 1, quorumReady: false, allPeersReady: false },
    { ...degraded, requestPeerReady: false },
    { ...healthy, status: 'MISCONFIGURED', quorumReady: false, allPeersReady: false }
  ]) {
    const status = clusterApprovalStatus(ready, 'sign', cluster);

    assert.equal(status.canExecute, false);
    assert.equal(status.canPrepare, false);
    assert.equal(status.canApprove, true);
    assert.equal(status.canCancel, true);
    assert.equal(status.approvalExpiresAt, ready.approvalExpiresAt);
    assert.match(visibleText(render(ApprovalControls, { ...handlers, status })), /Wait|wait|Correct/);
    assert.doesNotMatch(render(ApprovalControls, { ...handlers, status }), />Execute<\/button>/);
  }
});

test('native approval preparation waits for required availability while completed and forbidden controls stay unchanged', () => {
  const pending = {
    ...ready,
    canExecute: false,
    canApprove: false,
    canPrepare: true,
    reason: 'APPROVAL_PREPARATION_REQUIRED'
  };
  const blocked = clusterApprovalStatus(pending, 'dkg', degraded);

  assert.equal(blocked.canPrepare, false);
  assert.doesNotMatch(visibleText(render(ApprovalControls, { ...handlers, status: blocked })), /Retry setup/);

  const forbidden = { ...pending, canPrepare: false, reason: 'NOT_ELIGIBLE' };

  assert.equal(clusterApprovalStatus(forbidden, 'dkg', undefined), forbidden);
});

test('runtime access retains validated cluster availability independently of user action permissions', () => {
  const decoded = runtimeAccess({ ...FULL_ACCESS, cluster: healthy, actions: {} });

  assert.deepEqual(decoded.cluster, healthy);
  assert.equal(clusterApprovalStatus(ready, 'sign', decoded.cluster).canExecute, true);
  assert.throws(() => runtimeAccess({ ...FULL_ACCESS, cluster: { ...healthy, readyPeers: '3' } }));
  assert.throws(() => runtimeAccess({ ...FULL_ACCESS, cluster: { ...healthy, readyPeers: 2 } }));
  assert.throws(() => runtimeAccess({ ...FULL_ACCESS, cluster: { ...degraded, readyPeers: 1 } }));
  assert.throws(() => runtimeAccess({ ...FULL_ACCESS, cluster: { ...healthy, configuredPeers: 2, readyPeers: 2 } }));
});
