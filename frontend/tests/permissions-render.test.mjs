import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText } from './support/render.mjs';
import { NO_ACCESS } from '../src/constant/access.ts';
import { NEW_POLICY_SOURCE } from '../src/constant/policy.ts';
import { policyCapabilities } from '../src/util/policy.ts';
import { operationPage } from '../src/util/json.ts';
import { VERDICT_FIELDS } from '../src/constant/verdict-catalog.ts';

const { ActionButton } = await import('../src/component/common/ActionButton.tsx');
const { KeysPage } = await import('../src/component/key/KeysPage.tsx');
const { ApproversPage, RegisterApprover } = await import('../src/component/approver/ApproversPage.tsx');
const { SigningPage } = await import('../src/component/workspace/SigningPage.tsx');
const { PolicyEditor } = await import('../src/component/policy/PolicyEditor.tsx');
const { PolicyRegistry } = await import('../src/component/policy/PolicyRegistry.tsx');
const { OperationsTable } = await import('../src/component/operation/OperationsPage.tsx');

const hub = {
  example: false,
  request() {
    throw new Error('A denied view must not fetch protected data while rendering.');
  }
};
const handlers = { hub, onOperation() {}, onConnect() {} };

function deniedAction(html, label) {
  const button = [...html.matchAll(/<button\b([^>]*)>([\s\S]*?)<\/button>/g)].find((match) =>
    visibleText(match[2]).includes(label)
  );

  assert.ok(button, label);
  assert.match(button[1], /aria-disabled="true"/);

  const description = /aria-describedby="([^"]+)"/.exec(button[1]);

  assert.ok(description, label);
  assert.ok(html.includes(`id="${description[1]}"`), label);
}

test('denied actions stay focusable and explain the restriction through an associated tooltip', () => {
  const html = render(ActionButton, {
    reason: 'You don’t have permission to publish authorities.',
    children: 'Publish'
  });

  deniedAction(html, 'Publish');

  assert.match(html, /role="tooltip"/);
  assert.doesNotMatch(html, /<button[^>]*\sdisabled/);
  assert.equal(visibleText(html), 'Publish');
});

test('key, approver and signing screens keep denied actions visible', () => {
  const access = { ...NO_ACCESS, actions: { createKey: false, importKey: false, registerApprover: false } };
  const keys = render(KeysPage, handlers, access);

  deniedAction(keys, 'Create key');
  deniedAction(keys, 'Import key');
  deniedAction(render(ApproversPage, handlers, access), 'Add approver');
  deniedAction(render(RegisterApprover, { hub, onBack() {}, onComplete() {} }, access), 'Create invitation');

  const signing = render(SigningPage, handlers, access);

  for (const label of ['Sign', 'Compose', 'Verify']) deniedAction(signing, label);
});

test('policy readers can inspect a draft but its edit action stays disabled', () => {
  const capabilities = {
    read: true,
    write: false,
    publish: false,
    registryConfigured: true,
    registryUrl: 'https://registry:15000',
    repository: 'tkeeper/authorities',
    authorityTypes: ['custom'],
    maxSourceBytes: 1024 * 1024
  };
  const html = render(PolicyEditor, {
    hub,
    capabilities,
    initial: {
      id: 'office-purchase',
      type: 'custom',
      version: '1',
      revision: 3,
      source: NEW_POLICY_SOURCE,
      format: 'YAML'
    },
    help: null,
    onBack() {},
    onSaved() {},
    onHistory() {},
    onConnect() {}
  });

  deniedAction(html, 'Edit');

  assert.match(visibleText(html), /Version label 1/);
  assert.doesNotMatch(visibleText(html), /Revision 3/);

  const registry = render(PolicyRegistry, { hub, capabilities, onImported() {} });

  assert.doesNotMatch(registry, /registry:15000|tkeeper\/authorities|Published reference/);
  assert.equal(policyCapabilities({ verdictVersion: 'test', read: true, write: true }).publish, false);
});

test('operation pages retain requester and personal approval state without exposing request bodies', () => {
  const row = {
    operationId: 'op',
    type: 'dkg',
    state: 'SUCCEEDED',
    version: 2,
    createdAt: '2026-10-16T01:00:00Z',
    updatedAt: '2026-10-16T01:01:00Z',
    expiresAt: '2026-10-16T01:02:00Z',
    mode: 'ROTATE',
    keyId: 'wallet',
    owner: { issuer: 'sso', subject: 'Alice' },
    receivedByMe: true,
    request: { privateKey: 'must-not-leak' }
  };
  const page = operationPage({
    items: [row],
    pendingCount: 0,
    nextCursor: 'next',
    approvalParticipant: true,
    canReadAll: true
  });

  assert.equal(page.nextCursor, 'next');
  assert.equal(page.items[0].owner.subject, 'Alice');
  assert.equal(page.items[0].receivedByMe, true);
  assert.equal('request' in page.items[0], false);

  const html = render(OperationsTable, { items: page.items, onSelect() {} });

  assert.match(visibleText(html), /Rotate Key wallet Alice Your confirmation received/);
  assert.doesNotMatch(html, /must-not-leak/);
});

test('field descriptions explain values and retain useful units instead of repeating field labels', () => {
  const fields = Object.values(VERDICT_FIELDS).flat();

  for (const field of fields)
    assert.doesNotMatch(
      field.description,
      /not just the first|Shared summary across|config\.(?:effects|merchants|methods)/
    );

  assert.match(VERDICT_FIELDS['evm.transaction'].find((field) => field.path === 'value').description, /wei/);
  assert.match(
    VERDICT_FIELDS['bitcoin.transaction'].find((field) => field.path === 'vsize').description,
    /virtual bytes/
  );
  assert.match(
    VERDICT_FIELDS['x509.tbs-certificate'].find((field) => field.path === 'extensions.extKeyUsage.serverAuth')
      .description,
    /TLS server/
  );
});
