import assert from 'node:assert/strict';
import test from 'node:test';
import {
  VERDICT_AUTHORITY_TYPES,
  VERDICT_FUNCTIONS,
  VERDICT_TYPED_FIELD_TYPES
} from '../src/constant/verdict-catalog.ts';
import { functionsForAuthority, rootsForAuthority, verdictFunctionExpression } from '../src/util/verdict-catalog.ts';
import { policyCompletions } from '../src/util/policy.ts';

test('every documented Verdict helper family has its complete public signatures', () => {
  const expected = {
    decimal: 'from compare eq ne gt gte lt lte between add sub mul div round abs',
    bigint: 'from compare eq ne gt gte lt lte between add sub mul mod abs',
    lists:
      'isEmpty nonEmpty size first last contains containsAny containsAll containsNone hasOnly concat without distinct',
    ip: 'isValid isV4 isV6 isPrivate isPublic isLoopback isLinkLocal',
    cidr: 'matches matchesAny contains',
    semver: 'isValid compare eq ne gt gte lt lte between',
    crypto: 'digest sha256 sha512 md5 hex isHex uuid isUuid uuidEq',
    time: 'now parse before after between durationSeconds ageSeconds ageMinutes ageHours ageDays',
    effect: 'types has none one count of onlyTypes any all values amount sum'
  };
  const available = new Map(functionsForAuthority('custom').map((fn) => [fn.name, fn]));

  for (const [family, names] of Object.entries(expected)) {
    for (const name of names.split(' ')) assert.ok(available.has(`${family}.${name}`), `${family}.${name}`);
  }

  assert.equal(new Set(VERDICT_FUNCTIONS.map((fn) => fn.id)).size, VERDICT_FUNCTIONS.length);
  assert.equal(available.get('effect.amount').returns, 'bigint');
  assert.equal(available.get('decimal.add').returns, 'decimal');
  assert.equal(available.get('lists.first').returns, 'any');
  assert.equal(available.get('time.now').arguments.length, 0);
});

test('payment checks belong only to the two payment authority types', () => {
  const names =
    'payment.payeeIs payment.methodIs checkout.merchantIs payment.amountAtMost payment.amountAtLeast payment.amountEquals request.totalAtMost delegation.merchantsLimitedTo delegation.payeesLimitedTo delegation.methodsLimitedTo delegation.maxAmountAtMost delegation.hasOnlyConstraints'.split(
      ' '
    );

  for (const type of ['ap2.mandate', 'mcintent.mandate']) {
    const funcs = functionsForAuthority(type);

    for (const name of names) assert.ok(funcs.some((fn) => fn.name === name));

    assert.equal(funcs.filter((fn) => fn.authorityTypes).length, 12);
    assert.equal(
      rootsForAuthority(type).some((field) => field.path === 'effects'),
      false,
      'Keeper evaluates paired payment requests without a raw effects root.'
    );
  }

  for (const type of ['custom', 'evm.transaction', 'x509.tbs-certificate', 'unknown.type']) {
    assert.equal(
      functionsForAuthority(type).some((fn) => names.includes(fn.name)),
      false
    );
  }
});

