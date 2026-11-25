import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText, FULL_ACCESS } from './support/render.mjs';
import { systemTaskSafety } from '../src/util/system.ts';

const { ConfigurationNotice } = await import('../src/component/system/ConfigurationNotice.tsx');
const { MaintenanceTask } = await import('../src/component/system/MaintenanceTask.tsx');
const { MaintenanceResult } = await import('../src/component/system/MaintenanceResult.tsx');
const { AuthorityFields } = await import('../src/component/key/AuthorityFields.tsx');

test('configuration warnings explain consequences and next steps, with one recovery warning for all variants', () => {
  const html = render(ConfigurationNotice, {
    status: 'MISMATCH',
    mismatches: ['threshold', 'authorities'],
    dangerous: ['auth-dev', 'recovery', 'recovery:ecc', 'recovery:pqc', 'arbitrary']
  });
  const text = visibleText(html);

  assert.match(text, /Keepers use different settings/);
  assert.match(text, /threshold, authorities/);
  assert.match(text, /Operations can fail/);
  assert.match(text, /Reconfigure/);
  assert.match(text, /shared development token/);
  assert.match(text, /Exclude it from production builds/);
  assert.equal((text.match(/Share recovery modules/g) ?? []).length, 1);
  assert.match(text, /when recovery mode is enabled/);
  assert.match(text, /Arbitrary signing authority to sign any data/);
  assert.match(text, /does not support authority policies in this mode/);
  assert.doesNotMatch(text, /development authentication is enabled|recovery mode is enabled on/);
  assert.match(html, /notice-title/);
});

test('unavailable configuration explains why commands cannot be confirmed without inventing a mismatch', () => {
  const text = visibleText(render(ConfigurationNotice, { status: 'INCOMPLETE' }));

  assert.match(text, /cannot confirm that every peer supports the same operations/);
  assert.match(text, /all Keeper addresses/);
  assert.doesNotMatch(text, /different settings/);
  assert.equal(visibleText(render(ConfigurationNotice, { status: 'CONSISTENT' })), '');
});

test('integrity rotation is destructive, requires explicit confirmation and explains a whole-cluster restart before and after', () => {
  assert.deepEqual(systemTaskSafety('integrity/rotate'), { destructive: true, confirmation: 'rotate' });
  assert.equal(systemTaskSafety('consistency/fix').destructive, false);

  const text = visibleText(
    render(MaintenanceTask, {
      hub: { example: false },
      task: 'integrity/rotate',
      targetId: 'keeper-2',
      keeperId: 2,
      threshold: 2,
      total: 3,
      peers: {},
      unsealThreshold: 2,
      onDone() {},
      onFinish() {}
    })
  );

  assert.match(text, /Cluster restart required/);
  assert.match(text, /Restart every Keeper in the cluster/);
  assert.match(text, /key operations to be unavailable/);

  const done = visibleText(
    render(MaintenanceResult, {
      task: 'integrity/rotate',
      value: null,
      peerId: '2',
      threshold: '2',
      total: '3',
      sharesSaved: false,
      onSharesSaved() {},
      onSharesIssued() {}
    })
  );

  assert.match(done, /Restart the entire cluster/);
  assert.match(done, /all peers to be ready/);
});

test('native-confirmed builtin authorities appear as a real selection only when available', () => {
  const props = { hub: { example: false }, value: [{ id: 'arbitrary', oci: '' }], onChange() {} };
  const enabled = render(AuthorityFields, props, FULL_ACCESS);

  assert.match(enabled, /<option(?=[^>]*value="builtin")(?=[^>]*selected)[^>]*>/);
  assert.match(visibleText(enabled), /without request-specific policy checks/);

  const disabled = render(
    AuthorityFields,
    { ...props, value: [{ id: '', oci: '' }] },
    { ...FULL_ACCESS, builtinAuthorities: [] }
  );

  assert.doesNotMatch(disabled, /value="builtin"/);
});
