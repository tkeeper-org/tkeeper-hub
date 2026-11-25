import test from 'node:test';
import assert from 'node:assert/strict';
import { readKeyPolicy, writeKeyPolicy } from '../src/util/key-policy.ts';

const NOW = Date.parse('2026-10-13T00:00:00Z');
const ALICE = 'alice@sha256:' + 'a'.repeat(64);
const BOB = 'bob@sha256:' + 'b'.repeat(64);
const future = Date.parse('2050-01-01T00:00:00.123Z');

function draft(policy = {}) {
  const parsed = readKeyPolicy(JSON.stringify(policy));

  assert.equal(parsed.reason, null);

  return parsed.draft;
}

test('opening key protection in Settings leaves its source unchanged and preserves exact timestamp units', () => {
  const policy = {
    apply: { unit: 'MILLISECONDS', notAfter: future },
    process: { unit: 'SECONDS', notAfter: Math.floor(future / 1000) + 86400 },
    fourEye: { m: 1, n: 2, mode: 'LENIENT', keys: [{ ref: ALICE }, { algorithm: 'ED25519', publicKey64: 'AA==' }] },
    allowHistoricalProcess: false
  };

  assert.deepEqual(writeKeyPolicy(draft(policy), NOW), policy);
  assert.deepEqual(writeKeyPolicy(draft(), NOW), {});

  const indefinite = { apply: { unit: 'SECONDS', notAfter: null } };

  assert.deepEqual(writeKeyPolicy(draft(indefinite), NOW), indefinite);
});

test('key protection uses exact native m-of-n pinned credentials and preserves existing external descriptors', () => {
  const model = draft({
    fourEye: { m: 1, n: 1, keys: [{ algorithm: 'P256', publicKey64: 'AA==', webAuthn: { credentialId64: 'AQ==' } }] }
  });

  model.keys.push({ ref: ALICE });
  model.threshold = '2';
  model.mode = 'LENIENT';

  const output = writeKeyPolicy(model, NOW);

  assert.equal(output.fourEye.m, 2);
  assert.equal(output.fourEye.n, 2);
  assert.equal(output.fourEye.mode, 'LENIENT');
  assert.deepEqual(output.fourEye.keys[0], model.original.fourEye.keys[0]);

  model.approvalsEnabled = false;

  assert.equal(writeKeyPolicy(model, NOW).fourEye, undefined);
});

test('unsupported or invalid source stays in the JSON editor instead of losing settings', () => {
  for (const policy of [
    { extraSetting: true },
    { apply: { unit: 'DAYS', notAfter: 10 } },
    { process: { unit: 'SECONDS', notAfter: 9007199254740993 } },
    { allowHistoricalProcess: 'false' },
    { fourEye: { m: 1, n: 2, keys: [{ ref: ALICE }] } },
    { fourEye: { m: 1, n: 1, keys: [{ curve: 'P256', publicKey64: 'AA==' }] } },
    { fourEye: { m: 1, n: 1, keys: [{ ref: ALICE }], mode: 'CUSTOM' } }
  ])
    assert.equal(readKeyPolicy(JSON.stringify(policy)).draft, null, JSON.stringify(policy));

  assert.equal(readKeyPolicy('{broken').draft, null);
});

test('the form refuses empty approvals, duplicate refs, invalid thresholds, and unpinned identities', () => {
  const model = draft();

  model.approvalsEnabled = true;

  assert.throws(() => writeKeyPolicy(model, NOW));

  model.keys = [{ ref: ALICE }];
  model.threshold = '0';

  assert.throws(() => writeKeyPolicy(model, NOW));

  model.threshold = '2';

  assert.throws(() => writeKeyPolicy(model, NOW));

  model.keys.push({ ref: BOB });

  assert.equal(writeKeyPolicy(model, NOW).fourEye.m, 2);

  model.keys = [{ ref: ALICE }, { ref: ALICE }];

  assert.throws(() => writeKeyPolicy(model, NOW), /once/);

  model.keys = [{ ref: 'alice' }];
  model.threshold = '1';

  assert.throws(() => writeKeyPolicy(model, NOW), /complete registered/);

  model.keys = [{ ref: ALICE, algorithm: 'ED25519' }];

  assert.throws(() => writeKeyPolicy(model, NOW), /inline/);

  model.keys = [
    { publicKey64: 'AA==', algorithm: 'P256' },
    { algorithm: 'P256', publicKey64: 'AA==' }
  ];

  assert.throws(() => writeKeyPolicy(model, NOW), /once/);
});

test('expiration dates must be future dates and processing must remain available after new actions expire', () => {
  const model = draft({
    apply: { unit: 'MILLISECONDS', notAfter: future },
    process: { unit: 'MILLISECONDS', notAfter: future + 86400000 }
  });

  model.processDate = model.applyDate;

  assert.throws(() => writeKeyPolicy(model, NOW), /later/);

  model.processEnabled = false;

  assert.equal(writeKeyPolicy(model, NOW).process, undefined);

  model.applyDate = '';

  assert.throws(() => writeKeyPolicy(model, NOW), /valid date/);

  model.applyDate = '2020-01-01T00:00:00';

  assert.throws(() => writeKeyPolicy(model, NOW), /future/);

  model.applyEnabled = false;

  assert.equal(writeKeyPolicy(model, NOW).apply, undefined);
});
