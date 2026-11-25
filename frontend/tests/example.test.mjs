import test from 'node:test';
import assert from 'node:assert/strict';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { POLICY_TEMPLATES } from '../src/constant/policy.ts';
import { currentKeySettings } from '../src/util/commands.ts';
import { parsePolicyDocument } from '../src/util/policy-document.ts';

test('policy revisions prevent stale saves and releases retain their source', async () => {
  const hub = new ExampleHub();
  const initial = (await hub.request('/v1/policies/draft?id=typed-purchase')).body;
  const source = initial.source.replace('version = "1"', 'version = "2"');
  const saved = (
    await hub.request('/v1/policies/draft?id=typed-purchase', {
      method: 'PUT',
      body: { source, format: initial.format, revision: initial.revision }
    })
  ).body;

  assert.equal(saved.revision, initial.revision + 1);
  await assert.rejects(
    hub.request('/v1/policies/draft?id=typed-purchase', {
      method: 'PUT',
      body: { source, format: initial.format, revision: initial.revision }
    }),
    { code: 'REVISION_CONFLICT' }
  );

  const release = (
    await hub.request('/v1/policies/publish?id=typed-purchase', { method: 'POST', body: { revision: saved.revision } })
  ).body;

  assert.equal(release.state, 'PUBLISHED');
  assert.match(release.oci, /^oci:\/\/.*@sha256:[a-f0-9]{64}$/);

  const changed = source.replace('100.00', '200.00');

  await hub.request('/v1/policies/draft?id=typed-purchase', {
    method: 'PUT',
    body: { source: changed, format: initial.format, revision: saved.revision }
  });

  const retained = (await hub.request(`/v1/policies/versions/${release.releaseId}/source`)).body;

  assert.equal(retained.source, source);
  await assert.rejects(
    hub.request('/v1/policies/publish?id=typed-purchase', { method: 'POST', body: { revision: saved.revision + 1 } }),
    { code: 'VERSION_CONFLICT' }
  );
});

test('demo operations cannot execute with synthetic or imported approval proofs', async () => {
  const hub = new ExampleHub();

  const response = await hub.request('/v1/keys/rotate', {
    method: 'POST',
    body: { keyId: 'treasury-production', generation: 4, authorities: [], algorithm: 'ED25519' }
  });

  assert.equal(response.status, 202);

  const path = `/v1/operations/${response.body.operationId}/execute`;

  await assert.rejects(hub.request(path, { method: 'POST', body: {} }), { code: 'APPROVALS_REQUIRED' });
  await assert.rejects(hub.request(path, { method: 'POST', body: { proofs: [{ signature64: 'demo' }] } }), {
    code: 'PROOF_IMPORT_UNSUPPORTED'
  });

  const keys = (await hub.request('/v1/identities')).body.result.items;

  assert.equal(keys.find((key) => key.keyId === 'treasury-production').generation, 4);
});

test('demo policies report local validation limitations and unknown routes fail', async () => {
  const hub = new ExampleHub();

  const result = await hub.request('/v1/policies/validate', {
    method: 'POST',
    body: { source: POLICY_TEMPLATES[0].source, format: 'YAML' }
  });

  assert.equal(result.body.valid, true);
  assert.deepEqual(
    result.body.authority.policy,
    parsePolicyDocument(POLICY_TEMPLATES[0].source, 'YAML').document.policy
  );
  await assert.rejects(hub.request('/v1/missing'), { code: 'NOT_FOUND' });
});

test('demo inventory restores native authority, policy and owner settings', async () => {
  const hub = new ExampleHub();
  const seed = (await hub.request('/v1/compliance/inventory?logicalId=treasury-production&historical=false&limit=1'))
    .body;
  const settings = currentKeySettings(seed, 'treasury-production');

  assert.deepEqual(settings.authorities, [
    { id: 'typed-purchase', oci: 'oci://registry.example/tkeeper/authorities@sha256:' + '1'.repeat(64) }
  ]);
  assert.equal(settings.generation, '4');
  assert.equal(settings.assetOwner, 'Treasury');
  assert.equal(JSON.parse(settings.policy).fourEye.m, 2);
  assert.equal(JSON.parse(settings.policy).fourEye.keys.length, 3);

  const authorities = [{ id: 'purchase', oci: 'oci://registry.example/authorities/purchase@sha256:' + 'b'.repeat(64) }];

  await hub.request('/v1/keys', {
    method: 'POST',
    body: {
      keyId: 'demo.purchase',
      algorithm: 'P256',
      authorities,
      policy: { allowHistoricalProcess: false },
      assetOwner: 'Operations'
    }
  });

  const created = (await hub.request('/v1/compliance/inventory?logicalId=demo.purchase&assetOwner=Operations')).body;
  const restored = currentKeySettings(created, 'demo.purchase');

  assert.deepEqual(restored.authorities, authorities);
  assert.deepEqual(JSON.parse(restored.policy), { allowHistoricalProcess: false });
  assert.equal(restored.assetOwner, 'Operations');

  const wrongOwner = (await hub.request('/v1/compliance/inventory?logicalId=demo.purchase&assetOwner=Treasury')).body;

  assert.equal(wrongOwner.inventory.items.length, 0);
});
