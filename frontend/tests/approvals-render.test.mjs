import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText } from './support/render.mjs';
import { approvalStatus } from '../src/util/approval.ts';

const { RegisterApprover } = await import('../src/component/approver/ApproversPage.tsx');
const { ApprovalControls } = await import('../src/component/operation/ApprovalPanel.tsx');
const { Requirements } = await import('../src/component/operation/Requirements.tsx');
const { ApprovalWindow } = await import('../src/component/operation/ApprovalWindow.tsx');
const { InvitationReady } = await import('../src/component/approver/InvitationReady.tsx');
const { SignInPage } = await import('../src/component/session/SignInPage.tsx');
const { SessionExpired } = await import('../src/component/session/SessionExpired.tsx');
const { App } = await import('../src/App.tsx');

const handlers = { onApprove() {}, onCancel() {} };
const base = {
  canApprove: false,
  canExecute: false,
  canCancel: true,
  canPrepare: false,
  receivedByMe: false,
  credentials: [],
  requirements: [],
  reason: null,
  approvalExpiresAt: null,
  serverTime: '2026-10-15T12:00:00Z'
};
const credential = { ref: 'person@sha256:abc', fingerprint: 'abc', displayName: 'Alice' };

test('adding a person creates an invitation; the administrator never registers the recipient’s passkey', () => {
  const html = render(RegisterApprover, { hub: { example: true }, onBack() {}, onComplete() {} });
  const text = visibleText(html);

  assert.match(text, /Create invitation/);
  assert.match(text, /Person’s name/);
  assert.doesNotMatch(text, /Register passkey|Your name|Approver ID|Public key/);
  assert.match(html, /<option\b[^>]*\bvalue="WEBAUTHN"[^>]*>Person/);
  assert.match(html, /<option\b[^>]*\bvalue="SIGNATURE"[^>]*>Machine/);
});

test('only eligible people can see the passkey approval action; registration is never self-service', () => {
  for (const reason of [
    'APPROVER_REGISTRATION_REQUIRED',
    'NOT_ELIGIBLE',
    'ALREADY_RECEIVED',
    'HUB_APPROVAL_COLLECTION_UNAVAILABLE',
    'OPERATION_NOT_AVAILABLE'
  ]) {
    const html = render(ApprovalControls, { ...handlers, status: { ...base, reason } });

    assert.match(html, /aria-disabled="true"/);
    assert.doesNotMatch(visibleText(html), /Register passkey|Load proofs|Import|JSON/);
  }

  const html = render(ApprovalControls, {
    ...handlers,
    status: { ...base, canApprove: true, credentials: [credential] }
  });

  assert.match(visibleText(html), /Approve with passkey/);
  assert.doesNotMatch(html, /aria-disabled="true"/);
  assert.doesNotMatch(visibleText(html), /proofs|Import/);
});

test('completed approvals announce automatic execution without a second action', () => {
  const ready = { ...base, canExecute: true, receivedByMe: true };
  const text = visibleText(render(ApprovalControls, { ...handlers, status: ready, ready: true, automaticExecution: true }));

  assert.match(text, /Approvals complete. Starting automatically/);
  assert.doesNotMatch(text, /Execute|Approve with passkey/);

  const html = render(ApprovalControls, {
    ...handlers,
    status: { ...base, canApprove: true, credentials: [credential] },
    busy: true
  });

  assert.match(html, /<button[^>]*disabled[^>]*>Waiting for your passkey/);
});

test('a failed initial setup has an explicit recovery action without resubmitting the operation', () => {
  const status = { ...base, canPrepare: true, reason: 'APPROVAL_PREPARATION_REQUIRED' };
  const html = render(ApprovalControls, { ...handlers, status, onPrepare() {} });

  assert.match(visibleText(html), /Approval setup could not be completed.*Retry setup/);
  assert.match(html, /aria-disabled="true"/);

  const pending = render(ApprovalControls, { ...handlers, status, onPrepare() {}, busy: true });

  assert.match(pending, /<button[^>]*disabled[^>]*>Preparing/);
  assert.doesNotMatch(
    visibleText(render(ApprovalControls, { ...handlers, status: { ...status, canPrepare: false }, onPrepare() {} })),
    /Retry setup/
  );
});

