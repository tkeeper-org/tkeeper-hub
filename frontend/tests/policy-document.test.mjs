import test from 'node:test';
import assert from 'node:assert/strict';
import { POLICY_TEMPLATES } from '../src/constant/policy.ts';
import {
  explainPolicyDocument,
  explainPolicyExpression,
  parsePolicyDocument,
  policyDocumentLine,
  serializePolicyDocument
} from '../src/util/policy-document.ts';
import { lintPolicySource } from '../src/util/policy.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';

function purchase() {
  return parsePolicyDocument(POLICY_TEMPLATES[0].source, 'YAML').document;
}

test('YAML parsing handles quoted comments, flow maps, multiline expressions and ordinary anchors without lossy conversions', () => {
  const source = `schemaVersion: verdict.authority/v1
id: sample
type: custom
version: "v2 # approved"
config: {fields: {amount: {type: decimal}}}
policy:
  id: sample
  fallback: DENY
  variables:
    limit: &limit '9007199254740993123456789.99'
    duplicateLimit: *limit
    dateLabel: 2026-10-13
  allow:
    - id: under-limit
      where:
        - >-
          decimal.lte(amount,
          limit)
`;
  const { document, issues } = parsePolicyDocument(source, 'YAML');

  assert.deepEqual(issues, []);
  assert.equal(document.version, 'v2 # approved');
  assert.equal(document.policy.variables.dateLabel, '2026-10-13');
  assert.equal(document.policy.variables.duplicateLimit, '9007199254740993123456789.99');
  assert.equal(document.policy.allow[0].where[0], 'decimal.lte(amount, limit)');

  for (const format of ['YAML', 'JSON'])
    assert.deepEqual(parsePolicyDocument(serializePolicyDocument(document, format), format).document, document);

  assert.equal(policyDocumentLine(source, 'YAML', ['policy', 'allow', 0]), 14);
});

test('parser rejects duplicate fields at every depth, multi-document YAML, unsupported tags and lossy numbers', () => {
  for (const [source, format] of [
    ['{"policy":{"id":"a","id":"b"}}', 'JSON'],
    ['policy:\n  id: a\n  id: b', 'YAML'],
    ['a: 1\n---\nb: 2', 'YAML'],
    ['a: !custom value', 'YAML'],
    ['a: &a [*a]', 'YAML'],
    ['{"a":9007199254740993}', 'JSON'],
    ['a: 9007199254740993', 'YAML'],
    ['a: .inf', 'YAML'],
    ['{"a":0.12345678901234567890}', 'JSON'],
    ['{"a":1,}', 'JSON']
  ]) {
    const result = parsePolicyDocument(source, format);

    assert.equal(result.document, null, source);
    assert.ok(result.issues.length, source);
  }

  assert.deepEqual(parsePolicyDocument('a: 0.1\nb: 1e3', 'YAML').document, { a: 0.1, b: 1000 });
  assert.ok(parsePolicyDocument('a: 1\na: 2', 'YAML').issues[0].line > 0);
});

test('policy parsing and serialization reject prototype properties at every document boundary without changing other objects', () => {
  for (const key of ['__proto__', 'constructor', 'prototype']) {
    const value = JSON.parse(`{"config":{"fields":{"${key}":{"type":"string"}}}}`);

    for (const [source, format] of [
      [JSON.stringify(value), 'JSON'],
      [`config:\n  fields:\n    ${key}: { type: string }`, 'YAML']
    ]) {
      const result = parsePolicyDocument(source, format);

      assert.equal(result.document, null);
      assert.match(result.issues[0].message, /field name/);
    }

    for (const format of ['JSON', 'YAML']) assert.throws(() => serializePolicyDocument(value, format), /field name/);
  }

  assert.equal(Object.hasOwn(Object.prototype, 'type'), false);
  assert.deepEqual(parsePolicyDocument('config: { fields: { recipient: { type: string } } }', 'YAML').document, {
    config: { fields: { recipient: { type: 'string' } } }
  });
});

test('document lint rejects malformed rule groups before they can appear as unconditional rules', () => {
  const document = purchase();

  for (const patch of [
    { allow: 'not a list' },
    { allow: [{ id: 'a', where: 'amount < 5' }] },
    { allow: [{ id: 'a', where: [5] }] },
    { allow: [{ id: 'same' }], deny: [{ id: 'same' }] },
    { deny: [{ id: 'blocked', approvals: { threshold: 1, approvers: [] } }] }
  ])
    assert.ok(
      lintPolicySource(JSON.stringify({ ...document, policy: { ...document.policy, ...patch } }), 'JSON').length
    );
});

