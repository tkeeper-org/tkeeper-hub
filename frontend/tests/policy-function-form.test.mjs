import assert from 'node:assert/strict';
import test from 'node:test';
import { VERDICT_FUNCTIONS } from '../src/constant/verdict-catalog.ts';
import { POLICY_DELEGATION_CONSTRAINTS } from '../src/constant/policy-function-form.ts';
import { POLICY_FUNCTION_CONTRACTS } from '../src/constant/policy-function-contract.ts';
import { getVerdictCatalog } from '../src/util/verdict-catalog.ts';
import { policyBuilderFields, policyValueExpression } from '../src/util/policy-rule-builder.ts';
import {
  policyCollectionItemFields,
  policyEffectTypes,
  policyFunctionDefault,
  policyFunctionForm,
  policyNumericEffectFields,
  policyPaymentAmountError,
  renamePolicyBinding,
  validatePolicyFunctionValues,
  validatePolicyValueConstraints
} from '../src/util/policy-function-form.ts';

function fixture(type, config = {}) {
  const document = { type, config, policy: { variables: { recipient: 'recipient-address' } } };
  const catalog = getVerdictCatalog(type, config);

  return { document, fields: policyBuilderFields(document, catalog.fields), functions: catalog.functions };
}

const field = (value) => ({ mode: 'field', value });

const literal = (value, literalType) => ({ mode: 'literal', value, ...(literalType ? { literalType } : {}) });

test('every registered signature has a semantic form with complete argument metadata', () => {
  assert.equal(VERDICT_FUNCTIONS.length, 160);

  const families = new Set();

  for (const fn of VERDICT_FUNCTIONS) {
    const form = policyFunctionForm(fn);

    assert.ok(form.family, fn.id);
    assert.equal(form.arguments.length, fn.arguments.length, fn.id);
    assert.ok(
      form.arguments.every((argument) => argument.label && argument.type && argument.widget),
      fn.id
    );

    families.add(form.family);
  }

  assert.equal(families.size, 17);
});

test('native effect options follow the authority and configured contracts', () => {
  assert.deepEqual(
    policyEffectTypes(fixture('evm.transaction').document).map((effect) => effect.type),
    ['native.transfer']
  );

  const evm = fixture('evm.transaction', { contracts: [{ standard: 'erc20', address: '0x123' }] });

  assert.deepEqual(
    policyEffectTypes(evm.document).map((effect) => effect.type),
    ['native.transfer', 'erc20.transfer', 'erc20.approval', 'erc20.transferFrom']
  );
  assert.deepEqual(
    policyEffectTypes(fixture('bitcoin.transaction').document).map((effect) => effect.type),
    ['utxo.spend', 'utxo.output', 'utxo.data', 'utxo.fee']
  );
  assert.equal(
    policyEffectTypes(fixture('bitcoin.transaction').document)[1].fields.find((field) => field.name === 'amount').type,
    'bigint'
  );
  assert.deepEqual(
    policyNumericEffectFields(
      policyEffectTypes(fixture('solana.transaction').document).find((effect) => effect.type === 'spl.ata.create')
    ),
    []
  );
  assert.deepEqual(
    policyEffectTypes(fixture('tron.transaction').document).map((effect) => effect.type),
    ['native.transfer']
  );
  assert.equal(policyEffectTypes(fixture('xrp.transaction').document)[0].unit, 'Drops');
  assert.deepEqual(policyEffectTypes(fixture('x509.tbs-certificate').document), []);
});

