import assert from 'node:assert/strict';
import test from 'node:test';
import {
  contractArgumentTypes,
  contractEffectSources,
  contractFunctionRows,
  editableContractFunctions,
  contractEffectReferenceExists,
  renameContractArgument
} from '../src/util/policy-contract.ts';
import { readNativeConfig, validateNativeConfig, writeNativeConfig } from '../src/util/policy-native-config.ts';

test('contract function maps retain exact signatures, aliases and described actions', () => {
  const configured = {
    'withdraw(address,uint256)': {
      argumentNames: ['to', 'amount'],
      effects: [
        {
          type: 'vault.withdraw',
          fields: { vault: '$transaction.to', to: '$to', amount: '$amount', memo: '$$literal' }
        }
      ]
    }
  };

  assert.deepEqual(contractFunctionRows(configured), [
    { signature: 'withdraw(address,uint256)', ...configured['withdraw(address,uint256)'] }
  ]);
  assert.deepEqual(contractArgumentTypes('withdraw(address,uint256)'), ['address', 'uint256']);
  assert.deepEqual(contractArgumentTypes('pause()'), []);
  assert.deepEqual(contractArgumentTypes('withdraw('), []);
  assert.deepEqual(
    contractFunctionRows({ 'pause()': { signature: null, args: [], effects: [{ type: 'vault.pause', fields: {} }] } }),
    [{ signature: 'pause()', args: [], effects: [{ type: 'vault.pause', fields: {} }] }]
  );
});

test('contract effect source choices contain only real transaction/call fields and declared arguments', () => {
  const sources = contractEffectSources(['to', 'amount']);

  assert.ok(sources.some((source) => source.value === '$amount'));
  assert.ok(sources.some((source) => source.value === '$transaction.to'));
  assert.ok(sources.some((source) => source.value === '$call.signature'));
  assert.ok(!sources.some((source) => source.value === '$call.to'));
  assert.ok(!sources.some((source) => source.value === '$transaction.from'));
});

test('payment identity can be retained while its other required group is still being configured', () => {
  const source = {
    type: 'ap2.mandate',
    config: { merchants: { shop: { id: 'merchant-1' } }, methods: {} },
    policy: {}
  };
  const model = readNativeConfig(source);

  assert.equal(validateNativeConfig(model).length, 1);
  assert.throws(() => writeNativeConfig(model), /payment method/);
  assert.deepEqual(writeNativeConfig(model, true), source);

  model.groups.merchants.entries[0].alias = '';

  assert.throws(() => writeNativeConfig(model, true), /name/);
});

test('unsupported function settings stay in source rather than getting simplified by form edits', () => {
  assert.equal(editableContractFunctions([42]), false);
  assert.equal(editableContractFunctions([{ signature: 'call()', unsupported: true }]), false);
  assert.equal(
    editableContractFunctions([
      { signature: 'call()', arguments: [], effects: [{ type: 'call.done', fields: { exact: { nested: 1 } } }] }
    ]),
    true
  );
});

test('function signatures require the same number of named arguments as the native ABI parser', () => {
  const model = readNativeConfig({
    type: 'evm.transaction',
    config: {
      contracts: [
        {
          name: 'vault',
          address: '0x4444444444444444444444444444444444444444',
          functions: [
            {
              signature: 'withdraw(address,uint256)',
              arguments: ['recipient'],
              effects: [{ type: 'vault.withdraw', fields: { to: '$recipient' } }]
            }
          ]
        }
      ]
    }
  });

  assert.match(validateNativeConfig(model)[0].message, /one name to each argument/);

  const definition = JSON.parse(model.groups.contracts.entries[0].source);

  definition.functions[0].arguments = ['recipient', 'amount'];
  model.groups.contracts.entries[0].source = JSON.stringify(definition);

  assert.deepEqual(validateNativeConfig(model), []);
});

test('ABI action mappings accept native aliases and positional arguments while rejecting unavailable paths', () => {
  const names = ['recipient', 'amount'];

  for (const reference of [
    '$recipient',
    '$amount',
    '$0',
    '$1',
    '$arguments.amount',
    '$call.arguments.recipient',
    '$call.arguments.1',
    '$call.arguments',
    '$transaction.to',
    '$tx.value',
    '$call.signature',
    '$$literal',
    'fixed'
  ])
    assert.equal(contractEffectReferenceExists(reference, names), true, reference);

  for (const reference of [
    '$missing',
    '$2',
    '$01',
    '$arguments.oldAmount',
    '$call.arguments.missing',
    '$transaction.from',
    '$call.to',
    '$amount.nested'
  ])
    assert.equal(contractEffectReferenceExists(reference, names), false, reference);

  const model = readNativeConfig({
    type: 'evm.transaction',
    config: {
      contracts: [
        {
          name: 'vault',
          address: '0x4444444444444444444444444444444444444444',
          functions: [
            {
              signature: 'withdraw(address,uint256)',
              arguments: names,
              effects: [{ type: 'vault.withdraw', fields: { amount: '$oldAmount' } }]
            }
          ]
        }
      ]
    }
  });

  assert.match(validateNativeConfig(model)[0].message, /amount.*\$oldAmount/);
});

test('renaming an ABI argument updates exact references while preserving escaped literals and positional bindings', () => {
  const effects = [
    {
      type: 'vault.withdraw',
      fields: {
        first: '$amount',
        second: '$arguments.amount',
        third: '$call.arguments.amount',
        fixed: '$$amount',
        to: '$recipient',
        positional: '$1',
        other: '$amountExtra',
        nested: { value: '$amount' }
      }
    }
  ];
  const renamed = renameContractArgument(effects, 'amount', 'quantity');

  assert.deepEqual(renamed[0].fields, {
    first: '$quantity',
    second: '$arguments.quantity',
    third: '$call.arguments.quantity',
    fixed: '$$amount',
    to: '$recipient',
    positional: '$1',
    other: '$amountExtra',
    nested: { value: '$amount' }
  });
  assert.equal(effects[0].fields.first, '$amount');
  assert.deepEqual(renameContractArgument(effects, '', 'quantity'), effects);
  assert.deepEqual(renameContractArgument(effects, '1', 'quantity'), effects);
});