test('human explanations preserve exact limits and handle boolean operators inside quoted literals', () => {
  const document = purchase();

  assert.match(
    explainPolicyExpression("recipient == 'a && b' && decimal.lte(amount, maxAmount)", document).text,
    /“a && b”.*100\.00/
  );
  assert.match(
    explainPolicyExpression("decimal.lte(amount, '9007199254740993123456789.99')", document).text,
    /9007199254740993123456789\.99/
  );
  assert.equal(explainPolicyExpression('urgent', document).text, 'Urgent is yes');
  assert.equal(explainPolicyExpression('!urgent', document).text, 'Urgent is no');
  assert.equal(explainPolicyExpression("recipient == 'a\\'", document).text, null);
  assert.equal(explainPolicyExpression('recipient == "\\u0061"', document).text, null);
});

test('unrecognized or ambiguous CEL retains its exact expression without a guessed translation', () => {
  const document = purchase();

  for (const expression of [
    'outputs.all(o, o.amount < 10)',
    'decimal.lte(amount, customTransform(limit))',
    'urgent ? amount < 5 : amount < 10',
    'amount + 5 < 100',
    'unknownField == 10',
    'recipient == "a || b" || unknownFunction()',
    'recipient == officeRecipient == true',
    'decimal.lte(amount, maxAmount) trailing text',
    'amount < 5 // allowed'
  ])
    assert.equal(explainPolicyExpression(expression, document).text, null, expression);

  document.policy.allow[0].where.push('unknownFunction()');

  const explanation = explainPolicyDocument(document);

  assert.equal(explanation.untranslatedCount, 1);
  assert.equal(explanation.allow[0].where.at(-1).text, null);
  assert.equal(explanation.allow[0].where.at(-1).source, 'unknownFunction()');
});

test('reader keeps separate approval groups and deny exclusions, and calls out unrestricted paths', () => {
  const document = purchase();

  document.policy.approvers = {
    manager: { ref: 'manager@sha256:' + 'a'.repeat(64) },
    finance: { ref: 'finance@sha256:' + 'b'.repeat(64) }
  };
  document.policy.allow = [
    { id: 'manager-check', where: ['true'], approvals: { threshold: 1, approvers: ['manager'] } },
    { id: 'finance-check', approvals: { threshold: 1, approvers: ['finance'] } }
  ];
  document.policy.deny = [{ id: 'block', where: ['urgent'], unless: ['amount == 0'] }];
  document.policy.fallback = 'ALLOW';

  const explanation = explainPolicyDocument(document);

  assert.equal(explanation.allow.length, 2);
  assert.deepEqual(
    explanation.allow.map((rule) => rule.approvals.approvers),
    [['manager'], ['finance']]
  );
  assert.equal(explanation.deny[0].unless.length, 1);
  assert.equal(explanation.deny[0].unconditional, false);
  assert.equal(explanation.approverCount, 2);
  assert.ok(explanation.warnings.some((warning) => warning.includes('no matching allow or deny')));
  assert.ok(explanation.warnings.some((warning) => warning.includes('matches every request')));
});

test('payment explanations retain currency, known-total requirement and exact configured identities', () => {
  const document = parsePolicyDocument(
    POLICY_TEMPLATES.find((row) => row.id === 'ap2-payment').source,
    'YAML'
  ).document;

  assert.equal(explainPolicyDocument(document).untranslatedCount, 0);
  assert.match(
    explainPolicyExpression("request.totalAtMost(maxPerRequest, 'USD')", document).text,
    /All request amounts are known, use only USD.*150\.00/
  );
  assert.match(explainPolicyExpression('payment.methodIs(methods.companyCard)', document).text, /card-1.*card/);

  const evm = parsePolicyDocument(POLICY_TEMPLATES.find((row) => row.id === 'evm-transfer').source, 'YAML').document;

  assert.match(
    explainPolicyExpression("effect.all(effects, 'erc20.transfer', {'to': recipientAddress})", evm).text,
    /At least one token transfer exists; for each one, Recipient is/
  );
});

test('demo validation returns actual config and policy, including flow-style custom field schemas', async () => {
  const hub = new ExampleHub();
  const document = purchase();

  const result = await hub.request('/v1/policies/validate', {
    method: 'POST',
    body: { source: serializePolicyDocument(document, 'YAML'), format: 'YAML' }
  });

  assert.equal(result.body.valid, true);
  assert.deepEqual(result.body.authority, document);
  assert.deepEqual(result.body.rootVariables, ['recipient', 'currency', 'amount', 'urgent']);
  assert.ok(result.body.warnings.some((warning) => warning.includes('CEL')));
});
