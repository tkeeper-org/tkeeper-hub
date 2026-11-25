import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { EDICT_WIRE_TYPES } from '../src/constant/edict-wire.ts';
import { parseEdict } from '../src/language/edict/parser.ts';
import {
  edictInterfaceAddressError,
  readEdictInterface,
  validEdictInterface,
  writeEdictInterface
} from '../src/util/edict-interface.ts';

function declaration(source) {
  const result = parseEdict(source);

  assert.deepEqual(result.issues, []);

  return result.document.declarations.find((item) => item.kind === 'extensionDeclaration');
}

function wrap(source) {
  return `authority "interface-test" {\n${source}\npolicy "p" { default deny }\n}`;
}

function shape(value) {
  return { ...value, methods: value.methods.map(({ properties, ...method }) => method) };
}

test('interface editing retains native arguments, local structs and method settings across every wire family', () => {
  for (const [module, types] of Object.entries(EDICT_WIRE_TYPES)) {
    const abi = module === 'evm' || module === 'tron';
    const address =
      module === 'evm' ? '0x' + '11'.repeat(20) : module === 'tron' ? '41' + '11'.repeat(20) : 'native-address';

    for (let seed = 0; seed < types.length; seed++) {
      const element = types[seed];
      const type = abi ? `${element}[${seed + 1}][]` : `Vec<Option<${element}>>`;
      const value = {
        name: 'token',
        address,
        structs: [{ name: 'Batch', fields: [{ name: 'items', type }] }],
        methods: [
          {
            name: 'submit',
            parameters: [{ name: 'batches', type: abi ? 'Batch[]' : 'Vec<Batch>' }],
            returns: 'bool',
            properties: '',
            discriminator: module === 'solana' ? '01020304' : '',
            accounts: module === 'solana' ? [{ name: 'owner', signer: true, writable: false, address: '' }] : []
          }
        ]
      };

      assert.equal(validEdictInterface(value, module), true, module + ': ' + type);

      const source = writeEdictInterface(value, module);
      const parsed = declaration(wrap(source));

      assert.deepEqual(shape(readEdictInterface(parsed)), shape(value), module + ': ' + type);
      assert.equal(writeEdictInterface(readEdictInterface(parsed), module, parsed), source);
    }
  }
});

test('editing existing interfaces preserves structural source and unedited declaration properties', () => {
  for (const module of ['evm', 'tron', 'solana', 'soroban']) {
    const source = readFileSync(
      new URL(`../../src/test/resources/policies/extension-${module}.edict`, import.meta.url),
      'utf8'
    );
    const original = declaration(source);
    const draft = readEdictInterface(original);
    const updated = declaration(wrap(writeEdictInterface(draft, module, original)));

    assert.deepEqual(shape(readEdictInterface(updated)), shape(draft));
  }

  const original = declaration(
    wrap(
      'contract token: tron {\naddress = "411111111111111111111111111111111111111111"\nabi = "installed"\nfn transfer(to: address)\n}'
    )
  );

  assert.match(writeEdictInterface(readEdictInterface(original), 'tron', original), /abi = "installed"/);
});

test('TRON interface addresses preserve Base58 case and accept native hex without accepting EVM addresses', () => {
  for (const address of [
    'TD5gsCwxykWsLN9aPrq2TAfNjByuZKYp4E',
    '41' + 'Ab'.repeat(20),
    '0x41' + 'aB'.repeat(20),
    '0X41' + 'AB'.repeat(20)
  ]) {
    assert.equal(edictInterfaceAddressError('tron', address), '');

    const value = {
      name: 'token',
      address,
      structs: [],
      methods: [{ name: 'transfer', parameters: [], returns: '', properties: '', discriminator: '', accounts: [] }]
    };

    assert.equal(readEdictInterface(declaration(wrap(writeEdictInterface(value, 'tron')))).address, address);
  }

  for (const address of ['0x' + '11'.repeat(20), '42' + '11'.repeat(20), 'T' + '0'.repeat(33), 'not-an-address'])
    assert.ok(edictInterfaceAddressError('tron', address));
});

test('interface validation rejects duplicate names, broken layouts and incomplete Solana metadata', () => {
  const original = declaration(
    readFileSync(new URL('../../src/test/resources/policies/extension-tron.edict', import.meta.url), 'utf8')
  );
  const value = readEdictInterface(original);

  assert.equal(validEdictInterface(value, 'tron'), true);
  assert.equal(validEdictInterface({ ...value, methods: [...value.methods, ...value.methods] }, 'tron'), false);
  assert.equal(validEdictInterface({ ...value, structs: [...value.structs, ...value.structs] }, 'tron'), false);
  assert.equal(validEdictInterface({ ...value, address: '' }, 'tron'), false);
  assert.equal(validEdictInterface({ ...value, methods: [{ ...value.methods[0], returns: 'Vec<' }] }, 'tron'), false);
  assert.equal(validEdictInterface(value, 'solana'), false);
});
