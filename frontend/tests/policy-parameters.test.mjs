import test from 'node:test';
import assert from 'node:assert/strict';
import { POLICY_TEMPLATES } from '../src/constant/policy.ts';
import { parsePolicyDocument } from '../src/util/policy-document.ts';
import {
  readPolicyParameters,
  validatePolicyParameters,
  writePolicyParameters
} from '../src/util/policy-parameters.ts';

function document(id) {
  return parsePolicyDocument(POLICY_TEMPLATES.find((row) => row.id === id).source, 'YAML').document;
}

function edit(model, path, value) {
  const parameter = model.parameters.find((parameter) => JSON.stringify(parameter.path) === JSON.stringify(path));

  assert.ok(parameter, path.join('.'));

  parameter.value = value;
}

test('all native templates expose usable parameters without changing their values on open', () => {
  for (const template of POLICY_TEMPLATES) {
    const original = document(template.id);
    const model = readPolicyParameters(original);

    assert.ok(model, template.id);
    assert.deepEqual(validatePolicyParameters(model), [], template.id);
    assert.deepEqual(writePolicyParameters(model), original, template.id);
  }
});

test('Ethereum contract configuration and token-rule constants stay separately editable', () => {
  const original = document('evm-transfer');

  original.metadata = { title: 'Treasury token', owner: { team: 'Treasury' } };
  original.config.contracts[0].unknownDecoderSetting = { preserve: ['all', 'of', 'this'] };

  const model = readPolicyParameters(original);

  edit(model, ['config', 'chainId'], '10');
  edit(model, ['config', 'contracts', 0, 'address'], '0x3333333333333333333333333333333333333333');
  edit(model, ['policy', 'variables', 'maxBaseUnits'], '9007199254740993123456789');
  model.title = 'New treasury token';
  model.version = '2.0.0';

  const next = writePolicyParameters(model);

  assert.equal(next.config.chainId, 10);
  assert.equal(next.config.contracts[0].address, '0x3333333333333333333333333333333333333333');
  assert.equal(
    next.policy.variables.tokenAddress,
    original.policy.variables.tokenAddress,
    'does not silently change the token-rule constant'
  );
  assert.equal(next.policy.variables.maxBaseUnits, '9007199254740993123456789');
  assert.deepEqual(next.policy.allow, original.policy.allow);
  assert.deepEqual(next.config.contracts[0].unknownDecoderSetting, original.config.contracts[0].unknownDecoderSetting);
  assert.deepEqual(next.metadata.owner, original.metadata.owner);
  assert.equal(original.metadata.title, 'Treasury token', 'does not mutate the input');
});

test('Bitcoin settings retain exact satoshi strings and do not rewrite output macros', () => {
  const original = document('bitcoin-transfer');
  const model = readPolicyParameters(original);

  edit(model, ['config', 'network'], 'TESTNET');
  edit(model, ['policy', 'variables', 'recipientSatoshis'], '9007199254740993999999');
  edit(model, ['policy', 'variables', 'recipientAddress'], 'tb1qexample');

  const next = writePolicyParameters(model);

  assert.equal(next.config.network, 'TESTNET');
  assert.equal(next.policy.variables.recipientSatoshis, '9007199254740993999999');
  assert.deepEqual(next.policy.allow, original.policy.allow);
});

test('payment templates personalize merchant, method and limits while preserving every rule', () => {
  for (const id of ['ap2-payment', 'mcintent-payment']) {
    const original = document(id);
    const model = readPolicyParameters(original);

    edit(model, ['config', 'merchants', 'officeShop', 'website'], 'https://my-shop.example');
    edit(model, ['config', 'methods', 'companyCard', 'id'], 'my-card');
    edit(model, ['policy', 'variables', 'maxPerPurchase'], '75.50');

    const next = writePolicyParameters(model);

    assert.equal(next.config.merchants.officeShop.website, 'https://my-shop.example');
    assert.equal(next.config.methods.companyCard.id, 'my-card');
    assert.equal(next.policy.variables.maxPerPurchase, '75.50');
    assert.deepEqual(next.policy.allow, original.policy.allow);
    assert.deepEqual(next.policy.deny, original.policy.deny);
  }
});

test('server names use a text list and complex or unknown content is retained', () => {
  const original = document('x509-server');

  original.config.fields = { unknown: { type: 'object', fields: { secret: { type: 'string' } } } };
  original.config.effects = [{ type: 'unexpected', fields: { value: '$unknown' } }];
  original.policy.variables.complex = { nested: ['unchanged', { value: false }] };
  original.extra = { arbitrary: [null, false, 0, ''] };

  const model = readPolicyParameters(original);

  edit(model, ['policy', 'variables', 'allowedDnsNames'], 'api.my-site.example\nauth.my-site.example');

  const next = writePolicyParameters(model);

  assert.deepEqual(next.policy.variables.allowedDnsNames, ['api.my-site.example', 'auth.my-site.example']);
  assert.deepEqual(next.config, original.config);
  assert.deepEqual(next.policy.variables.complex, original.policy.variables.complex);
  assert.deepEqual(next.extra, original.extra);
  assert.deepEqual(next.policy.allow, original.policy.allow);
});

test('incomplete or lossy numeric input is blocked without emitting a converted value', () => {
  const model = readPolicyParameters(document('evm-transfer'));

  for (const value of ['', '-', '1.5', '9007199254740993', '1,"other":true', 'NaN', '1e9999']) {
    edit(model, ['config', 'chainId'], value);

    assert.ok(validatePolicyParameters(model).length, value);
    assert.throws(() => writePolicyParameters(model), undefined, value);
  }

  edit(model, ['config', 'chainId'], '11155111');

  assert.equal(writePolicyParameters(model).config.chainId, 11155111);

  model.version = '';

  assert.ok(validatePolicyParameters(model).some((issue) => issue.id === 'version'));
  assert.equal(
    readPolicyParameters({ version: '1', config: {}, policy: { variables: { complex: { value: 1 } } } }),
    null
  );
  assert.ok(
    readPolicyParameters({
      schemaVersion: 'verdict.authority/v1',
      id: 'blank-solana',
      type: 'solana.transaction',
      version: '1',
      config: {},
      policy: { fallback: 'DENY', allow: [] }
    }),
    'empty native configurations still allow name and version editing'
  );
});