test('custom typed and ABI effect fields retain declared value types', () => {
  const custom = fixture('custom', {
    fields: { amount: { type: 'decimal' }, customer: { type: 'object', fields: { id: { type: 'string' } } } },
    effects: [
      {
        type: 'office.purchase',
        fields: { amount: '$amount', customerId: '$customer.id', fixed: false, label: '$$price' }
      }
    ]
  });
  const effect = policyEffectTypes(custom.document)[0];

  assert.equal(effect.type, 'office.purchase');
  assert.deepEqual(
    effect.fields.map((field) => [field.name, field.type]),
    [
      ['amount', 'decimal'],
      ['customerId', 'string'],
      ['fixed', 'bool'],
      ['label', 'string']
    ]
  );
  assert.deepEqual(policyNumericEffectFields(effect), []);

  const evm = fixture('evm.transaction', {
    contracts: [
      {
        functions: [
          {
            signature: 'withdraw(address,uint256,bool)',
            arguments: ['recipient', 'quantity', 'urgent'],
            effects: [
              {
                type: 'vault.withdraw',
                fields: {
                  to: '$recipient',
                  amount: '$quantity',
                  urgent: '$urgent',
                  value: '$transaction.value',
                  unknown: '$something'
                }
              }
            ]
          }
        ]
      }
    ]
  });

  assert.deepEqual(
    policyEffectTypes(evm.document)
      .find((effect) => effect.type === 'vault.withdraw')
      .fields.map((field) => [field.name, field.type]),
    [
      ['to', 'string'],
      ['amount', 'bigint'],
      ['urgent', 'bool'],
      ['value', 'bigint'],
      ['unknown', 'any']
    ]
  );
});

test('effect matching writes selected properties with exact types and configured field references', () => {
  const { document, fields, functions } = fixture('bitcoin.transaction');
  const value = policyFunctionDefault(
    functions.find((fn) => fn.id === 'effect.all'),
    document,
    fields
  );

  value.arguments[1] = literal('utxo.output');
  value.arguments[2] = {
    mode: 'literal',
    value: '',
    entries: [
      { key: 'address', value: field('recipient') },
      { key: 'amount', value: literal('9007199254740993', 'bigint') },
      { key: 'outputIndex', value: literal('0', 'int') }
    ]
  };
  validatePolicyFunctionValues(value, functions);

  assert.equal(
    policyValueExpression(value, 'bool', fields, functions).source,
    'effect.all(effects, "utxo.output", {"address": recipient, "amount": bigint.from("9007199254740993"), "outputIndex": 0})'
  );

  value.arguments[1] = literal('');

  assert.throws(() => validatePolicyFunctionValues(value, functions), /Choose effect/);
});

test('payment identity forms use only configured identities and amount fields start empty', () => {
  const { document, fields, functions } = fixture('ap2.mandate', {
    merchants: { 'office-shop': { website: 'https://office.example' } },
    methods: { card: { id: 'card-1' } }
  });
  const merchant = policyFunctionDefault(
    functions.find((fn) => fn.id === 'payment.payeeIs'),
    document,
    fields
  );

  assert.equal(merchant.arguments[0].value, 'merchants["office-shop"]');
  assert.equal(
    policyValueExpression(merchant, 'bool', fields, functions).source,
    'payment.payeeIs(merchants["office-shop"])'
  );

  const limit = policyFunctionDefault(
    functions.find((fn) => fn.id === 'payment.amountAtMost'),
    document,
    fields
  );

  assert.equal(limit.arguments[0].mode, 'literal');
  assert.equal(limit.arguments[0].value, '');
  assert.equal(limit.arguments[1].value, 'USD');
  assert.throws(() => validatePolicyFunctionValues(limit, functions), /Enter an amount/);

  limit.arguments[0] = literal('100.00');
  validatePolicyFunctionValues(limit, functions);

  assert.equal(policyValueExpression(limit, 'bool', fields, functions).source, 'payment.amountAtMost("100.00", "USD")');

  limit.arguments[0] = literal('100.0001');

  assert.throws(() => validatePolicyFunctionValues(limit, functions), /at most 2 decimal/);

  const identities = policyFunctionDefault(
    functions.find((fn) => fn.id === 'delegation.merchantsLimitedTo'),
    document,
    fields
  );

  assert.throws(() => validatePolicyFunctionValues(identities, functions), /Choose allowed merchants/);
});

test('new or changed signatures require an explicit reviewed form contract', () => {
  assert.deepEqual(Object.keys(POLICY_FUNCTION_CONTRACTS).sort(), VERDICT_FUNCTIONS.map((fn) => fn.id).sort());

  const declared = VERDICT_FUNCTIONS.find((fn) => fn.id === 'decimal.add');

  assert.throws(() => policyFunctionForm({ ...declared, id: 'decimal.newFunction' }), /reviewed form contract/);
  assert.throws(
    () => policyFunctionForm({ ...declared, arguments: [...declared.arguments, { name: 'scale', type: 'int' }] }),
    /reviewed form contract/
  );
  assert.throws(() => policyFunctionForm({ ...declared, returns: 'string' }), /reviewed form contract/);
});

