import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText, FULL_ACCESS } from './support/render.mjs';
import { NO_ACCESS } from '../src/constant/access.ts';
import {
  checkAuthorityAvailability,
  keyAccess,
  resourceAllowed,
  runtimeAccess,
  visiblePages
} from '../src/util/access.ts';
import { loadPolicyContext } from '../src/util/policy-lifecycle.ts';
import { operationSummary } from '../src/util/json.ts';
import { prepareCommand } from '../src/util/commands.ts';

const { ApproversPage } = await import('../src/component/approver/ApproversPage.tsx');
const { KeysPage } = await import('../src/component/key/KeysPage.tsx');
const { AuthorityFields } = await import('../src/component/key/AuthorityFields.tsx');
const { ConfigurationNotice } = await import('../src/component/system/ConfigurationNotice.tsx');
const { SigningPage } = await import('../src/component/workspace/SigningPage.tsx');
const { InventoryPage } = await import('../src/component/workspace/InventoryPage.tsx');

const hub = {
  example: false,
  request() {
    throw new Error('Rendering must not fetch protected resources.');
  }
};
const handlers = { hub, onOperation() {}, onConnect() {} };

test('an approver can read their own binding and assigned operations without any registry access', () => {
  for (const path of [
    '/v1/approvers/me',
    '/v1/operations',
    '/v1/operations/id/approvals',
    '/v1/approvers/invitations/secret',
    '/v1/capabilities',
    '/v1/system/peers'
  ])
    assert.equal(resourceAllowed(NO_ACCESS, path), true, path);

  for (const path of [
    '/v1/approvers',
    '/v1/approvers/alice',
    '/v1/approvers/invitations',
    '/v1/identities',
    '/v1/policies',
    '/v1/compliance/inventory',
    '/v1/expirations',
    '/v1/system/controls',
    '/v1/system/audit-sinks'
  ])
    assert.equal(resourceAllowed(NO_ACCESS, path), false, path);

  const html = render(ApproversPage, handlers, NO_ACCESS);

  assert.match(html, /aria-disabled="true"/);
  assert.match(visibleText(html), /Add approver/);
  assert.doesNotMatch(visibleText(html), /Refresh approvers|All types|Invitations|No approvers found/);
});

test('each protected resource has its own permission and scoped peer controls do not imply inventory', () => {
  const cases = [
    ['readApprovers', '/v1/approvers'],
    ['listInvitations', '/v1/approvers/invitations'],
    ['readAuthorities', '/v1/policies/templates'],
    ['identityList', '/v1/identities'],
    ['inventory', '/v1/compliance/inventory'],
    ['expiredInventory', '/v1/expirations'],
    ['systemControls', '/v1/system/controls'],
    ['auditSinks', '/v1/system/audit-sinks'],
    ['manageIntegrations', '/v1/integrations']
  ];

  for (const [action, path] of cases) {
    const access = { ...NO_ACCESS, actions: { [action]: true } };

    for (const [other, route] of cases)
      assert.equal(resourceAllowed(access, route), action === other, `${action}: ${route}`);
  }
});

test('permission checks reject external origins and noncanonical paths even with every action granted', () => {
  for (const path of [
    'https://evil.example/v1/session',
    '//evil.example/v1/session',
    '/v1/../auth/config',
    '/v1/%2e%2e/auth/config',
    '/v1/\\..\\auth/config',
    '/v1/session#fragment'
  ])
    assert.equal(resourceAllowed(FULL_ACCESS, path), false, path);

  assert.equal(resourceAllowed(FULL_ACCESS, '/v1/policies/registry/policy?tag=sha256%3A' + 'a'.repeat(64)), true);
});

test('unknown or malformed capabilities never enable actions', () => {
  assert.deepEqual(visiblePages(NO_ACCESS), []);

  const access = runtimeAccess({
    ...FULL_ACCESS,
    pages: { operations: true },
    features: ['unknown-module'],
    authorityTypes: []
  });

  assert.deepEqual(visiblePages(access), ['operations']);

  for (const patch of [
    { actions: { readApprovers: 'true' } },
    { pages: { keys: 1 } },
    { features: [null] },
    { serverTime: 'bad' }
  ])
    assert.throws(() => runtimeAccess({ ...FULL_ACCESS, ...patch }));

  assert.throws(() => keyAccess({ canSign: true }));
  assert.throws(() => checkAuthorityAvailability([{ id: 'arbitrary', oci: '' }], NO_ACCESS));
  assert.throws(() =>
    checkAuthorityAvailability([{ id: 'purchase', oci: 'oci://registry/authorities@sha256:abc' }], NO_ACCESS)
  );

  checkAuthorityAvailability(
    [{ id: 'purchase', type: 'custom', oci: 'oci://registry/authorities@sha256:abc' }],
    FULL_ACCESS
  );

  assert.throws(() =>
    checkAuthorityAvailability([{ id: 'evm', type: 'evm.transaction', oci: 'oci://registry/authorities@sha256:abc' }], {
      ...FULL_ACCESS,
      authorityTypes: ['custom']
    })
  );
});

