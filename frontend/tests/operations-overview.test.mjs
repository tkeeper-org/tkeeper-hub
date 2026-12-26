import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { render } from './support/render.mjs';
import { EVM_CODE_INTENTS, INTENT_KIND_PREFIX, INTENT_OPERATION_LABELS, KEY_OPERATION_LABELS, OPERATION_TYPE_OPTIONS } from '../src/constant/operation-kind.ts';
import { TYPE_LABELS } from '../src/constant/ui.ts';
import { filterSelectOptions } from '../src/util/select.ts';
import { matchesOperationKind, operationKind, operationTitle, operationTypeOptions } from '../src/util/operation.ts';
import { changedSigningConditions, signingRuleChanges } from '../src/util/signing-policy-changes.ts';

const { OperationCounters } = await import('../src/component/operation/OperationCounters.tsx');
const { OperationsTable } = await import('../src/component/operation/OperationsPage.tsx');
const { OperationPolicies } = await import('../src/component/operation/OperationPolicies.tsx');
const { readRoute } = await import('../src/util/route.ts');

test('Operations is the home page and its overview keeps exact accessible totals', () => {
  assert.deepEqual(readRoute({ pathname: '/', hash: '' }), { page: 'operations', selected: null });

  const value = { total: 1200, blocked: 1100, requiresReview: 15 };
  const { document } = new JSDOM(render(OperationCounters, { value })).window;

  assert.deepEqual([...document.querySelectorAll('dt')].map((item) => item.textContent),
    ['Total operations', 'Blocked', 'Requires review']);
  assert.deepEqual([...document.querySelectorAll('dd [aria-hidden]')].map((item) => item.textContent), ['1.2k', '1.1k', '15']);
  assert.deepEqual([...document.querySelectorAll('.sr-only')].map((item) => item.textContent), ['1,200', '1,100', '15']);
  assert.deepEqual([...document.querySelectorAll('.operation-counter')].map((item) => item.dataset.tone),
    ['total', 'blocked', 'review']);
});

test('known operation types belong to one category and common names find the correct type', () => {
  const kinds = OPERATION_TYPE_OPTIONS.map((option) => option.value);
  const knownKinds = [
    ...Object.keys(INTENT_OPERATION_LABELS).filter((name) => !EVM_CODE_INTENTS.has(name)).map((name) => INTENT_KIND_PREFIX + name),
    'evm',
    ...Object.keys(KEY_OPERATION_LABELS),
    ...Object.keys(TYPE_LABELS).filter((kind) => kind !== 'sign')
  ];

  assert.deepEqual(kinds.sort(), knownKinds.sort());
  for (const [query, expected] of [['BTC', 'intent:bitcoin.transaction'], ['Soroban', 'intent:xlm.transaction'],
    ['MCP', 'intent:custom'], ['create key', 'key.create']]) {
    assert.deepEqual(filterSelectOptions(OPERATION_TYPE_OPTIONS, query).map((item) => item.value), [expected]);
  }
});

test('agentic payments and certificate signing have dedicated categories', () => {
  const kindsIn = (category) => OPERATION_TYPE_OPTIONS.filter((item) => item.group === category).map((item) => item.value);

  assert.deepEqual(kindsIn('Agentic Payments'), ['intent:ap2.mandate', 'intent:mcintent.mandate']);
  assert.deepEqual(kindsIn('Certificates'), ['intent:x509.tbs-certificate', 'intent:ssh.certificate']);
  assert.deepEqual(kindsIn('Tokens'), ['intent:jwt.claims']);
  assert.deepEqual(kindsIn('Calls'), ['intent:custom']);
  assert.deepEqual(OPERATION_TYPE_OPTIONS.filter(({ group }) => group === 'Blockchain').map(({ label }) => label),
    ['EVM', 'Bitcoin', 'XRP', 'Solana', 'Stellar', 'TRON']);
  assert.deepEqual(kindsIn('Other'), ['intent:arbitrary']);
});

