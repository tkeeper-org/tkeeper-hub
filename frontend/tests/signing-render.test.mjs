import test from 'node:test';
import assert from 'node:assert/strict';
import { render, visibleText } from './support/render.mjs';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { ExamplePolicies } from './support/example/service/ExamplePolicies.ts';
import { commandFrom, schemaFields, validateValue } from '../src/util/schema.ts';

const { AuthorityCommand, CommandArtifactFields } = await import('../src/component/key/AuthorityCommand.tsx');
const { SigningPage } = await import('../src/component/workspace/SigningPage.tsx');
const { KeySelector } = await import('../src/component/workspace/KeySelector.tsx');
const { TaskResult } = await import('../src/component/workspace/TaskFlow.tsx');

const onChange = () => {};

test('REQUIRES_APPROVAL is shown as pending approval instead of a successful policy decision', () => {
  const html = render(TaskResult, {
    result: { status: 200, body: { decision: 'REQUIRES_APPROVAL', requirements: [] }, etag: null, warnings: [] }
  });

  assert.match(visibleText(html), /This request would need approval/);
  assert.doesNotMatch(visibleText(html), /Completed successfully|would pass/);
  assert.match(html, /notice-info/);
});

test('manual key entry is attached to the Identity Key heading above its control', () => {
  const keys = [{ keyId: 'treasury', algorithm: 'ED25519', generation: 1, authorities: ['arbitrary'] }];
  const html = render(KeySelector, { keys, value: '', onChange });
  const heading = html.match(/<div class="field-heading">([\s\S]*?)<\/div>/)?.[1];

  assert.ok(heading);
  assert.match(visibleText(heading), /Identity Key Enter key ID/);
  assert.ok(html.indexOf('Enter key ID') < html.indexOf('<select'));
  assert.doesNotMatch(heading, /<label[^>]*>[^<]*<button/);

  const input = render(KeySelector, { keys: null, value: '', onChange });
  const id = input.match(/<label for="([^"]+)">Identity Key<\/label>/)?.[1];

  assert.ok(id);
  assert.match(input, new RegExp(`<input[^>]*id="${id}"`));
  assert.doesNotMatch(input, /<button/);
});

test('identity loading occupies the key control inside the signing form', () => {
  const choice = render(KeySelector, { keys: null, loading: true, value: '', onChange });

  assert.match(choice, /aria-busy="true"/);
  assert.match(choice, /class="key-choice-loading"/);
  assert.match(visibleText(choice), /Identity Key Loading keys/);
  assert.doesNotMatch(choice, /<input|<select/);

  const page = render(SigningPage, { hub: new ExampleHub(), onOperation() {} });
  const panel = page.indexOf('<section class="panel workspace-form"');
  const loader = page.indexOf('key-choice-loading');

  assert.ok(panel >= 0 && loader > panel);
  assert.doesNotMatch(page.slice(0, panel), /class="loading"/);

  const cached = render(KeySelector, {
    keys: [{ keyId: 'treasury', algorithm: 'ED25519', generation: 1, authorities: [] }],
    loading: true,
    value: 'treasury',
    onChange
  });

  assert.match(cached, /role="combobox"/);
  assert.doesNotMatch(cached, /key-choice-loading/);
});

test('optional signing labels have a separate hint beside the label text', async () => {
  const schema = (await new ExampleHub().request('/v1/identities/settlement-bitcoin/authorities/bitcoin-transfer')).body
    .result.commandSchema;
  const html = render(CommandArtifactFields, { schema, onChange });

  assert.match(html, /class="field-label"[^>]*>[\s\S]*?<span class="optional"> Optional<\/span>/);
  assert.doesNotMatch(visibleText(html), /Optional[A-Z]|[a-z]Optional/);
});

function field(html, label) {
  const matches = [...html.matchAll(/<label\b[^>]*>([\s\S]*?)<\/label>/g)]
    .map((match) => match[0])
    .filter((fragment) => visibleText(fragment).startsWith(label));

  assert.equal(matches.length, 1, `one field labelled ${label}`);

  return matches[0];
}

const nativeCases = [
  ['treasury-production', 'typed-purchase', 'custom', 'Custom', 'Recipient', 'input'],
  ['payments-europe', 'evm-transfer', 'evm.transaction', 'EVM Transaction', 'Unsigned transaction', 'textarea'],
  [
    'settlement-bitcoin',
    'bitcoin-transfer',
    'bitcoin.transaction',
    'Bitcoin Transaction',
    'Unsigned transaction',
    'textarea'
  ],
  ['payments-tron', 'tron-transfer', 'tron.transaction', 'TRON Transaction', 'Transaction', 'textarea'],
  ['payments-solana', 'solana-transfer', 'solana.transaction', 'Solana Transaction', 'Transaction', 'textarea'],
  ['payments-xrp', 'xrp-payment', 'xrp.transaction', 'XRP Transaction', 'Transaction', 'textarea'],
  ['documents-legal', 'x509-server', 'x509.tbs-certificate', 'X.509 Certificate', 'Certificate to sign', 'textarea'],
  ['mandates-ap2', 'ap2-payment', 'ap2.mandate', 'Google AP2 Mandate', 'Signing input', 'textarea'],
  [
    'mandates-mcintent',
    'mcintent-payment',
    'mcintent.mandate',
    'Mastercard Verifiable Intent',
    'Signing input',
    'textarea'
  ]
];

