import assert from 'node:assert/strict';
import test from 'node:test';
import { ApiError } from '../src/exception/ApiError.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import {
  latestPublishedVersion,
  loadPolicyContext,
  nextPolicyVersion,
  policyKeyUsage,
  withPolicyVersion
} from '../src/util/policy-lifecycle.ts';

const release = (version, oci = `oci://registry.example/policies@sha256:${version.repeat(64).slice(0, 64)}`) => ({
  id: 'purchase',
  releaseId: version,
  version,
  oci,
  state: 'PUBLISHED',
  type: 'custom',
  format: 'YAML',
  sourceDigest: 'sha256:' + 'a'.repeat(64),
  registryUrl: 'https://registry.example',
  repository: 'policies',
  digest: 'sha256:' + 'a'.repeat(64),
  createdAt: '2026-10-01T00:00:00Z',
  publishedAt: '2026-10-01T00:00:00Z',
  createdByIssuer: 'demo',
  createdBySubject: 'alex'
});

const result = (body) => ({ status: 200, body, etag: null, warnings: [] });

test('latest publication uses publication time even when an older prepared release was retried', () => {
  const old = release('1');
  const recent = { ...release('2'), publishedAt: '2026-10-02T00:00:00Z' };
  const pending = { ...release('3'), state: 'PENDING', publishedAt: null, createdAt: '2026-10-04T00:00:00Z' };

  for (const rows of [
    [old, recent, pending],
    [pending, recent, old],
    [recent, old]
  ])
    assert.equal(latestPublishedVersion(rows), recent);

  const retried = { ...old, publishedAt: '2026-10-05T00:00:00Z' };

  assert.equal(latestPublishedVersion([recent, pending, retried]), retried);
  assert.equal(latestPublishedVersion([pending]), null);
});

test('a proposed next version uses integers and avoids every published or pending version', () => {
  assert.equal(nextPolicyVersion([release('1'), release('2')], '2'), '3');
  assert.equal(nextPolicyVersion([release('1.0.0')], '1.0.0'), '2');
  assert.equal(nextPolicyVersion([release('1'), { ...release('8'), state: 'PENDING' }], '2'), '9');
  assert.equal(nextPolicyVersion([release('9007199254740993')], '9007199254740993'), '9007199254740994');
});

test('creating a next version preserves YAML comments, anchors and every other source byte', () => {
  const source =
    '# Owned by Treasury\nschemaVersion: verdict.authority/v1\nid: purchase\ntype: custom\nversion: 1 # reviewed\nconfig: { fields: { purpose: {type: string} } }\npolicy:\n  id: rules\n  fallback: DENY\n  variables: { recipients: &recipients [office,backup] }\n  allow: [{id: permitted, where: ["purpose in recipients"]}]\nmetadata: { notes: *recipients }\n';
  const next = withPolicyVersion({ source, format: 'YAML' }, '2');

  assert.equal(next.source, source.replace('version: 1 # reviewed', 'version: "2" # reviewed'));
  assert.equal(next.format, 'YAML');

  const json = '{"id":"purchase", "version" : "1", "metadata":{"note":"version: 1"}}';

  assert.equal(
    withPolicyVersion({ source: json, format: 'JSON' }, '2').source,
    '{"id":"purchase", "version" : "2", "metadata":{"note":"version: 1"}}'
  );
});

test('current key usage matches exact immutable references rather than authority names or tags', () => {
  const versions = [release('1'), release('2')];
  const items = [
    {
      logicalId: 'treasury',
      currentGeneration: 3,
      hasActiveKey: true,
      authorities: [{ id: 'purchase', oci: versions[0].oci }]
    },
    {
      logicalId: 'payments',
      currentGeneration: 1,
      hasActiveKey: true,
      authorities: [{ id: 'purchase', oci: versions[1].oci }]
    },
    {
      logicalId: 'external',
      currentGeneration: 2,
      hasActiveKey: true,
      authorities: [{ id: 'purchase', oci: 'oci://other.example/policy@sha256:' + 'f'.repeat(64) }]
    },
    {
      logicalId: 'deleted',
      currentGeneration: 1,
      hasActiveKey: false,
      authorities: [{ id: 'purchase', oci: versions[0].oci }]
    },
    {
      logicalId: 'unrelated',
      currentGeneration: 1,
      hasActiveKey: true,
      authorities: [{ id: 'other', oci: versions[0].oci }]
    }
  ];

  assert.deepEqual(policyKeyUsage(items, 'purchase', versions), [
    { keyId: 'treasury', generation: 3, oci: versions[0].oci, version: '1' },
    { keyId: 'payments', generation: 1, oci: versions[1].oci, version: '2' },
    { keyId: 'external', generation: 2, oci: items[2].authorities[0].oci, version: null }
  ]);
  assert.throws(
    () =>
      policyKeyUsage([{ logicalId: 'unknown', currentGeneration: 1, authorities: ['purchase'] }], 'purchase', versions),
    /complete/
  );
});