test('installed Keeper modules determine which signing types appear in operation filters', () => {
  const access = { authorityTypes: ['evm.2612', 'bitcoin.transaction'], builtinAuthorities: [], features: [] };
  const available = operationTypeOptions(access);
  assert.deepEqual(available.filter(({ group }) => group === 'Blockchain').map(({ value }) => value),
    ['evm', 'intent:bitcoin.transaction']);
  assert.ok(available.some(({ value }) => value === 'key.create'));
  assert.ok(!available.some(({ value }) => value === 'key.refresh'));

  const extended = operationTypeOptions({ ...access, builtinAuthorities: ['arbitrary'], features: ['mandate'] });
  assert.ok(extended.some(({ value }) => value === 'key.refresh'));
  assert.deepEqual(extended.filter(({ group }) => group === 'Other').map(({ value }) => value), ['intent:arbitrary']);
});

test('the EVM filter includes transaction, permit, authorization and delegation intents', () => {
  for (const intent of EVM_CODE_INTENTS) assert.ok(matchesOperationKind(`intent:${intent}`, 'evm'));
  assert.ok(!matchesOperationKind('intent:tron.transaction', 'evm'));
  assert.deepEqual(filterSelectOptions(OPERATION_TYPE_OPTIONS, 'ERC 3009').map(({ value }) => value), ['evm']);
});

test('signing and composing display and filter by the same intent', () => {
  const request = { command: { type: 'xlm.transaction' } };

  for (const type of ['sign', 'compose']) {
    assert.equal(operationKind(type, request), 'intent:xlm.transaction');
    assert.equal(operationTitle({ type, request }), 'Stellar Transaction');
    assert.equal(operationTitle({ type }), 'Other signing');
  }
});

test('operation rows identify contract calls, EVM signatures and certificate signing', () => {
  const items = [
    { type: 'sign', kind: 'intent:bitcoin.transaction' },
    { type: 'sign', kind: 'intent:xlm.transaction', codeCall: true },
    { type: 'sign', kind: 'intent:tron.transaction', codeCall: true },
    { type: 'sign', kind: 'intent:evm.transaction', codeCall: true },
    { type: 'sign', kind: 'intent:evm.transaction' },
    { type: 'sign', kind: 'intent:evm.2612' },
    { type: 'sign', kind: 'intent:evm.3009' },
    { type: 'sign', kind: 'intent:solana.transaction', codeCall: true },
    { type: 'sign', kind: 'intent:ap2.mandate' },
    { type: 'sign', kind: 'intent:x509.tbs-certificate' },
    { type: 'sign', kind: 'intent:custom' },
    { type: 'dkg', kind: 'key.create' }
  ].map((item, index) => ({ ...item, operationId: String(index), state: 'SUCCEEDED', createdAt: '2026-11-24T00:00:00Z' }));
  const { document } = new JSDOM(render(OperationsTable, { items, onSelect() {} })).window;

  assert.deepEqual([...document.querySelectorAll('.cell-title')].map((item) => item.textContent), [
    'Bitcoin Transaction', 'Stellar Contract Call', 'TRON Contract Call', 'EVM Contract Call', 'EVM Transaction',
    'ERC-2612 permit', 'ERC-3009 authorization', 'Solana Program Call', 'AP2 payment', 'Certificate Signing',
    'Call', 'Generate Key'
  ]);
  assert.deepEqual([...document.querySelectorAll('[data-brand]')].map((item) => item.dataset.brand),
    ['bitcoin', 'stellar', 'tron', 'evm', 'evm', 'evm', 'evm', 'solana', 'google']);
  assert.deepEqual([...document.querySelectorAll('[data-brand]:has(.operation-code-icon)')].map((item) => item.dataset.brand),
    ['stellar', 'tron', 'evm', 'evm', 'evm', 'evm', 'solana']);
  assert.ok(document.querySelector('.lucide-file-badge'));
});