test('public-key lookup and independent task tabs do not require listing or signing rights', () => {
  const publicOnly = { ...NO_ACCESS, actions: { readPublicKey: true } };
  const keys = render(KeysPage, handlers, publicOnly);

  assert.match(keys, /aria-label="Search keys by ID"/);
  assert.match(visibleText(keys), /Find a key/);
  assert.doesNotMatch(visibleText(keys), /All algorithms/);
  assert.match(visibleText(keys), /Create key/);
  assert.match(keys, /aria-disabled="true"/);

  const verify = visibleText(render(SigningPage, handlers, { ...NO_ACCESS, actions: { verifySignature: true } }));

  assert.match(verify, /Signed request/);
  assert.doesNotMatch(verify, /Sign request|Compose artifact|Signing authority|JSON editor/);
  assert.match(
    visibleText(render(SigningPage, handlers, { ...NO_ACCESS, actions: { sign: true, compose: true } })),
    /Sign a request/
  );

  const expiration = visibleText(
    render(InventoryPage, handlers, { ...NO_ACCESS, actions: { expiredInventory: true } })
  );

  assert.match(expiration, /Expiration/);
  assert.doesNotMatch(expiration, /Asset owner|Identity Keys/);
});

test('authority assignment hides unsupported types and the registry picker without read access', () => {
  const html = render(AuthorityFields, { hub, value: [{ id: '', oci: '' }], onChange() {} }, NO_ACCESS);

  assert.doesNotMatch(html, /<option[^>]*value="published"/);
  assert.match(visibleText(html), /Existing authority reference/);
});

test('authorities can load version history without attempting a forbidden inventory read', async () => {
  const calls = [];

  const context = await loadPolicyContext(
    {
      request: async (path) => {
        calls.push(path);

        return { body: { items: [], nextCursor: null } };
      }
    },
    'purchase',
    new AbortController().signal,
    false
  );

  assert.equal(calls.length, 1);
  assert.match(calls[0], /policies\/versions/);
  assert.equal(context.keys, null);
  assert.equal(context.usageError, null);
});

test('configuration warnings distinguish a mismatch, unavailable peers and real sensitive modules', () => {
  const mismatch = visibleText(
    render(ConfigurationNotice, {
      status: 'MISMATCH',
      mismatches: ['threshold', 'features'],
      dangerous: ['auth-dev', 'recovery:ecc']
    })
  );

  assert.match(mismatch, /threshold, modules/);
  assert.match(mismatch, /Reconfigure/);
  assert.match(mismatch, /Dev Auth/);
  assert.match(mismatch, /shared development token/);
  assert.match(mismatch, /rebuild missing key shares/);
  assert.doesNotMatch(mismatch, /unrestricted signing/);
  assert.match(
    visibleText(render(ConfigurationNotice, { status: 'INCOMPLETE' })),
    /cannot confirm that every peer supports/
  );
  assert.equal(visibleText(render(ConfigurationNotice, { status: 'CONSISTENT' })), '');
});

test('operation summaries retain native approval deadline and server clock separately from mandate expiry', () => {
  const value = {
    operationId: 'op',
    type: 'sign',
    state: 'WAITING_APPROVALS',
    version: 1,
    createdAt: '2026-10-15T10:00:00Z',
    updatedAt: '2026-10-15T10:00:00Z',
    expiresAt: '2026-10-15T10:15:00Z',
    approvalExpiresAt: '2026-10-15T10:03:00Z',
    serverTime: '2026-10-15T10:01:00Z'
  };

  assert.equal(operationSummary(value).serverTime, value.serverTime);
  assert.equal(operationSummary(value).approvalExpiresAt, value.approvalExpiresAt);
  assert.throws(() => operationSummary({ ...value, serverTime: 'not-a-date' }));
});

test('key creation rejects identifiers Keeper would reject before dispatch', () => {
  const draft = {
    action: 'create',
    keyId: 'treasury-production',
    algorithm: 'ED25519',
    authorities: [{ id: 'arbitrary', oci: '' }],
    policyChoice: 'none'
  };

  for (const keyId of ['treasury.production', 'UPPER', '/wallet', 'wallet--hot', 'wallet:hot:backup', 'a'.repeat(256)])
    assert.throws(() => prepareCommand({ ...draft, keyId }));

  assert.equal(prepareCommand({ ...draft, keyId: 'treasury:production' }).body.keyId, 'treasury:production');
});

test('core identity descriptions follow catalog access without any optional Keeper module', () => {
  const access = { ...NO_ACCESS, actions: { identityList: true }, features: [] };

  for (const path of ['/v1/identities', '/v1/identities/wallet/authorities/custom']) {
    assert.equal(resourceAllowed(access, path), true);
    assert.equal(resourceAllowed(NO_ACCESS, path), false);
  }
});
