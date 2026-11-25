import assert from 'node:assert/strict';
import test from 'node:test';
import nativeTypes from '../src/constant/edict-native-types.json' with { type: 'json' };
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { guidedInputs, guidedScenario } from '../src/util/policy-guided-scenario.ts';
import { policyScenarioDefaults } from '../src/util/policy-scenario-defaults.ts';
import { scenarioRecord } from '../src/util/policy-simulation.ts';
import { resourceAllowed } from '../src/util/access.ts';

const template = (id) => EDICT_TEMPLATES.find((template) => template.id === id);
const schemaFor = (intent) => {
  const fields = { ...nativeTypes[intent] };
  for (const key of ['transaction', 'certificate', 'merchants', 'methods']) delete fields[key];

  return { intent, fields, methods: [] };
};

function scenario(id, changes = {}) {
  const policy = template(id);
  const schema = schemaFor(policy.type);
  const guided = guidedScenario(schema, policy.source);
  const input = guidedInputs(guided, schema.fields, { ...guided.initial, ...changes });

  return { guided, input, json: scenarioRecord(schema.fields, input, true) };
}

test('each guided authority starts with compact, typed inputs that populate the full Edict context', () => {
  for (const id of ['bitcoin-transfer', 'solana-transfer', 'xlm-payment', 'xrp-payment', 'x509-server', 'ap2-payment', 'mcintent-payment']) {
    const { guided, json } = scenario(id);
    assert.ok(guided.sections[0].fields);
    assert.ok(Object.keys(json).length > 0, id);
    assert.doesNotMatch(Object.keys(guided.sections[0].fields).join(), /transaction|effects|scriptType|actionCount/);
  }
});

test('Bitcoin derives output totals, funding and fee from the entered recipients', () => {
  const { json } = scenario('bitcoin-transfer', {
    recipients: [{ address: 'recipient-1', amount: '51' }, { address: 'recipient-2', amount: '4.9e1' }],
    fee: '9', signatureScope: 'single', anyoneCanPay: true
  });

  assert.deepEqual(json.outputs.map(({ index, amount, script }) => [index, amount, script.address]), [
    [0, 51, 'recipient-1'], [1, 49, 'recipient-2']
  ]);
  assert.deepEqual([json.totalInput, json.totalOutput, json.fee, json.inputCount, json.outputCount], [109, 100, 9, 1, 2]);
  assert.equal(json.inputs[0].prevout.amount, 109);
  assert.deepEqual(json.effects.map(({ type, amount }) => [type, amount]), [['utxo.spend', 109], ['utxo.output', 51], ['utxo.output', 49], ['utxo.fee', 9]]);
  assert.deepEqual(json.sighash, { all: false, anyoneCanPay: true, base: 'SINGLE', none: false, single: true, value: 131 });
});

test('Bitcoin rejects an oversized scale before expanding a decimal', () => {
  assert.throws(() => scenario('bitcoin-transfer', {
    recipients: [{ address: '', amount: '1e9999' }]
  }), /whole amount in sats/);
});

test('recipient suggestions use unique values from Edict comparisons and declarations', () => {
  const solana = scenario('solana-transfer');
  assert.equal(solana.input.instructions[0].call.arguments.to, '8qbHbw2BbbTHBW1sbeqakYXVKRQM8Ne7pLK7m6CVfeR');
  assert.equal(solana.input.effects[0].to, solana.input.instructions[0].call.arguments.to);
  const xlm = scenario('xlm-payment');
  assert.match(xlm.input.operations[0].transfer.to, /^GC/);
  assert.equal(xlm.input.effects[0].to, xlm.input.operations[0].transfer.to);
  assert.equal(scenario('xrp-payment').input.destination, 'rHb9CJAWyB4rj91VRWn96DkukG4bwdtyTh');
  assert.equal(scenario('x509-server').input.subject.commonName, 'api.svc.test');

  const conflicting = `authority "conflicting" {
    intent = "custom"
    version = "1"
    input request { recipient: Text }
    policy "conflicting" {
      allow if (request.recipient == "one" or request.recipient == "two")
    }
  }`;
  assert.equal(policyScenarioDefaults(conflicting).suggest('recipient'), undefined);
});

test('configured payment choices populate the checkout, payment and request together', () => {
  for (const id of ['ap2-payment', 'mcintent-payment']) {
    const { guided, json } = scenario(id);
    assert.deepEqual(guided.sections[0].fields.merchant.choices, [{ label: 'Office Shop', value: 'officeShop' }]);
    assert.equal(json.payment.payee.website, 'https://office.example');
    assert.equal(json.checkout.content.merchant.website, json.payment.payee.website);
    assert.equal(json.payment.instrument.id, 'card-1');
    assert.equal(json.request.actionCount, 1);
    assert.equal(json.request.allAmountsKnown, true);
    assert.equal(json.purchases[0].payment.amount, json.payment.amount);
  }
});

test('simulation schema and evaluation share the existing authority write permission', () => {
  for (const path of ['/v1/policies/simulate', '/v1/policies/simulate/schema']) {
    assert.equal(resourceAllowed({ actions: { readAuthorities: true, writeAuthorities: false } }, path), false);
    assert.equal(resourceAllowed({ actions: { readAuthorities: true, writeAuthorities: true } }, path), true);
  }
});