test('type catalog includes all native protocols and every custom schema type', () => {
  assert.deepEqual(VERDICT_TYPED_FIELD_TYPES.map((field) => field.value).sort(), [
    'bigint',
    'bool',
    'bytes',
    'decimal',
    'int',
    'list',
    'object',
    'string',
    'time'
  ]);
  assert.equal(VERDICT_AUTHORITY_TYPES.length, 10);

  const expectedRoots = {
    'evm.transaction':
      'type chainId nonce gasPrice gasLimit maxPriorityFeePerGas maxFeePerGas to value data selector transaction call effects',
    'bitcoin.transaction':
      'protocol network asset assetDecimals txId wtxId version lockTime lockTimeType segwit weight vsize inputCount outputCount rbf transaction sighash signing inputs outputs previousTransactions totalInput totalOutput fee effects',
    'tron.transaction':
      'hash timestamp expiration feeLimit refBlockBytes refBlockHash memoHex contracts transaction effects',
    'solana.transaction':
      'version feePayer recentBlockhash requiredSignatures computeUnitLimit computeUnitPrice instructions transaction effects',
    'xrp.transaction':
      'type account fee sequence lastLedgerSequence sourceTag flags signingPublicKey destination amount destinationTag payments transaction effects',
    'x509.tbs-certificate':
      'encodedDerHex encodedSha256 version serialNumber signature issuer validity subject subjectPublicKeyInfo issuerUniqueID subjectUniqueID extensions',
    'ap2.mandate': 'action payment checkout delegation request mandates context merchants methods',
    'mcintent.mandate': 'action payment checkout delegation request mandates context merchants methods'
  };

  for (const [type, expected] of Object.entries(expectedRoots)) {
    const fields = rootsForAuthority(type);

    assert.equal(new Set(fields.map((field) => field.path)).size, fields.length, type);
    assert.deepEqual(
      fields
        .filter((field) => !field.path.includes('.'))
        .map((field) => field.path)
        .sort(),
      expected.split(' ').sort()
    );
  }

  assert.equal(rootsForAuthority('evm.transaction').find((field) => field.path === 'gasPrice').type, 'bigint');
  assert.equal(rootsForAuthority('tron.transaction').find((field) => field.path === 'timestamp').type, 'int');
  assert.equal(
    rootsForAuthority('x509.tbs-certificate').find((field) => field.path === 'validity.notAfter').type,
    'time'
  );
  assert.equal(
    rootsForAuthority('x509.tbs-certificate').some((field) => field.path.endsWith('registeredIds')),
    true
  );
});

test('custom nested fields retain their types and optional parent guard', () => {
  const fields = rootsForAuthority('custom', {
    fields: {
      customer: { type: 'object', required: false, fields: { country: { type: 'string' }, joined: { type: 'time' } } },
      items: { type: 'list', items: { type: 'object', fields: { sku: { type: 'string' } } } }
    }
  });

  assert.deepEqual(
    fields.map((field) => [field.path, field.type]),
    [
      ['customer', 'object'],
      ['customer.country', 'string'],
      ['customer.joined', 'time'],
      ['items', 'list'],
      ['effects', 'list']
    ]
  );
  assert.equal(fields.find((field) => field.path === 'customer.country').optional, true);
  assert.equal(fields.find((field) => field.path === 'items').items, 'object');
});

test('function serialization preserves raw CEL arguments, fixed receivers and empty argument lists', () => {
  const all = functionsForAuthority('ap2.mandate');

  const get = (name) => all.find((fn) => fn.id === name);

  assert.equal(
    verdictFunctionExpression(get('payment.amountAtMost'), ["'75.00'", "'USD'"]),
    "payment.amountAtMost('75.00', 'USD')"
  );
  assert.equal(
    verdictFunctionExpression(get('value.contains'), ["'office'"], 'recipient'),
    "recipient.contains('office')"
  );
  assert.equal(verdictFunctionExpression(get('time.now'), []), 'time.now()');
  assert.throws(() => verdictFunctionExpression(get('payment.payeeIs'), []), /every function argument/);
  assert.throws(() => verdictFunctionExpression(get('payment.payeeIs'), ['  ']), /every function argument/);
});

test('source completion uses selected type even while an expression is incomplete', () => {
  const source = 'type: ap2.mandate\npolicy:\n  allow:\n    - id: purchase\n      where:\n        - "payment.amount';
  const completions = policyCompletions(source, 'YAML', source.length);

  assert.deepEqual(completions.map((row) => row.label).sort(), [
    'payment.amountAtLeast',
    'payment.amountAtMost',
    'payment.amountEquals'
  ]);

  const other = source.replace('ap2.mandate', 'evm.transaction');

  assert.equal(
    policyCompletions(other, 'YAML', other.length).some((row) => row.label.startsWith('payment.amount')),
    false
  );

  const json = '{"type":"mcintent.mandate","policy":{"allow":[{"where":["delegation.';

  assert.ok(policyCompletions(json, 'JSON', json.length).some((row) => row.label === 'delegation.maxAmountAtMost'));

  const nested =
    'type: x509.tbs-certificate\npolicy:\n  allow:\n    - id: validity\n      where:\n        - "validity.not';

  assert.ok(policyCompletions(nested, 'YAML', nested.length).some((row) => row.label === 'validity.notAfter'));
});
