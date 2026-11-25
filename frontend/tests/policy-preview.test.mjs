import assert from 'node:assert/strict';
import test from 'node:test';
import { POLICY_TEMPLATES } from '../src/constant/policy.ts';
import { parsePolicyDocument, policyApproverName } from '../src/util/policy-document.ts';
import { readPolicyBuilder } from '../src/util/policy-builder.ts';
import { compareExactAmounts, previewPolicy } from '../src/util/policy-preview.ts';

function model(id) {
  const source = POLICY_TEMPLATES.find((template) => template.id === id).source;
  const result = readPolicyBuilder(parsePolicyDocument(source, 'YAML').document);

  assert.ok(result.model, result.reasons.join('\n'));

  return result.model;
}

test('amount preview preserves digits beyond floating point precision', () => {
  assert.equal(compareExactAmounts('9007199254740993.01', '9007199254740993.00'), 1);
  assert.equal(compareExactAmounts('-0.10', '-0.1'), 0);
  assert.equal(compareExactAmounts('-20', '-19.99'), -1);
  assert.equal(compareExactAmounts('1.00', '1'), 0);
  assert.throws(() => compareExactAmounts('Infinity', '1'));
});

test('purchase preview includes exact limit and blocks urgent even when allow matches', () => {
  const purchase = model('typed-purchase');
  const values = { recipient: 'office-shop', currency: 'USD', amount: '100.00' };

  assert.equal(previewPolicy(purchase, values).outcome, 'allowed');
  assert.equal(previewPolicy(purchase, { ...values, amount: '100.000000000000000001' }).outcome, 'blocked');
  assert.equal(previewPolicy(purchase, { ...values, urgent: 'true' }).outcome, 'blocked');
  assert.equal(previewPolicy(purchase, { ...values, recipient: 'someone-else' }).outcome, 'blocked');
  assert.equal(previewPolicy(purchase, { ...values, amount: '0' }).outcome, 'blocked');
});

test('matching rules accumulate approvals even if another matching rule has none', () => {
  const purchase = model('typed-approvals');
  const values = { recipient: 'office-shop', currency: 'USD', amount: '30' };

  assert.equal(previewPolicy(purchase, values).outcome, 'allowed');

  const withGeneralAllow = {
    ...purchase,
    rules: [
      ...purchase.rules,
      { ...purchase.rules[0], uid: 'other', id: 'general', match: 'always', conditions: [], approvers: [] }
    ]
  };
  const result = previewPolicy(withGeneralAllow, { ...values, amount: '30.01' });

  assert.equal(result.outcome, 'approval');
  assert.deepEqual(result.groups, [{ rule: 'reviewed-purchase', threshold: 1, approvers: ['manager'] }]);
});

test('missing and invalid inputs stay unresolved instead of returning an allowance', () => {
  const purchase = model('typed-purchase');

  assert.throws(() => previewPolicy(purchase, { recipient: 'office-shop', currency: 'USD' }), /Enter amount/);
  assert.throws(
    () => previewPolicy(purchase, { recipient: 'office-shop', currency: 'USD', amount: '1e2' }),
    /exact amount/
  );
  assert.throws(
    () => previewPolicy(purchase, { recipient: 'office-shop', currency: 'USD', amount: '10', urgent: 'maybe' }),
    /yes or no/
  );
});

test('human approval summaries show a person rather than an internal alias', () => {
  assert.equal(
    policyApproverName('reviewer1', {
      reviewer1: { ref: 'treasury-01@sha256:abc', metadata: { displayName: 'Treasury' } }
    }),
    'Treasury'
  );
  assert.equal(policyApproverName('reviewer2', { reviewer2: { ref: 'security-01@sha256:abc' } }), 'Security 01');
});
