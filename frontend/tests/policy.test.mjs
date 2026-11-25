import test from 'node:test';
import assert from 'node:assert/strict';
import { NEW_POLICY_SOURCE, POLICY_TEMPLATES } from '../src/constant/policy.ts';
import {
  diagnosticLine,
  lintPolicySource,
  policyCompletions,
  policyDocumentNames,
  policyDraft,
  policyIdProblem,
  policyIdentity,
  policyPage,
  policySource,
  policyValidation,
  policyVersion
} from '../src/util/policy.ts';

const document = {
  schemaVersion: 'verdict.authority/v1',
  id: 'team/payment',
  type: 'custom',
  version: '1.0.0',
  config: { fields: { amount: { type: 'decimal' } } },
  policy: {
    id: 'purchase',
    fallback: 'DENY',
    variables: { maxAmount: '100' },
    approvers: { reviewer: { ref: 'manager@sha256:' + 'a'.repeat(64) } },
    allow: []
  }
};

function replace(source, completion) {
  return source.slice(0, completion.start) + completion.insert + source.slice(completion.end);
}

test('shipped templates retain identity and basic document validity', () => {
  assert.equal(POLICY_TEMPLATES.length, 7);

  for (const template of POLICY_TEMPLATES) {
    assert.deepEqual(lintPolicySource(template.source, 'YAML'), [], template.id);
    assert.equal(policyIdentity(template.source, 'YAML').type, template.type);
    assert.ok(policyIdentity(template.source, 'YAML').id);
  }

  assert.deepEqual(lintPolicySource(NEW_POLICY_SOURCE, 'YAML'), []);
});

test('identity extraction preserves ids and quoted business versions across JSON whitespace and YAML scalar styles', () => {
  for (const id of ['payment', 'team/payment', 'wallet:v2', 'a_b-c']) {
    for (const version of ['1', '1.0.0', 'v2 # approved', "manager's release"]) {
      const expected = { id, type: 'custom', version };

      for (const spacing of [0, 2, 4])
        assert.deepEqual(policyIdentity(JSON.stringify({ ...document, id, version }, null, spacing), 'JSON'), expected);

      for (const quoted of [JSON.stringify(version), "'" + version.replaceAll("'", "''") + "'"]) {
        const source = NEW_POLICY_SOURCE.replace('id: new-authority', `id: ${id}`).replace(
          "version: '1'",
          `version: ${quoted} # human version`
        );

        assert.deepEqual(policyIdentity(source, 'YAML'), expected);
      }
    }
  }
});

test('local lint rejects malformed or incomplete documents without pretending to compile CEL', () => {
  for (const source of [
    '',
    'hello',
    'id: a',
    NEW_POLICY_SOURCE + 'id: duplicate\n',
    NEW_POLICY_SOURCE.replace('  fields:', '\tfields:'),
    NEW_POLICY_SOURCE.replace('verdict.authority/v1', 'other/v2')
  ])
    assert.ok(lintPolicySource(source, 'YAML').length, source);

  for (const source of [
    '[]',
    'null',
    '{oops',
    JSON.stringify({ ...document, id: 'Wrong ID' }),
    JSON.stringify({ ...document, type: 'arbitrary' }),
    JSON.stringify({ ...document, version: '' })
  ])
    assert.ok(lintPolicySource(source, 'JSON').length, source);

  assert.ok(lintPolicySource('éé', 'YAML', 3)[0].message.includes('exceeds'));
  assert.deepEqual(lintPolicySource(JSON.stringify({ ...document, config: undefined }), 'JSON'), []);
  assert.ok(lintPolicySource('{id: flow-style}', 'YAML').length, 'flow YAML receives the same document checks');
});

