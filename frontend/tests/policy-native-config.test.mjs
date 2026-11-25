import assert from 'node:assert/strict';
import test from 'node:test';
import {
  nativeConfigObject,
  newNativeConfigEntry,
  readNativeConfig,
  validateNativeConfig,
  writeNativeConfig
} from '../src/util/policy-native-config.ts';

const address = '0x1111111111111111111111111111111111111111';
const second = '0x2222222222222222222222222222222222222222';
const policy = {
  id: 'test',
  fallback: 'DENY',
  allow: [{ id: 'limit', where: ['payment.payeeIs(merchants.officeShop)'] }]
};

const document = (type, config) => ({
  schemaVersion: 'verdict.authority/v1',
  id: 'example',
  version: '1',
  type,
  metadata: { title: 'Original' },
  config,
  policy
});

const identity = (alias, row) => ({ uid: crypto.randomUUID(), alias, source: JSON.stringify(row), advanced: false });

test('payment identity additions preserve rules and reject duplicate names, duplicate identities and incomplete entries', () => {
  const original = document('ap2.mandate', { merchants: {}, methods: {} });
  const model = readNativeConfig(original);

  assert.equal(validateNativeConfig(model).length, 2);

  model.groups.merchants.entries.push(identity('officeShop', { website: 'https://shop.example' }));
  model.groups.methods.entries.push(identity('companyCard', { id: 'card-1', type: 'card' }));

  assert.deepEqual(validateNativeConfig(model), []);

  const output = writeNativeConfig(model);

  assert.deepEqual(output.policy, policy);
  assert.deepEqual(output.metadata, original.metadata);
  assert.deepEqual(original.config, { merchants: {}, methods: {} });

  model.groups.merchants.entries.push(identity('backup', { website: 'https://shop.example' }));

  assert.match(validateNativeConfig(model)[0].message, /already configured/);

  model.groups.merchants.entries[1] = identity('officeShop', { id: 'shop-2' });

  assert.match(validateNativeConfig(model)[0].message, /already uses this name/);

  model.groups.merchants.entries[1] = identity('backup', {});

  assert.throws(() => writeNativeConfig(model), /merchant ID or website/);

  model.groups.merchants.entries[1] = identity('backup', { website: 'https://user:secret@shop.example/#fragment' });

  assert.match(validateNativeConfig(model)[0].message, /without sign-in details/);
});

test('contract lists and maps preserve custom ABI configuration while checking addresses and duplicates', () => {
  const custom = {
    name: 'vault',
    address,
    functions: [
      {
        signature: 'withdraw(address,uint256)',
        arguments: ['to', 'amount'],
        effects: [{ type: 'vault.withdraw', fields: { to: '$to', amount: '$amount' } }]
      }
    ]
  };
  const original = document('evm.transaction', { chainId: '9223372036854775807', contracts: [custom] });
  const model = readNativeConfig(original);

  assert.equal(model.groups.contracts.entries[0].advanced, true);
  assert.deepEqual(nativeConfigObject(model.groups.contracts.entries[0]), custom);

  model.groups.contracts.entries.push(identity('', { standard: 'erc20', address: second }));

  const output = writeNativeConfig(model);

  assert.deepEqual(output.config.contracts[0], custom);
  assert.equal(output.config.chainId, '9223372036854775807');
  assert.deepEqual(output.policy, original.policy);

  model.groups.contracts.entries.push(
    identity('', { standard: 'erc20', address: address.toUpperCase().replace('0X', '0x') })
  );

  assert.ok(validateNativeConfig(model).some((issue) => issue.message.includes('already configured')));

  const mapped = readNativeConfig(document('evm.transaction', { contracts: { [address]: { standard: 'erc20' } } }));

  assert.deepEqual(writeNativeConfig(mapped).config.contracts, { [address]: { standard: 'erc20' } });

  const invalid = readNativeConfig(
    document('evm.transaction', {
      contracts: [{ name: 'vault', address, functions: [{ arguments: [], effects: [] }] }]
    })
  );

  assert.throws(() => writeNativeConfig(invalid), /function name and its argument types/);
});

test('TRON contracts use native TRC20 entries and unfinished edits never emit converted data', () => {
  const model = readNativeConfig(document('tron.transaction', {}));
  const row = newNativeConfigEntry('contracts', model.type);

  model.groups.contracts.entries.push(row);

  assert.throws(() => writeNativeConfig(model), /TRON Base58 address/);

  row.source = JSON.stringify({ standard: 'trc20', address: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8' });

  assert.deepEqual(validateNativeConfig(model), []);
  assert.deepEqual(writeNativeConfig(model).config.contracts, [
    { standard: 'trc20', address: 'TJRabPrwbZy45sbavfcjinPJC18kjpRTv8' }
  ]);

  row.source = '{"standard":"trc20","address":"one","address":"two"}';

  assert.throws(() => writeNativeConfig(model), /without duplicate fields/);
  assert.throws(() => readNativeConfig(document('ap2.mandate', { merchants: [], methods: {} })), /named object/);
});
