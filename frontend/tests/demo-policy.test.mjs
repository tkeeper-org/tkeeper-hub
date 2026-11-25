import test from 'node:test';
import assert from 'node:assert/strict';
import { ExampleHub } from './support/example/service/ExampleHub.ts';

async function release(hub, id) {
  return (await hub.request('/v1/policies/versions?id=' + id)).body.items[0];
}

async function key(hub, keyId, policyId, policy) {
  const published = await release(hub, policyId);
  await hub.request('/v1/keys', {
    method: 'POST',
    body: {
      keyId,
      algorithm: 'ED25519',
      authorities: [{ id: policyId, oci: published.oci }],
      ...(policy ? { policy } : {})
    }
  });

  return published;
}

function request(keyId, authorityId, amount = '10.00', extras = {}) {
  return {
    keyId,
    command: {
      type: 'custom',
      authorityId,
      artifact: {
        scheme: 'ED25519',
        typed: { recipient: 'office-shop', currency: 'USD', amount: Number(amount), ...extras }
      }
    }
  };
}

function sign(hub, body, path = '/v1/signatures') {
  return hub.request(path, { method: 'POST', body });
}

test('demo journals direct commands and failures without retaining private input or duplicating approval workflows', async () => {
  const hub = new ExampleHub();

  await hub.request('/v1/keys/import', {
    method: 'POST',
    body: { keyId: 'demo.journal', algorithm: 'ED25519', privateKey64: 'private-input' }
  });

  await assert.rejects(
    hub.request('/v1/keys/import', { method: 'POST', body: { keyId: 'demo.journal', privateKey64: 'private-input' } }),
    { code: 'KEY_EXISTS' }
  );

  const page = (await hub.request('/v1/operations?search=demo.journal')).body;

  assert.equal(page.items.length, 2);
  assert.deepEqual(page.items.map((item) => item.state).sort(), ['FAILED', 'SUCCEEDED']);

  for (const row of page.items) {
    const detail = (await hub.request('/v1/operations/' + row.operationId)).body;

    assert.equal(detail.approvalWorkflow, false);
    assert.equal(detail.response, null);
    assert.doesNotMatch(JSON.stringify(detail), /private-input|privateKey64/);
  }

  const pending = await hub.request('/v1/keys/rotate', {
    method: 'POST',
    body: {
      keyId: 'treasury-production',
      generation: 4,
      algorithm: 'ED25519',
      policy: { fourEye: { m: 1, n: 1, keys: [{ ref: 'manager' }], mode: 'STRICT' } }
    }
  });

  assert.equal(pending.status, 202);
  assert.equal((await hub.request('/v1/operations?search=' + pending.body.operationId)).body.items.length, 1);
});

test('demo signing and composing enforce exact published purchase boundaries and deny precedence', async () => {
  const hub = new ExampleHub();

  await key(hub, 'demo.purchase', 'typed-purchase');

  assert.equal((await sign(hub, request('demo.purchase', 'typed-purchase', '100.00'))).status, 200);

  for (const body of [
    request('demo.purchase', 'typed-purchase', '0'),
    request('demo.purchase', 'typed-purchase', '100.0001'),
    request('demo.purchase', 'typed-purchase', '10', { urgent: true }),
    request('demo.purchase', 'typed-purchase', '10', { recipient: 'other-shop' }),
    request('demo.purchase', 'typed-purchase', '10', { currency: 'EUR' })
  ]) {
    await assert.rejects(sign(hub, body), { status: 403, code: 'POLICY_DENIED' });
    await assert.rejects(sign(hub, body, '/v1/signatures/compose'), { status: 403, code: 'POLICY_DENIED' });
  }
});

test('demo requests collect only matching authority approvals, with actual thresholds and credentials', async () => {
  const hub = new ExampleHub();

  await key(hub, 'demo.approved', 'typed-approvals');

  assert.equal((await sign(hub, request('demo.approved', 'typed-approvals', '30.00'))).status, 200);

  const reviewed = await sign(hub, request('demo.approved', 'typed-approvals', '30.0001'));

  assert.equal(reviewed.status, 202);
  assert.equal(reviewed.body.requirements.length, 1);
  assert.equal(reviewed.body.requirements[0].threshold, 1);
  assert.ok(reviewed.body.requirements[0].ruleId);
  assert.equal(reviewed.body.requirements[0].keys[0].id, 'manager');
  assert.equal(reviewed.body.requirements[0].keys[0].publicKey64, '11qYAYKxCrfVS/7TyWQHOg7hcvPapiMlrwIaaPcHURo=');
  await assert.rejects(sign(hub, request('demo.approved', 'typed-approvals', '100.01')), { code: 'POLICY_DENIED' });
});