test('all inventory and version pages are checked; missing inventory permission stays unknown', async () => {
  const calls = [];
  const version = release('1');
  const hub = {
    request: async (path) => {
      calls.push(path);

      if (path.startsWith('/v1/policies/versions')) return result({ items: [version], nextCursor: null });
      if (path.includes('lastSeen='))
        return result({
          inventory: {
            items: [{ logicalId: 'second', currentGeneration: 1, authorities: [{ id: 'purchase', oci: version.oci }] }]
          },
          nextCursor: null,
          hasMore: false
        });

      return result({
        inventory: {
          items: [{ logicalId: 'first', currentGeneration: 4, authorities: [{ id: 'purchase', oci: version.oci }] }]
        },
        nextCursor: 'second-page',
        hasMore: true
      });
    }
  };

  const context = await loadPolicyContext(hub, 'purchase', new AbortController().signal);

  assert.equal(context.keys.length, 2);
  assert.ok(calls.some((path) => path.includes('historical=false')));
  assert.ok(calls.some((path) => path.includes('lastSeen=second-page')));

  const unavailable = await loadPolicyContext(
    {
      request: (path) =>
        path.startsWith('/v1/policies')
          ? Promise.resolve(result({ items: [version], nextCursor: null }))
          : Promise.reject(new Error('Inventory access denied.'))
    },
    'purchase',
    new AbortController().signal
  );

  assert.equal(unavailable.keys, null);
  assert.equal(unavailable.versions[0].version, '1');
  assert.equal(unavailable.usageError.message, 'Inventory access denied.');
});

test('publishing a changed draft never updates a key or the source of its previous published version', async () => {
  const hub = new ExampleHub();
  const id = 'typed-purchase';
  const first = (await hub.request(`/v1/policies/versions?id=${id}`)).body.items[0];
  const originalSource = (await hub.request(`/v1/policies/versions/${first.releaseId}/source`)).body;

  await hub.request('/v1/keys', {
    method: 'POST',
    body: { keyId: 'lifecycle-test', algorithm: 'ED25519', authorities: [{ id, oci: first.oci }], policy: null }
  });

  const draft = (await hub.request(`/v1/policies/draft?id=${id}`)).body;
  const next = withPolicyVersion(draft, '2');
  const saved = (
    await hub.request(`/v1/policies/draft?id=${id}`, { method: 'PUT', body: { ...next, revision: draft.revision } })
  ).body;
  const second = (
    await hub.request(`/v1/policies/publish?id=${id}`, { method: 'POST', body: { revision: saved.revision } })
  ).body;

  assert.notEqual(second.oci, first.oci);
  assert.deepEqual((await hub.request(`/v1/policies/versions/${first.releaseId}/source`)).body, originalSource);

  const inventory = (await hub.request('/v1/compliance/inventory?logicalId=lifecycle-test&historical=false')).body
    .inventory.items[0];

  assert.equal(inventory.currentGeneration, 1);
  assert.deepEqual(inventory.authorities, [{ id, oci: first.oci }]);

  const changedSameVersion = { ...next, source: next.source + '\n// Changed bytes\n', revision: saved.revision };
  const conflicting = (await hub.request(`/v1/policies/draft?id=${id}`, { method: 'PUT', body: changedSameVersion }))
    .body;

  await assert.rejects(
    hub.request(`/v1/policies/publish?id=${id}`, { method: 'POST', body: { revision: conflicting.revision } }),
    (error) => error instanceof ApiError && error.status === 409
  );
});