test('requirements show people, machines and received progress without claiming proof verification', () => {
  const html = render(Requirements, {
    value: [
      {
        threshold: 2,
        total: 2,
        received: 1,
        approvers: [
          { ref: 'person-secret-ref', displayName: 'Alice', type: 'WEBAUTHN', received: true },
          { ref: 'machine-secret-ref', displayName: 'Treasury service', type: 'SIGNATURE', received: false }
        ]
      }
    ]
  });
  const text = visibleText(html);

  assert.match(text, /1 of 2 confirmations received/);
  assert.match(text, /Alice Person · Received/);
  assert.match(text, /Treasury service Machine · Waiting for API approval/);
  assert.doesNotMatch(text, /secret-ref|fingerprint|publicKey|verified/i);
});

test('equivalent per-action approvals appear once and a different machine stays separate', () => {
  const group = (source, publicKey64) => ({
    threshold: 1, total: 1, received: 0,
    details: { policyId: 'office-purchases', source },
    approvers: [{ type: 'SIGNATURE', key: { algorithm: 'ED25519', publicKey64 }, received: false }]
  });
  const html = render(Requirements, {
    value: [
      group('action[0]', 'key-1'),
      group('action[1]', 'key-1'),
      group('action[2]', 'key-2')
    ]
  });

  assert.equal(visibleText(html).match(/0 of 1 confirmations received/g)?.length, 2);
});

test('server availability flags are strict booleans and malformed credentials fail closed', () => {
  assert.equal(approvalStatus(base).canApprove, false);

  for (const value of [
    { ...base, canApprove: 'true' },
    { ...base, canPrepare: 'true' },
    { ...base, credentials: [{}] },
    { ...base, requirements: null }
  ])
    assert.throws(() => approvalStatus(value));
});

test('approval timing shows the remaining window, expiration and unknown deadlines honestly', () => {
  const now = Date.parse(base.serverTime);
  const active = render(ApprovalWindow, { deadline: now + 179_000, now });

  assert.match(visibleText(active), /Time left to approve 2:59/);
  assert.match(active, /role="timer"/);
  assert.match(visibleText(render(ApprovalWindow, { deadline: now, now })), /The approval window has expired/);
  assert.match(visibleText(render(ApprovalWindow, { deadline: null, now })), /Approval deadline is unavailable/);
  assert.doesNotMatch(visibleText(render(ApprovalWindow, { deadline: null, now })), /3:00|15:00/);
});

test('invitation links show the native session deadline and expire without offering a new ceremony', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: { location: { origin: 'http://localhost:4173' } }
  });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  });

  const value = {
    invitationId: 'invite',
    token: 'a'.repeat(43),
    metadata: { displayName: 'Alice' },
    expiresAt: '2026-10-15T12:05:00Z',
    serverTime: '2026-10-15T12:00:00Z',
    state: 'PENDING',
    reason: null
  };
  const active = render(InvitationReady, { value, onBack() {} });

  assert.match(visibleText(active), /Send this link to Alice/);
  assert.match(visibleText(active), /Use within 5:00/);
  assert.match(active, /href="http:\/\/localhost:4173\/invite#a{43}"/);

  const expired = render(InvitationReady, { value: { ...value, serverTime: value.expiresAt }, onBack() {} });

  assert.match(visibleText(expired), /Invitation expired/);
  assert.doesNotMatch(visibleText(expired), /Open invitation|Copy invitation link|24 hours/);
});

test('sign-in never asks for a token and expiry preserves open work', () => {
  const html = render(SignInPage, { onSignIn() {} });

  assert.match(visibleText(html), /Sign in to TKeeper.*Sign in/);
  assert.doesNotMatch(html, /<input|Connect|token|Demo/);

  const expired = render(SessionExpired, { busy: true, error: null, onSignIn() {}, onSignOut() {} });

  assert.match(visibleText(expired), /Your open work is still here/);
  assert.match(expired, /<button[^>]*disabled[^>]*>Waiting for sign-in/);
  assert.doesNotMatch(expired, /aria-label="Close"/);
});

test('the working app starts with real SSO and never renders the demo administrator', (t) => {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const url = new URL('http://localhost:4173/invite#' + 'a'.repeat(43));

  Object.defineProperty(globalThis, 'window', { configurable: true, value: { location: url } });
  t.after(() => {
    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  });

  const html = render(App);

  assert.match(visibleText(html), /Sign in to TKeeper/);
  assert.doesNotMatch(visibleText(html), /Connect to Hub|Demo workspace|Alex Morgan|Reset demo|Try an approval/);
});
