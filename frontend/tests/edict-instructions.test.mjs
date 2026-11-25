import assert from 'node:assert/strict';
import test from 'node:test';
import { EDICT_INTENTS } from '../src/constant/edict.ts';
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { edictInstructions } from '../src/util/edict-instructions.ts';
import grammar from '../grammar/source.json' with { type: 'json' };
import docs from '../src/constant/edict-docs.json' with { type: 'json' };
import nativeTypes from '../src/constant/edict-native-types.json' with { type: 'json' };
import nativeCallTypes from '../src/constant/edict-native-call-types.json' with { type: 'json' };

test('Ask AI downloads a self-contained reference for each supported signing intent', async () => {
  for (const intent of EDICT_INTENTS) {
    const instructions = await edictInstructions(intent.id);

    assert.ok(instructions.includes('Intent: ' + intent.id));
    assert.ok(instructions.includes(grammar.sha256));
    assert.ok(instructions.includes('grammar Edict;'));
    assert.ok(instructions.includes('Do not treat the examples below as my requirements'));
    assert.ok(instructions.includes('never request private keys'));

    const contract = instructions.split('## Contract\n')[1].split('The following JSON')[0];

    assert.doesNotMatch(contract, /\bundefined\b/);
    assert.equal(contract.includes('Declare exactly one input named request'), intent.id === 'custom');
    assert.ok(instructions.includes('Omitting the fallback means default deny'));
    assert.ok(instructions.includes('skips external PDP calls during simulation and assumes true'));

    if (intent.id === 'x509.tbs-certificate') assert.match(contract, /validity\.notBefore and validity\.notAfter.*text/);

    for (const template of EDICT_TEMPLATES.filter((template) => template.type === intent.id))
      assert.ok(instructions.includes(template.source));

    if (['evm.transaction', 'tron.transaction'].includes(intent.id)) assert.ok(instructions.includes('bytes20'));
    if (intent.id === 'tron.transaction') {
      assert.ok(instructions.includes('tron.addressEquals'));
      assert.ok(instructions.includes('"callValue"'));
      assert.ok(instructions.includes('"callTokenValue"'));
      assert.ok(instructions.includes('"tokenId"'));
      assert.ok(instructions.includes('Local structs map to ABI tuples'));
    }
    if (intent.id === 'xlm.transaction') assert.ok(instructions.includes('Option<T>'));
    if (intent.id === 'evm.7702') assert.ok(instructions.includes('zero chain ID'));
    if (intent.id === 'evm.2612') assert.ok(instructions.includes('token base units'));
    if (intent.id === 'evm.3009') assert.ok(instructions.includes('transfer != null'));
  }

  await assert.rejects(edictInstructions('unknown'), /Choose a signing intent/);
});

test('every intent distinguishes missing requirements from a complete policy request', async () => {
  for (const intent of EDICT_INTENTS) {
    const instructions = await edictInstructions(intent.id);

    assert.ok(instructions.includes('Use the requirements already provided'));
    assert.ok(instructions.includes('Ask only for missing details'));
    assert.ok(instructions.includes('without asking me to repeat or confirm them'));
    assert.ok(instructions.includes('single fenced edict code block'));
    assert.ok(instructions.includes('preserving my requirements'));
    assert.ok(instructions.indexOf('## Task and response') < instructions.indexOf('## Contract'));
    assert.ok(instructions.indexOf('## Complete examples') < instructions.indexOf('<reference_material>'));
    assert.ok(instructions.trimEnd().endsWith('</reference_material>'));
  }
});

test('every EVM intent includes the complete shared EVM guide', async () => {
  for (const intent of ['evm.transaction', 'evm.7702', 'evm.2612', 'evm.3009']) {
    const instructions = await edictInstructions(intent);

    assert.ok(instructions.includes(docs.intents['evm.transaction'].text));
  }
});

test('input schemas remain complete and native declarations describe their separate contract', async () => {
  for (const intent of EDICT_INTENTS) {
    const instructions = await edictInstructions(intent.id);

    const ordinary = instructions.split('Available native inputs without contract/program declarations:')[1];
    const schema = ordinary.split('```json\n')[1].split('\n```')[0];

    assert.deepEqual(JSON.parse(schema), nativeTypes[intent.id]);
    assert.ok(instructions.includes('Defaults describe absent decoded values'));

    if (nativeCallTypes[intent.id]) {
      assert.ok(instructions.includes('These inputs replace the ordinary native roots above'));
      assert.ok(instructions.includes(JSON.stringify(nativeCallTypes[intent.id], null, 2)));
    }
  }
});

test('both payment prompts describe configuration-derived catalogs and current payment fields', async () => {
  for (const intent of ['ap2.mandate', 'mcintent.mandate']) {
    const instructions = await edictInstructions(intent);

    assert.ok(instructions.includes('config.merchants and config.methods'));
    assert.ok(instructions.includes('payment.amount, payment.currency and payment.instrument'));
    assert.ok(instructions.includes('purchases list covers the whole request'));
    assert.ok(instructions.includes('p.payment.amount'));
  }
});