test('policy names come from the correct section, without nested entries', () => {
  assert.deepEqual(policyDocumentNames(JSON.stringify(document), 'JSON', 'fields'), ['amount']);
  assert.deepEqual(policyDocumentNames(JSON.stringify(document), 'JSON', 'variables'), ['maxAmount']);
  assert.deepEqual(policyDocumentNames(JSON.stringify(document), 'JSON', 'approvers'), ['reviewer']);

  const purchase = POLICY_TEMPLATES.find((row) => row.id === 'typed-purchase').source;

  assert.deepEqual(policyDocumentNames(purchase, 'YAML', 'fields'), ['recipient', 'currency', 'amount', 'urgent']);
  assert.deepEqual(policyDocumentNames(purchase, 'YAML', 'variables'), ['officeRecipient', 'maxAmount']);
});

test('YAML completion follows indentation, expression roots and token replacement boundaries', () => {
  const source = 'policy:\n  fal';
  const completion = policyCompletions(source, 'YAML', source.length).find((row) => row.label === 'fallback');

  assert.equal(replace(source, completion), 'policy:\n  fallback: DENY');

  const existing = 'policy:\n  fallback: DENY';

  assert.equal(
    replace(
      existing,
      policyCompletions(existing, 'YAML', existing.indexOf('fallback') + 3).find((row) => row.label === 'fallback')
    ),
    existing
  );

  const expression = POLICY_TEMPLATES[0].source + '\n      where:\n        - "dec';

  assert.ok(policyCompletions(expression, 'YAML', expression.length).some((row) => row.label === 'decimal.lte'));

  const input = 'policy:\n  allow:\n    - id: transfer\n      where:\n        - "cha';

  assert.ok(policyCompletions(input, 'YAML', input.length, ['chainId']).some((row) => row.insert === 'chainId'));

  const type = 'type: bi';

  assert.equal(policyCompletions(type, 'YAML', type.length)[0].insert, 'bitcoin.transaction');
});

test('JSON completion tracks expression arrays while ignoring brackets inside strings', () => {
  const source = '{"policy":{"allow":[{"where":["effect.onlyTypes(effects, [\'native.transfer\'])", "big';

  assert.ok(policyCompletions(source, 'JSON', source.length).some((row) => row.label === 'bigint.lte'));

  const nested = '{"policy":{';
  const completion = policyCompletions(nested, 'JSON', nested.length).find((row) => row.label === 'fallback');

  assert.equal(replace(nested, completion), '{"policy":{"fallback": "DENY"');

  const key = '{"policy":{"fal';

  assert.equal(policyCompletions(key, 'JSON', key.length).find((row) => row.label === 'fallback').insert, 'fallback');
});

test('diagnostics map document lines without treating CEL locations as source lines', () => {
  const source = 'first\nsecond\nthird';

  assert.equal(diagnosticLine({ stage: 'document', message: 'at line: 2, column: 4' }, source), 2);
  assert.equal(diagnosticLine({ stage: 'document', message: 'at line: 80' }, source), undefined);
  assert.equal(diagnosticLine({ stage: 'policy', message: 'ERROR: <input>:1:1' }, source), undefined);
  assert.ok(policyIdProblem('id: invalid id', 'YAML'));
  assert.ok(policyIdProblem('id: another', 'YAML', 'original'));
  assert.equal(policyIdProblem('id: team/payment', 'YAML'), null);
});

test('policy decoders reject missing identity, invalid format, revision and publication state', () => {
  const row = {
    ...document,
    revision: 2,
    source: NEW_POLICY_SOURCE,
    format: 'YAML',
    updatedAt: '2026-10-13T00:00:00Z'
  };

  assert.equal(policyDraft(row).revision, 2);
  assert.throws(() => policyDraft({ ...row, revision: -1 }));
  assert.throws(() => policyDraft({ ...row, id: null }));
  assert.throws(() => policySource({ source: 'test', format: 'AUTO' }));
  assert.throws(() => policyPage(policyDraft)({ items: {} }));
  assert.throws(() => policyVersion({ state: 'READY' }));
  assert.throws(() => policyValidation({ valid: 'yes' }));
  assert.equal(
    policyValidation({ valid: false, errors: [{ stage: 'policy', message: 'Unknown root' }] }).errors[0].message,
    'Unknown root'
  );
});
