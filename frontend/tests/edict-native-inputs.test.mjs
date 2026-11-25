import assert from 'node:assert/strict';
import test from 'node:test';
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { parseEdict } from '../src/language/edict/parser.ts';
import { edictCompletions } from '../src/util/edict-language.ts';
import { createEdict } from '../src/util/edict-document.ts';
import { edictNamedTypes, edictSymbols, edictType } from '../src/util/edict-types.ts';
import { edictInstructions } from '../src/util/edict-instructions.ts';

function document(intent) {
  const result = parseEdict(createEdict(intent));

  assert.deepEqual(result.issues, []);

  return result.document;
}

function roots(intent) {
  return Object.fromEntries(edictSymbols(document(intent)).map((symbol) => [symbol.name, symbol.type]));
}

function complete(intent, expression) {
  const source = createEdict(intent).replace('default deny', `allow if (${expression})\ndefault deny`);

  return edictCompletions(source, source.indexOf(expression) + expression.length).map((item) => item.label);
}

function withoutDefault({ defaultSource, ...type }) {
  return type;
}

test('Bitcoin exposes full transactions and native input, output and script helper types', () => {
  const values = roots('bitcoin.transaction');
  const transaction = values.transaction.fields;

  for (const name of ['inputs', 'outputs', 'sighash', 'signing', 'totalInput', 'totalOutput', 'fee', 'effects']) {
    assert.deepEqual(withoutDefault(transaction[name]), values[name], name);
    assert.ok(complete('bitcoin.transaction', 'transaction.').includes(name), name);
  }

  const input = transaction.inputs.element.fields;

  for (const name of ['finalSequence', 'rbf', 'coinbase', 'hasScriptSig'])
    assert.equal(input[name].kind, 'Boolean', name);

  assert.equal(input.scriptSigHex.kind, 'Text');
  assert.equal(input.witnessPushCount.kind, 'Integer');
  assert.equal(input.prevout.fields.txId.kind, 'Text');

  const output = transaction.outputs.element.fields;

  for (const name of ['dataHex', 'dataUtf8', 'witnessVersion', 'witnessProgramHex', 'requiredSignatures'])
    assert.equal(output.script.fields[name].kind, 'Optional', name);

  assert.equal(output.script.fields.pubKeyHexes.element.kind, 'Text');
  assert.equal(transaction.previousTransactions.element.fields.inputs, undefined);
  assert.deepEqual(edictType('Input', document('bitcoin.transaction')).fields, input);
  assert.deepEqual(edictType('Output', document('bitcoin.transaction')).fields, output);
});

test('XRP preserves nullable direct fields and nonnullable amounts in batch payments', () => {
  const values = roots('xrp.transaction');

  for (const name of ['destination', 'amount', 'destinationTag', 'sourceTag', 'flags'])
    assert.equal(values[name].kind, 'Optional', name);

  assert.equal(values.amount.element.kind, 'Integer');
  assert.equal(values.signingPublicKey.kind, 'Text');

  const payment = values.payments.element;

  assert.equal(payment.fields.amount.kind, 'Integer');
  assert.equal(payment.fields.destinationTag.kind, 'Optional');
  assert.equal(payment.fields.sourceTag.kind, 'Optional');
  assert.deepEqual(edictType('Payment', document('xrp.transaction')), payment);

  for (const name of ['amount', 'destinationTag', 'payments'])
    assert.ok(complete('xrp.transaction', 'transaction.').includes(name));
});

test('agentic payment completion and helper types use flat payment fields for both protocols', async () => {
  for (const intent of ['ap2.mandate', 'mcintent.mandate']) {
    const values = roots(intent);
    const payment = values.payment;

    assert.equal(payment.fields.amount.kind, 'Integer');
    assert.equal(payment.fields.currency.kind, 'Text');
    assert.equal(payment.fields.instrument.fields.id.kind, 'Text');
    assert.equal(payment.fields.payment_amount, undefined);
    assert.equal(payment.fields.payment_instrument, undefined);
    assert.deepEqual(withoutDefault(values.purchases.element.fields.payment), payment);
    assert.deepEqual(edictType('Payment', document(intent)), payment);

    const completions = complete(intent, 'payment.');

    for (const name of ['payee', 'instrument', 'amount', 'currency']) assert.ok(completions.includes(name), name);

    for (const name of ['payment_amount', 'payment_instrument', 'minorUnits'])
      assert.equal(completions.includes(name), false, name);

    const helper = createEdict(intent).replace(
      '    policy',
      '    fn amount(value: Payment): Integer {\n        return payment.minorUnits("1", "USD")\n    }\n    policy'
    );
    const caret = helper.indexOf('return payment.') + 'return payment.'.length;
    const functions = edictCompletions(helper, caret).map((item) => item.label);

    assert.ok(functions.includes('minorUnits'));
    assert.equal(functions.includes('amount'), false);

    const instructions = await edictInstructions(intent);

    assert.ok(instructions.includes('payment.amount'));
    assert.ok(instructions.includes('payment.instrument'));

    for (const template of EDICT_TEMPLATES.filter((item) => item.type === intent))
      assert.doesNotMatch(template.source, /payment_amount|payment_instrument/);
  }
});

test('expanded native schemas retain transaction lists, decoded calls and nullable transfers', () => {
  const evm = parseEdict(EDICT_TEMPLATES.find((item) => item.id === 'evm-transfer').source).document;
  const transaction = edictNamedTypes(evm).Transaction;

  for (const name of ['nonce', 'to', 'data', 'type', 'gasPrice', 'maxFeePerGas', 'selector'])
    assert.ok(transaction.fields[name], name);

  assert.equal(transaction.fields.data.kind, 'Bytes');

  const solana = roots('solana.transaction').transaction.fields;

  assert.equal(solana.computeUnitLimit.kind, 'Optional');
  assert.equal(solana.computeUnitPrice.kind, 'Integer');
  assert.equal(solana.instructions.element.fields.call.fields.arguments.fields.amount.element.kind, 'Integer');

  const tron = roots('tron.transaction').transaction.fields;

  assert.equal(tron.contracts.element.fields.call.kind, 'Optional');
  assert.equal(tron.contracts.element.fields.permissionId.kind, 'Integer');
  assert.equal(tron.memoHex.kind, 'Text');

  const xlm = roots('xlm.transaction').transaction.fields;

  assert.equal(xlm.operations.element.fields.transfer.kind, 'Optional');
  assert.equal(xlm.operations.element.fields.transfer.element.fields.amount.kind, 'Integer');
});