test('key approvals accumulate with matching authority groups and LENIENT remains lifecycle-only', async () => {
  const hub = new ExampleHub();
  const keys = [{ ref: 'security-01@sha256:' + 'b'.repeat(64) }, { ref: 'treasury-01@sha256:' + 'a'.repeat(64) }];

  await key(hub, 'demo.strict', 'typed-approvals', { fourEye: { m: 2, n: 2, keys, mode: 'STRICT' } });
  const large = await sign(hub, request('demo.strict', 'typed-approvals', '50'));

  assert.deepEqual(
    large.body.requirements.map((group) => group.threshold),
    [2, 1]
  );

  const small = await sign(hub, request('demo.strict', 'typed-approvals', '20'));

  assert.deepEqual(
    small.body.requirements.map((group) => group.threshold),
    [2]
  );

  await key(hub, 'demo.lenient', 'typed-approvals', { fourEye: { m: 2, n: 2, keys, mode: 'LENIENT' } });

  assert.equal((await sign(hub, request('demo.lenient', 'typed-approvals', '20'))).status, 200);
  assert.equal((await sign(hub, request('demo.lenient', 'typed-approvals', '50'))).body.requirements[0].threshold, 1);
});

test('publishing a larger limit does not change a key pinned to the previous version', async () => {
  const hub = new ExampleHub();

  const original = await key(hub, 'demo.old-limit', 'typed-purchase');

  const draft = (await hub.request('/v1/policies/draft?id=typed-purchase')).body;
  const source = draft.source.replace('version = "1"', 'version = "2"').replace('100.00', '200.00');
  const saved = (
    await hub.request('/v1/policies/draft?id=typed-purchase', {
      method: 'PUT',
      body: { source, format: draft.format, revision: draft.revision }
    })
  ).body;
  const updated = (
    await hub.request('/v1/policies/publish?id=typed-purchase', { method: 'POST', body: { revision: saved.revision } })
  ).body;

  assert.notEqual(original.oci, updated.oci);

  await key(hub, 'demo.new-limit', 'typed-purchase');

  await assert.rejects(sign(hub, request('demo.old-limit', 'typed-purchase', '150')), { code: 'POLICY_DENIED' });
  assert.equal((await sign(hub, request('demo.new-limit', 'typed-purchase', '150'))).status, 200);
});

test('simulation reports the same allow, deny and cumulative approval decisions without creating operations', async () => {
  const hub = new ExampleHub();

  await key(hub, 'demo.simulation', 'typed-approvals');

  const before = (await hub.request('/v1/operations')).body.items.length;

  for (const [amount, decision, count] of [
    ['30', 'ALLOW', 0],
    ['50', 'REQUIRES_APPROVAL', 1],
    ['101', 'DENY', 0]
  ]) {
    const response = await sign(hub, request('demo.simulation', 'typed-approvals', amount), '/v1/signatures/emulate');

    assert.equal(response.body.decision, decision);
    assert.equal(response.body.requirements.length, count);
    assert.equal(response.body.allowed, decision !== 'DENY');
  }

  assert.equal((await hub.request('/v1/operations')).body.items.length, before);

  const unsupported = await sign(
    hub,
    {
      keyId: 'payments-europe',
      command: { type: 'evm.transaction', authorityId: 'evm-transfer', artifact: { message64: 'AQ==' } }
    },
    '/v1/signatures/emulate'
  );

  assert.equal(unsupported.body.allowed, null);
  assert.equal(unsupported.body.decision, 'UNAVAILABLE');
  assert.ok(unsupported.warnings.length);
});

test('primitive types, required fields and authority attachment are checked before a demo decision', async () => {
  const hub = new ExampleHub();

  await key(hub, 'demo.types', 'typed-purchase');

  const missing = request('demo.types', 'typed-purchase');

  delete missing.command.artifact.typed.recipient;

  const quotedNumber = request('demo.types', 'typed-purchase');

  quotedNumber.command.artifact.typed.amount = '10';

  for (const body of [
    missing,
    quotedNumber,
    request('demo.types', 'typed-purchase', '10', { urgent: 'true' }),
    request('demo.types', 'typed-purchase', '10', { unknown: true })
  ])
    await assert.rejects(sign(hub, body), { status: 422, code: 'INVALID_COMMAND' });

  await assert.rejects(sign(hub, request('demo.types', 'typed-approvals')), { code: 'AUTHORITY_NOT_FOUND' });
  await assert.rejects(sign(hub, request('does-not-exist', 'typed-purchase')), { code: 'KEY_NOT_FOUND' });
});