test('payment limits use the same nonnegative currency precision rules as PaymentMoney', () => {
  assert.equal(policyPaymentAmountError('100.00', 'USD'), null);
  assert.equal(policyPaymentAmountError('100.000', 'USD'), 'USD allows at most 2 decimal places.');
  assert.equal(policyPaymentAmountError('100', 'JPY'), null);
  assert.equal(policyPaymentAmountError('100.0', 'JPY'), 'JPY allows whole amounts only.');
  assert.equal(policyPaymentAmountError('1.123', 'KWD'), null);
  assert.equal(policyPaymentAmountError('1.1234', 'KWD'), 'KWD allows at most 3 decimal places.');
  assert.match(policyPaymentAmountError('-1.00', 'USD'), /nonnegative/);
  assert.match(policyPaymentAmountError('1.00', 'ZZZ'), /ISO currency/);
  assert.match(policyPaymentAmountError('1.00', 'XXX'), /ISO currency/);
});

test('crypto byte lists are whole numbers and integer sums exclude actions without numeric properties', () => {
  const { document, fields, functions } = fixture('solana.transaction');
  const amount = policyFunctionDefault(
    functions.find((fn) => fn.id === 'effect.amount'),
    document,
    fields
  );

  amount.arguments[1] = literal('spl.ata.create');

  assert.throws(() => validatePolicyFunctionValues(amount, functions, document), /whole-number amount/);

  const digest = policyFunctionDefault(
    functions.find((fn) => fn.id === 'crypto.sha256'),
    document,
    fields
  );

  digest.arguments[0] = {
    mode: 'literal',
    value: '',
    literalType: 'list',
    itemType: 'int',
    items: [literal('0'), literal('255'), literal('-128')]
  };
  validatePolicyFunctionValues(digest, functions);

  assert.equal(policyValueExpression(digest, 'string', fields, functions).source, 'crypto.sha256([0, 255, -128])');

  digest.arguments[0].items.push(literal('256'));

  assert.throws(() => validatePolicyFunctionValues(digest, functions), /−128 to 255/);

  digest.arguments[0] = { mode: 'literal', value: '1\n2', literalType: 'list' };

  assert.throws(() => validatePolicyFunctionValues(digest, functions), /whole-number bytes/);
});

test('list predicates receive declared item fields rather than root fields or guessed Bitcoin fields', () => {
  const custom = fixture('custom', {
    fields: {
      items: {
        type: 'list',
        items: {
          type: 'object',
          fields: { quantity: { type: 'int' }, product: { type: 'object', fields: { sku: { type: 'string' } } } }
        }
      }
    }
  });

  assert.deepEqual(
    policyCollectionItemFields(custom.document, field('items'), custom.fields).map((field) => [field.path, field.type]),
    [
      ['item.quantity', 'int'],
      ['item.product.sku', 'string']
    ]
  );

  const bitcoin = fixture('bitcoin.transaction');
  const inputs = policyCollectionItemFields(bitcoin.document, field('inputs'), bitcoin.fields, 'input');

  assert.equal(inputs.find((field) => field.path === 'input.prevout.amount').type, 'bigint');
  assert.ok(!inputs.some((field) => field.path === 'input.amount' || field.path === 'input.inputIndex'));

  const outputs = policyCollectionItemFields(bitcoin.document, field('outputs'), bitcoin.fields);

  assert.equal(outputs.find((field) => field.path === 'item.amount').type, 'bigint');
  assert.equal(outputs.find((field) => field.path === 'item.index').type, 'int');
});

test('renaming a macro binding leaves quoted text and unrelated properties intact', () => {
  assert.equal(
    renamePolicyBinding('item.name == "item" && other.item == item.id', 'item', 'entry'),
    'entry.name == "item" && other.item == entry.id'
  );
  assert.equal(renamePolicyBinding("item.name == 'it\\\'em'", 'item', 'entry'), "entry.name == 'it\\\'em'");

  const { document, fields, functions } = fixture('custom', {
    fields: { roles: { type: 'list', items: { type: 'string' } } }
  });
  const all = policyFunctionDefault(
    functions.find((fn) => fn.id === 'value.all'),
    document,
    fields
  );

  all.arguments[0].value = 'bad name';

  assert.throws(() => validatePolicyFunctionValues(all, functions), /entry a name/);
});

