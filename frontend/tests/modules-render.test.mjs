import assert from 'node:assert/strict';
import test from 'node:test';
import { groupFeatureModules, moduleLabel } from '../src/util/modules.ts';
import { render, visibleText } from './support/render.mjs';

const { ModulesList } = await import('../src/component/system/ModulesList.tsx');

test('module families appear once with all reported subtypes, even without a parent module', () => {
  const features = [
    'recovery:pqc',
    'agentic-payments:mc-vi',
    'digital-assets:evm',
    'agentic-payments',
    'agentic-payments:ap2',
    'recovery:ecc',
    'agentic-payments:ap2',
    'recovery'
  ];

  assert.deepEqual(groupFeatureModules(features), [
    { id: 'agentic-payments', label: 'Agentic Payments', variants: ['AP2', 'MC-VI'] },
    { id: 'digital-assets', label: 'Digital Assets', variants: ['EVM'] },
    { id: 'recovery', label: 'Share Recovery', variants: ['ECC', 'PQC'] }
  ]);
  assert.deepEqual(groupFeatureModules([...features].reverse()), groupFeatureModules(features));
});

test('installed Keeper modules have a named presentation', () => {
  const features = [
    'core',
    'ecies',
    'mandate',
    'authority-x509',
    'auth-dev',
    'dry-run',
    'agentic-payments',
    'agentic-payments:ap2',
    'agentic-payments:mc-vi',
    'digital-assets:bitcoin',
    'digital-assets:evm',
    'digital-assets:solana',
    'digital-assets:tron',
    'digital-assets:xrp',
    'recovery',
    'recovery:ecc',
    'recovery:pqc',
    'seal-aws',
    'seal-gcloud'
  ];
  const html = render(ModulesList, { features });
  const text = visibleText(html);

  for (const label of [
    'Agentic Payments (AP2, MC-VI)',
    'Digital Assets (BTC, EVM, SOL, TRX, XRP)',
    'Share Recovery (ECC, PQC)',
    'Seal Providers (AWS, Google Cloud)',
    'Dev Auth',
    'Dry Run',
    'X.509 Certificates',
    'Encryption (ECIES)',
    'Mandates',
    'Core'
  ])
    assert.ok(text.includes(label), label);

  assert.equal((html.match(/<li\b/g) ?? []).length, 10);
  assert.match(html, /<ul\b[^>]*aria-label="Loaded modules"/);
  assert.doesNotMatch(html, /class="[^\"]*(?:badge|chip)/);
});

test('unknown IDs and unknown children retain their exact identity', () => {
  const features = ['digital-assets:future-chain', 'vendor:child', 'vendor', 'seal-future', 'constructor', '__proto__'];
  const html = render(ModulesList, { features });
  const text = visibleText(html);

  for (const feature of features) assert.ok(text.includes(feature), feature);

  assert.equal(moduleLabel('digital-assets:future-chain'), 'Digital Assets (digital-assets:future-chain)');
  assert.equal(moduleLabel('vendor:child'), 'vendor:child');
  assert.equal(moduleLabel('agentic-payments:ap2'), 'Agentic Payments (AP2)');
  assert.equal(moduleLabel('seal-gcloud'), 'Seal Providers (Google Cloud)');
});

test('module output escapes unknown IDs and has an explicit empty state', () => {
  const html = render(ModulesList, { features: ['<script>unknown</script>'] });

  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script(?:>|&gt;)/);
  assert.equal(visibleText(render(ModulesList, { features: [] })), 'No modules reported.');
});
