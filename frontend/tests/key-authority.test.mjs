import test from 'node:test';
import assert from 'node:assert/strict';
import { assignedAuthoritySource, assignedKey, authorityDigest, pinnedAuthoritySource } from '../src/util/key-authority.ts';
import { parsePolicyDocument } from '../src/util/policy-document.ts';
import { POLICY_TEMPLATES } from '../src/constant/policy.ts';
import { readRoute, routePath } from '../src/util/route.ts';
import { safeReturnRoute } from '../src/util/auth.ts';

const digest = 'sha256:' + 'a'.repeat(64);
const first = { id: 'team/purchase', oci: `oci://registry.example/policies@${digest}` };
const second = { id: 'company-payment', oci: 'oci://registry.example/policies@sha256:' + 'b'.repeat(64) };
const row = { logicalId: 'treasury:signing', currentGeneration: 3, hasActiveKey: true, tampered: false, authorities: [first, second] };

const envelope = (value) => ({ inventory: { items: [value] } });

test('assigned authorities retain every exact reference and generation without selecting the first authority', () => {
  assert.deepEqual(assignedKey(envelope(row), row.logicalId), {
    keyId: row.logicalId,
    generation: 3,
    authorities: [first, second]
  });
  assert.equal(assignedKey({ inventory: { items: [] } }, row.logicalId), null);
  assert.deepEqual(assignedKey(envelope({ ...row, authorities: [{ id: 'arbitrary' }] }), row.logicalId).authorities, [
    { id: 'arbitrary', oci: null }
  ]);
});

test('a key binding cannot refer to another key, an invalid generation, mixed arbitrary signing or duplicate authorities', () => {
  for (const patch of [
    { logicalId: 'other-key' },
    { currentGeneration: 0 },
    { currentGeneration: '3' },
    { hasActiveKey: false },
    { tampered: true },
    { tampered: null },
    { tampered: 'false' },
    { authorities: [first, first] },
    { authorities: [first, { id: 'arbitrary' }] },
    { authorities: [{ id: 'arbitrary', oci: first.oci }] },
    { authorities: [{ id: 'purchase' }] },
    { authorities: [{ ...first, id: '<img src=x>' }] },
    { authorities: [{ ...first, oci: 'javascript:alert(1)' }] }
  ])
    assert.throws(() => assignedKey(envelope({ ...row, ...patch }), row.logicalId));

  assert.throws(() => assignedKey({ inventory: { items: [row, row] } }, row.logicalId));
});

test('assigned rules require the exact OCI reference, digest and authority ID regardless of a matching version label', () => {
  const document = parsePolicyDocument(POLICY_TEMPLATES[0].source, 'YAML').document;
  const source = { source: JSON.stringify({ ...document, id: first.id }), format: 'JSON' };
  const response = { source, oci: first.oci, digest };

  assert.deepEqual(assignedAuthoritySource(response, first), source);
  assert.deepEqual(pinnedAuthoritySource(response, first.oci, first.id, document.version), source);
  assert.throws(() => pinnedAuthoritySource(response, first.oci, first.id, 'different-version'));

  for (const patch of [
    { oci: second.oci },
    { digest: 'sha256:' + 'b'.repeat(64) },
    { source: { ...source, source: JSON.stringify({ ...document, id: 'different-authority' }) } }
  ])
    assert.throws(() => assignedAuthoritySource({ ...response, ...patch }, first));

  assert.throws(() => assignedAuthoritySource(response, { id: first.id, oci: null }));
});

test('only a digest-pinned OCI reference can select assigned rules and references cannot carry userinfo, queries or fragments', () => {
  assert.equal(authorityDigest(first.oci), digest);

  for (const value of [
    'javascript:alert(1)',
    'https://registry.example/policies@' + digest,
    'oci://user:secret@registry.example/policies@' + digest,
    first.oci + '?redirect=https://evil.example',
    first.oci + '#source',
    'oci://registry.example/policies:latest',
    'oci://registry.example/policies@sha256:short'
  ])
    assert.throws(() => authorityDigest(value), value);
});

test('key and assigned-authority routes round-trip every supported separator and ID boundary through SSO', () => {
  const keys = ['a', 'wallet-hot', 'treasury:signing', 'a'.repeat(255)];
  const authorities = ['a', 'office-purchase', 'team/payment', 'team:payment', 'team_payment', 'a'.repeat(255)];

  for (const keyId of keys) {
    const path = routePath('keys', keyId);

    assert.deepEqual(readRoute(new URL(path, 'https://hub.example')), { page: 'keys', selected: keyId });
    assert.equal(safeReturnRoute(path), path);

    for (const id of authorities) {
      const assigned = routePath('policies', id, keyId);

      assert.deepEqual(readRoute(new URL(assigned, 'https://hub.example')), { page: 'policies', selected: id, keyId });
      assert.equal(safeReturnRoute(assigned), assigned);
      assert.equal(safeReturnRoute(safeReturnRoute(assigned)), assigned);
      assert.equal(new URL(assigned, 'https://hub.example').origin, 'https://hub.example');
      assert.deepEqual(readRoute(new URL(routePath('policies', id), 'https://hub.example')), {
        page: 'policies',
        selected: id
      });
    }
  }
});

test('malformed route encodings, injected path separators and built-in arbitrary never open an assigned authority', () => {
  for (const suffix of [
    '%ZZ',
    '%E0%A4%A',
    '%2e%2e',
    '%253cscript%253e',
    'arbitrary',
    '%3Cimg%20src=x%3E',
    'a'.repeat(256),
    'team%2F..%2Fadmin'
  ])
    assert.equal(
      readRoute(new URL('/identity-keys/treasury/authorities/' + suffix, 'https://hub.example')).page,
      'not-found',
      suffix
    );

  for (const value of ['/', '//evil.example', '../other', 'wallet%2Fother', '<svg>', 'a'.repeat(256)])
    assert.equal(routePath('policies', first.id, value), '/not-found');

  for (const value of [
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/identity-keys/treasury/authorities/team%2Fpayment?redirect=evil'
  ])
    assert.equal(safeReturnRoute(value), '/keys');
});