test('each payment helper gets identities, currency amounts or actual delegation constraint choices', () => {
  const identitySingles = {
    'payment.payeeIs': 'merchants',
    'payment.methodIs': 'methods',
    'checkout.merchantIs': 'merchants'
  };
  const identityLists = {
    'delegation.merchantsLimitedTo': 'merchants',
    'delegation.payeesLimitedTo': 'merchants',
    'delegation.methodsLimitedTo': 'methods'
  };
  const amounts = [
    'payment.amountAtMost',
    'payment.amountAtLeast',
    'payment.amountEquals',
    'request.totalAtMost',
    'delegation.maxAmountAtMost'
  ];

  for (const [id, group] of Object.entries(identitySingles))
    assert.deepEqual(
      policyFunctionForm(VERDICT_FUNCTIONS.find((fn) => fn.id === id)).arguments.map((arg) => [arg.widget, arg.group]),
      [['identity', group]],
      id
    );

  for (const [id, group] of Object.entries(identityLists))
    assert.deepEqual(
      policyFunctionForm(VERDICT_FUNCTIONS.find((fn) => fn.id === id)).arguments.map((arg) => [arg.widget, arg.group]),
      [['identities', group]],
      id
    );

  for (const id of amounts)
    assert.deepEqual(
      policyFunctionForm(VERDICT_FUNCTIONS.find((fn) => fn.id === id)).arguments.map((arg) => [arg.widget, arg.type]),
      [
        ['value', 'decimal'],
        ['currency', 'string']
      ],
      id
    );

  const fn = VERDICT_FUNCTIONS.find((fn) => fn.id === 'delegation.hasOnlyConstraints');

  assert.deepEqual(
    policyFunctionForm(fn).arguments.map((arg) => [arg.widget, arg.type]),
    [['constraints', 'list']]
  );
  assert.equal(POLICY_DELEGATION_CONSTRAINTS.length, 11);

  const { document, fields, functions } = fixture('ap2.mandate');
  const choice = policyFunctionDefault(fn, document, fields);

  assert.throws(() => validatePolicyFunctionValues(choice, functions), /future constraint/);

  choice.arguments[0] = literal('checkout.allowed_merchants\npayment.amount_range');
  validatePolicyFunctionValues(choice, functions);

  assert.equal(
    policyValueExpression(choice, 'bool', fields, functions).source,
    'delegation.hasOnlyConstraints(["checkout.allowed_merchants","payment.amount_range"])'
  );
});

test('date functions start with a date picker when native roots contain no timestamps', () => {
  const { document, fields, functions } = fixture('ap2.mandate');

  for (const fn of functions.filter((fn) => fn.name.startsWith('time.') && fn.arguments.length)) {
    const form = policyFunctionForm(fn);

    assert.ok(
      form.arguments.every((argument) => argument.type === 'time'),
      fn.id
    );

    const value = policyFunctionDefault(fn, document, fields);

    assert.equal(value.arguments[0].mode, 'literal', fn.id);
    assert.ok(
      !value.arguments.some((argument) => argument.mode === 'field' && argument.value === 'action.kind'),
      fn.id
    );
  }

  const custom = fixture('custom', { fields: { title: { type: 'string' }, expiresAt: { type: 'time' } } });
  const before = policyFunctionDefault(
    functions.find((fn) => fn.id === 'time.before'),
    custom.document,
    custom.fields
  );

  assert.equal(before.arguments[0].value, 'expiresAt');
});