test('the real signing field renderer uses each seeded native authority schema and fixed command binding', async () => {
  const hub = new ExampleHub();
  const keys = (await hub.request('/v1/identities')).body.result.items;

  for (const [keyId, authorityId, type, heading, label, control] of nativeCases) {
    const key = keys.find((key) => key.keyId === keyId);

    assert.ok(key.authorities.includes(authorityId), keyId);

    const schema = (await hub.request(`/v1/identities/${keyId}/authorities/${authorityId}`)).body.result.commandSchema;

    assert.equal(schema.properties.type.const, type);
    assert.equal(schema.properties.authorityId.const, authorityId);

    const html = render(CommandArtifactFields, { schema, onChange });

    assert.match(html, new RegExp(`<h3>${heading}</h3>`));
    assert.match(field(html, label), new RegExp(`<${control}\\b`), `${type}: ${label}`);

    if (type === 'custom') assert.match(html, /aria-label="Signing scheme"/);
    else {
      assert.doesNotMatch(visibleText(html), /Signing scheme/, type);
      assert.doesNotMatch(html, /aria-label="Signing scheme"/, type);
    }

    assert.equal(
      schemaFields(schema).some((field) => ['type', 'authorityId'].includes(field.path.at(-1))),
      false,
      `${type} fixed bindings are not editable fields`
    );
    assert.throws(
      () => validateValue(schema, { type: 'custom', authorityId: 'wrong-authority', artifact: {} }),
      /fixed/
    );

    const authorityHtml = render(AuthorityCommand, { hub, identity: key, onChange });

    assert.match(visibleText(authorityHtml), new RegExp(authorityId));
  }
});

test('Bitcoin renders previous transactions as individual fields and an input index with native bounds', async () => {
  const hub = new ExampleHub();
  const schema = (await hub.request('/v1/identities/settlement-bitcoin/authorities/bitcoin-transfer')).body.result
    .commandSchema;
  const html = render(CommandArtifactFields, { schema, onChange });

  assert.match(field(html, 'Previous transaction 1'), /<textarea\b[^>]*\srequired(?:\s|>)/);
  assert.match(visibleText(html), /Add previous transaction/);
  assert.doesNotMatch(field(html, 'Previous transaction 1'), /class="mono"/);

  const input = field(html, 'Input index').match(/<input\b[^>]*>/)?.[0] ?? '';

  for (const attribute of ['type="number"', 'min="0"', 'max="2147483647"', 'step="1"'])
    assert.ok(input.includes(attribute), attribute);

  assert.match(
    html,
    /<button\b[^>]*disabled[^>]*aria-label="Remove previous transaction 1"|<button\b[^>]*aria-label="Remove previous transaction 1"[^>]*disabled/
  );

  for (const label of ['Taproot Merkle root', 'Redeem script', 'Witness script']) {
    const optional = field(html, label);

    assert.match(optional, /<textarea\b/);
    assert.doesNotMatch(optional, /\brequired(?:=|\s|>)/);
  }

  assert.doesNotMatch(visibleText(html), /Recipient|Currency|Exact decimal amount/);
});

test('both payment protocols render a mode selector, signing input and disclosure item controls', async () => {
  const hub = new ExampleHub();

  for (const [keyId, authorityId] of [
    ['mandates-ap2', 'ap2-payment'],
    ['mandates-mcintent', 'mcintent-payment']
  ]) {
    const schema = (await hub.request(`/v1/identities/${keyId}/authorities/${authorityId}`)).body.result.commandSchema;
    const html = render(CommandArtifactFields, { schema, onChange });

    assert.match(field(html, 'Mode'), /<button\b[^>]*role="combobox"[^>]*aria-required="true"/);
    assert.match(visibleText(field(html, 'Mode')), /Choose a mode/);
    assert.match(field(html, 'Signing input'), /<textarea\b[^>]*\srequired(?:\s|>)/);
    assert.match(field(html, 'Disclosure 1'), /<textarea\b[^>]*\srequired(?:\s|>)/);
    assert.match(visibleText(html), /Add disclosure/);
    assert.deepEqual(schema.properties.artifact.properties.mode.enum, ['PAIRED', 'PAYMENTS', 'CHECKOUTS']);
    assert.equal(schema.properties.artifact.properties.disclosures.minItems, 1);
    assert.doesNotMatch(visibleText(html), /Recipient|Previous transactions/);
  }
});

test('explicit arbitrary signing renders Base64 data, scheme and optional hashing without custom purchase fields', () => {
  const schema = new ExamplePolicies().commandSchema('arbitrary', '');
  const html = render(CommandArtifactFields, { schema, onChange });

  assert.match(html, /<h3>Data to sign<\/h3>/);
  assert.match(field(html, 'Data (Base64)'), /<textarea\b[^>]*\srequired(?:\s|>)/);
  assert.match(field(html, 'Signing scheme'), /role="combobox"/);
  assert.match(field(html, 'Hash method'), /role="combobox"/);
  assert.doesNotMatch(visibleText(html), /Recipient|Currency|Amount/);

  const values = { '["artifact","scheme"]': 'EdDSA', '["artifact","data64"]': 'AQ==' };

  assert.deepEqual(JSON.parse(JSON.stringify(commandFrom(schema, values))), {
    type: 'arbitrary',
    authorityId: 'arbitrary',
    artifact: { scheme: 'EdDSA', data64: 'AQ==' }
  });
});

test('Signing exposes only Sign, Compose and Verify even when an old simulation task is requested', () => {
  for (const initialTask of ['sign', 'compose', 'verify', 'emulate']) {
    const html = render(SigningPage, { hub: new ExampleHub(), onOperation: () => {}, initialTask });
    const text = visibleText(html);

    assert.match(text, /Sign Compose Verify/);
    assert.doesNotMatch(text, /Simulate|Simulation|Emulat/i);

    const selected = initialTask === 'emulate' ? 'Sign' : initialTask[0].toUpperCase() + initialTask.slice(1);

    assert.match(html, new RegExp(`<button[^>]*aria-current="page"[^>]*>${selected}</button>`));
  }
});