test('policy overview shows proposed, added, updated and removed versions using the saved generation', () => {
  const policy = (id, version, digest) => ({ id, version, reference: 'oci://policy.example/team/wallet@sha256:' + digest.repeat(64) });
  const unchanged = policy('stable-policy', '1', 'a');
  const before = [unchanged, policy('wallet-approval', '1', 'b'), policy('old-policy', '1', 'c')];
  const policies = [unchanged, { ...policy('wallet-approval', '2', 'd'), type: 'xrp.transaction' }, policy('added-policy', '1', 'e')];
  const baseline = { generation: 3, policies: before };
  const html = render(OperationPolicies, { policies, baseline, replacement: true });
  const { document } = new JSDOM(html).window;

  assert.equal(document.querySelector('h2').textContent, 'Authorities');
  assert.equal(document.querySelector('.operation-policy-intro p').textContent, '1 added · 1 updated · 1 removed · 1 unchanged');
  assert.match(render(OperationPolicies, { policies: before, baseline, replacement: true }), /No authority changes/);
  assert.match(html, /Version 1 → Version 2/);
  assert.equal(document.querySelector('.operation-policy-row [data-brand="xrp"]')?.dataset.brand, 'xrp');
  assert.match(html, /Show 1 unchanged/);
  assert.equal(document.querySelectorAll('li').length, 3);
  assert.match(render(OperationPolicies, { policies, replacement: true }), /Previous authorities are unavailable/);
  assert.match(render(OperationPolicies, { policies }), /<h2>Authorities<\/h2>/);
});

test('long authority lists show a short preview with access to the complete list', () => {
  const policies = Array.from({ length: 6 }, (_, index) => ({
    id: `service-${index}`, version: '1', reference: `oci://policy.example/service@sha256:${String(index).repeat(64)}`
  }));
  const { document } = new JSDOM(render(OperationPolicies, { policies })).window;

  assert.equal(document.querySelector('.operation-policy-intro p').textContent, '6 authorities for this key');
  assert.equal(document.querySelectorAll('.operation-policy-list li').length, 3);
  assert.equal(document.querySelector('.intent-list-disclosure > button').textContent, 'View 6 authorities');
  assert.equal(document.querySelector('.intent-list-disclosure > button').getAttribute('aria-haspopup'), 'dialog');
});

test('policy comparison identifies rule edits without treating formatting or version bumps as changes', () => {
  const source = (version, rules) => ({ format: 'EDICT', source: `language "edict-v1"
    authority "treasury" {
      intent = "x509.tbs-certificate"
      version = "${version}"
      policy "limits" {
        default deny
        ${rules.join('\n')}
      }
    }` });
  const underLimit = 'allow "under-limit" when {\n version < 10\n }';
  const blocked = 'deny "blocked" when {\n version > 99\n }';
  const before = source('1', [underLimit, blocked]);
  const after = source('2', [underLimit.replace('10', '12'), 'allow "known" when {\n version == 20\n }']);
  const reordered = source('3', [blocked, underLimit]);
  const formatted = source('4', [underLimit.replace(' < ', '<'), blocked.replace(' > ', '>')]);

  const diff = signingRuleChanges(before, after);
  assert.deepEqual(diff.changes.map(({ kind }) => kind), ['updated', 'added', 'removed']);
  assert.equal(diff.settingsChanged, false);
  assert.equal(signingRuleChanges(before, reordered).orderChanged, true);
  assert.deepEqual(signingRuleChanges(before, formatted).changes, []);
});

test('rule comparison can show only changed clauses while preserving effect and ordering changes', () => {
  const source = (rule) => ({ format: 'EDICT', source: `language "edict-v1"
    authority "service" {
      intent = "x509.tbs-certificate"
      version = "1"
      policy "names" {
        ${rule}
      }
    }` });
  const rule = `allow "service-name" when {
    version == 3
    subject.commonName == "api.svc.test"
    extensions.keyUsage.digitalSignature
  }`;
  const previous = source(rule);
  const caseChange = (next) => {
    const [change] = signingRuleChanges(previous, source(next)).changes;

    return changedSigningConditions(change.before, change.after);
  };

  const delta = caseChange(rule.replace('api.svc.test', 'payments.svc.test'));
  assert.equal(delta.unchanged, 2);
  assert.deepEqual(delta.removed.map(({ text }) => text), ['subject.commonName == "api.svc.test"']);
  assert.deepEqual(delta.added.map(({ text }) => text), ['subject.commonName == "payments.svc.test"']);
  assert.equal(caseChange(rule.replace('allow', 'deny').replace('api.svc.test', 'payments.svc.test')), null);
  assert.equal(caseChange(rule.replace('version == 3\n', '').replace('extensions.keyUsage.digitalSignature',
    'extensions.keyUsage.digitalSignature\n    version == 3')), null);
});