test('numeric, digest and standard conversion forms filter unsupported object and list inputs', () => {
  const { document, fields, functions } = fixture('ap2.mandate');

  for (const id of [
    'decimal.from',
    'bigint.from',
    'crypto.digest',
    'crypto.sha256',
    'crypto.sha512',
    'crypto.md5',
    'crypto.hex',
    'int',
    'uint',
    'double',
    'string',
    'bytes',
    'bool',
    'timestamp',
    'duration'
  ]) {
    const fn = functions.find((fn) => fn.id === id);
    const form = policyFunctionForm(fn);

    assert.ok(form.arguments[0].allowedTypes?.length, id);
    assert.ok(!form.arguments[0].allowedTypes.includes('object'), id);

    const value = policyFunctionDefault(fn, document, fields);

    assert.ok(
      !value.arguments.some(
        (argument) =>
          argument.mode === 'field' &&
          ['action', 'payment', 'checkout', 'delegation', 'request'].includes(argument.value)
      ),
      id
    );
  }

  const number = policyFunctionDefault(
    functions.find((fn) => fn.id === 'decimal.from'),
    document,
    fields
  );

  number.arguments[0] = literal('true', 'bool');

  assert.throws(() => validatePolicyFunctionValues(number, functions), /supported value/);

  const divide = policyFunctionDefault(
    functions.find((fn) => fn.id === 'decimal.div'),
    document,
    fields
  );

  divide.arguments = [literal('100'), literal('0.00')];

  assert.throws(() => validatePolicyFunctionValues(divide, functions), /divisor/);
});

test('all receiver overloads distinguish lists, timestamps and durations without a guessed receiver', () => {
  const { document, fields, functions } = fixture('custom', { fields: { title: { type: 'string' } } });

  for (const fn of functions.filter((fn) => fn.receiver === 'value')) {
    const value = policyFunctionDefault(fn, document, fields);

    if (fn.receiverType === 'string' || fn.receiverType === 'any') assert.equal(value.receiver.value, 'title', fn.id);
    else if (value.receiver.mode === 'field')
      assert.equal(fields.find((field) => field.path === value.receiver.value).type, fn.receiverType, fn.id);
    else assert.equal(value.receiver.mode, 'literal', fn.id);
    if (fn.id.endsWith('.timezone')) assert.equal(value.arguments[0].value, 'UTC', fn.id);
  }
});

test('nested computations retain argument constraints and reject incompatible receivers', () => {
  const { document, fields, functions } = fixture('custom', {
    fields: { roles: { type: 'list', items: { type: 'string' } }, bytes: { type: 'list', items: { type: 'int' } } }
  });

  const call = (functionId, args = [], receiver) => ({
    mode: 'function',
    value: '',
    functionId,
    arguments: args,
    ...(receiver ? { receiver } : {})
  });

  const digest = (value) => call('crypto.sha256', [value]);

  assert.throws(
    () => validatePolicyFunctionValues(digest(call('lists.isEmpty', [field('roles')])), functions, document),
    /supported value type/
  );
  assert.throws(
    () => validatePolicyFunctionValues(digest(call('value.reverse', [], field('roles'))), functions, document),
    /whole-number bytes/
  );
  assert.throws(
    () =>
      validatePolicyFunctionValues(digest(call('lists.concat', [field('bytes'), field('roles')])), functions, document),
    /whole-number bytes/
  );
  assert.throws(
    () =>
      validatePolicyFunctionValues(
        digest(
          call(
            'value.map',
            [
              { mode: 'expression', value: 'item' },
              { mode: 'expression', value: 'item.anything' }
            ],
            field('roles')
          )
        ),
        functions,
        document
      ),
    /whole-number bytes/
  );

  const invalidItem = {
    mode: 'literal',
    value: '',
    literalType: 'list',
    itemType: 'int',
    items: [call('string', [literal('1')])]
  };

  assert.throws(
    () => validatePolicyFunctionValues(digest(invalidItem), functions, document),
    /whole-number bytes|supported value type/
  );
  assert.throws(
    () =>
      validatePolicyFunctionValues(
        call('value.reverse', [], call('lists.isEmpty', [field('roles')])),
        functions,
        document
      ),
    /compatible result type/
  );
  assert.throws(
    () =>
      validatePolicyValueConstraints(
        call('lists.first', [field('roles')]),
        { expected: 'int' },
        fields,
        functions,
        document
      ),
    /compatible result type/
  );

  const valid = digest(call('value.reverse', [], field('bytes')));

  validatePolicyFunctionValues(valid, functions, document);

  assert.equal(policyValueExpression(valid, 'string', fields, functions).source, 'crypto.sha256(bytes.reverse())');

  validatePolicyFunctionValues(digest(call('lists.range', [literal('10')])), functions, document);
  validatePolicyFunctionValues(digest({ mode: 'expression', value: 'requestBytes' }), functions, document);
});
