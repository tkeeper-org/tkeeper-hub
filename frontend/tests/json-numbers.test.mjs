import test from 'node:test';
import assert from 'node:assert/strict';
import { parseJson, pretty } from '../src/util/json.ts';
import { compareJsonNumbers, exactNumber, isJsonInteger } from '../src/util/json-number.ts';
import { commandFrom, validateValue } from '../src/util/schema.ts';
import { commandFieldValues } from '../src/util/commands.ts';
import { LiveHub } from '../src/service/LiveHub.ts';
import { analyzeEdict } from '../src/util/edict-language.ts';
import { evaluatePublishedEdictExample } from './support/example/util/edict-example.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';

test('JSON preserves decimals and large integers through nested parse and serialization', () => {
  const values = [
    '100.00000000000000000001',
    '99.99999999999999999999',
    '9007199254740993',
    '9223372036854775807',
    '1e-500',
    '1e500'
  ];

  for (let i = 1; i <= 200; i++) {
    const digits = (10n ** 35n + BigInt(i) * 97n + 1n).toString();

    values.push(`${i % 2 ? '-' : ''}${digits.slice(0, 8)}.${digits.slice(8)}e${(i % 81) - 40}`);
  }

  for (const value of values) {
    const source = `{"request":{"amount":${value}},"values":[${value}],"text":"${value}"}`;

    assert.equal(JSON.stringify(parseJson(source)), source);
    assert.equal(JSON.stringify(parseJson(pretty(parseJson(source)))), source);
  }

  assert.deepEqual(parseJson('{"zero":-0.0,"amount":1.2500,"exponent":1e3}'), {
    zero: -0,
    amount: 1.25,
    exponent: 1000
  });
});

test('exact numeric comparisons agree with integer coefficients at a fixed decimal scale', () => {
  const values = [
    -10000000000000000000001n,
    -10000000000000000000000n,
    -1n,
    0n,
    1n,
    10000000000000000000000n,
    10000000000000000000001n
  ];

  const scaled = (value) => {
    const digits = (value < 0n ? -value : value).toString().padStart(23, '0');

    return `${value < 0n ? '-' : ''}${digits.slice(0, -22)}.${digits.slice(-22)}`;
  };

  for (const left of values)
    for (const right of values) {
      assert.equal(
        compareJsonNumbers(exactNumber(scaled(left)), exactNumber(scaled(right))),
        left < right ? -1 : left > right ? 1 : 0
      );
    }

  assert.equal(compareJsonNumbers(exactNumber('1e500'), exactNumber('9e499')), 1);
  assert.equal(compareJsonNumbers(exactNumber('-1e-500'), 0), -1);
  assert.equal(compareJsonNumbers(exactNumber('100.00000000000000000001'), 100), 1);
  assert.equal(compareJsonNumbers(exactNumber('-1.00000000000000000001'), exactNumber('-1.000000000000000000010')), 0);
});

test('numeric forms preserve values when switching between fields and JSON', () => {
  const schema = {
    type: 'object',
    required: ['amount', 'sequence', 'lines'],
    properties: {
      amount: { type: 'number' },
      sequence: { type: 'integer' },
      lines: { type: 'array', items: { type: 'number' } }
    }
  };
  const source =
    '{"amount":100.00000000000000000001,"sequence":9007199254740993,"lines":[0.123456789012345678901,1e-500]}';
  const values = commandFieldValues(schema, source);

  assert.equal(values['["amount"]'], '100.00000000000000000001');
  assert.equal(values['["sequence"]'], '9007199254740993');
  assert.equal(JSON.stringify(commandFrom(schema, values)), source);
  assert.throws(() => commandFrom(schema, { ...values, '["sequence"]': '2.00000000000000000001' }), /whole number/);
});

test('schema bounds use every decimal digit and integer validation accepts exact exponents', () => {
  assert.throws(
    () => validateValue({ type: 'number', maximum: 100 }, exactNumber('100.00000000000000000001')),
    /Maximum/
  );
  assert.throws(
    () => validateValue({ type: 'number', minimum: 100 }, exactNumber('99.99999999999999999999')),
    /Minimum/
  );
  assert.doesNotThrow(() => validateValue({ type: 'number', minimum: 100 }, exactNumber('100.00000000000000000001')));

  for (const value of ['1e500', '9007199254740993', '-0.000', '1.23e2'])
    assert.equal(isJsonInteger(exactNumber(value)), true, value);

  for (const value of ['1e-500', '1.00000000000000000001', '-1.23'])
    assert.equal(isJsonInteger(exactNumber(value)), false, value);
});

test('exact numbers cannot inject fields or bypass JSON bounds and browsers cannot silently round', () => {
  for (const value of ['NaN', 'Infinity', '1,"other":true', '01', '+1', '0x10', '1'.repeat(129)])
    assert.throws(() => exactNumber(value));

  for (const source of ['{"__proto__":{}}', '{"constructor":{}}', '{"amount":NaN}'])
    assert.throws(() => parseJson(source));

  const original = JSON.rawJSON;

  try {
    JSON.rawJSON = undefined;

    assert.throws(() => parseJson('{"amount":100.00000000000000000001}'), /Update your browser/);
    assert.equal(parseJson('1.25'), 1.25);
  } finally {
    JSON.rawJSON = original;
  }
});

test('LiveHub keeps exact request and response numbers on the HTTP boundary', async () => {
  const source = '{"command":{"amount":100.00000000000000000001,"sequence":9007199254740993}}';
  let sent;
  const hub = new LiveHub(
    async () => ({ accessToken: 'test-token' }),
    async (_path, options) => {
      sent = options.body;

      return new Response(source, { headers: { 'Content-Type': 'application/json' } });
    }
  );

  const result = await hub.request('/v1/signatures/emulate', { method: 'POST', body: parseJson(source) });

  assert.equal(sent, source);
  assert.equal(JSON.stringify(result.body), source);

  hub.close();
});

test('the example policy evaluator compares the full amount instead of its rounded value', () => {
  const { document, issues } = analyzeEdict(
    'language "edict-v1"\n\nauthority "exact" {\nintent = "custom"\nversion = "1"\ninput request { amount: Number }\npolicy "limit" { allow if (request.amount <= 100) }\n}'
  );

  assert.deepEqual(issues, []);

  for (const [amount, outcome] of [
    ['100.00000000000000000001', 'blocked'],
    ['99.99999999999999999999', 'allowed'],
    ['100', 'allowed']
  ]) {
    assert.equal(evaluatePublishedEdictExample(document, parseJson(`{"amount":${amount}}`)).outcome, outcome);
  }
});

test('example HTTP copies preserve precise pending requests and defaults never round into permission', async () => {
  const hub = new ExampleHub();
  const reference = 'oci://registry.example/tkeeper/authorities@sha256:' + '2'.repeat(64);
  const listed = (await hub.request('/v1/policies/versions?id=typed-approvals')).body.items[0];

  await hub.request('/v1/keys', {
    method: 'POST',
    body: {
      keyId: 'exact-demo',
      algorithm: 'ED25519',
      authorities: [{ id: 'typed-approvals', oci: listed.oci ?? reference }]
    }
  });

  const body = parseJson(
    '{"keyId":"exact-demo","command":{"type":"custom","authorityId":"typed-approvals","artifact":{"scheme":"EdDSA","hash":"SHA256","typed":{"recipient":"office-shop","currency":"USD","amount":99.99999999999999999999}}}}'
  );

  const pending = await hub.request('/v1/signatures', { method: 'POST', body });

  assert.equal(pending.status, 202);
  assert.match(JSON.stringify(pending.body.request), /99\.99999999999999999999/);

  const detail = await hub.request('/v1/operations/' + pending.body.operationId);

  assert.match(JSON.stringify(detail.body.request), /99\.99999999999999999999/);

  const source =
    'language "edict-v1"\n\nauthority "exact-default" {\nintent = "custom"\nversion = "1"\ninput request { amount: Number = 100.00000000000000000001 }\npolicy "limit" { allow if (request.amount <= 100) }\n}';
  const draft = (
    await hub.request('/v1/policies/draft?id=exact-default', {
      method: 'PUT',
      body: { source, format: 'EDICT', revision: 0 }
    })
  ).body;
  const release = (
    await hub.request('/v1/policies/publish?id=exact-default', { method: 'POST', body: { revision: draft.revision } })
  ).body;

  await hub.request('/v1/keys', {
    method: 'POST',
    body: { keyId: 'exact-default-key', algorithm: 'ED25519', authorities: [{ id: 'exact-default', oci: release.oci }] }
  });

  await assert.rejects(
    hub.request('/v1/signatures', {
      method: 'POST',
      body: {
        keyId: 'exact-default-key',
        command: {
          type: 'custom',
          authorityId: 'exact-default',
          artifact: { scheme: 'EdDSA', hash: 'SHA256', typed: {} }
        }
      }
    }),
    { code: 'POLICY_DENIED' }
  );
});
