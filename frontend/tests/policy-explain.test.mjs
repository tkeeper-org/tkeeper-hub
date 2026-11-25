import assert from 'node:assert/strict';
import test from 'node:test';
import { POLICY_TEMPLATES } from '../src/constant/policy.ts';
import { explainPolicyDocument, explainPolicyExpression, parsePolicyDocument } from '../src/util/policy-document.ts';
import { registryPolicyMeaning } from '../src/util/policy-explain.ts';
import { policyBuilderFields, policyConditionExpression } from '../src/util/policy-rule-builder.ts';
import { getVerdictCatalog } from '../src/util/verdict-catalog.ts';

const document = (type, fields = {}) => ({
  type,
  config: type === 'custom' ? { fields } : {},
  policy: { fallback: 'DENY', allow: [], variables: {} }
});

const text = (source, doc) => explainPolicyExpression(source, doc).text;

const literal = (value) => ({ mode: 'literal', value });

const field = (value) => ({ mode: 'field', value });

const calculation = (functionId, ...args) => ({ mode: 'function', value: '', functionId, arguments: args });

test('self-authored conditions explain typed values and exact native units for every authority type', () => {
  const examples = [
    [
      'custom',
      { amount: { type: 'decimal' }, recipient: { type: 'string' } },
      'decimal.lte(decimal.add(amount, "0.25"), "9007199254740993123456789.99")',
      /sum of Amount.*0\.25.*9007199254740993123456789\.99/
    ],
    ['evm.transaction', {}, 'bigint.lte(value, "1000000000000000000")', /wei.*1000000000000000000/],
    ['bitcoin.transaction', {}, 'bigint.lte(fee, "1000")', /satoshis.*1000/],
    ['tron.transaction', {}, 'feeLimit <= 1000000', /Sun.*1000000/],
    ['solana.transaction', {}, 'bigint.lte(computeUnitPrice, "1500")', /micro-lamports per compute unit.*1500/],
    ['xrp.transaction', {}, 'bigint.lte(amount, "25000000")', /drops.*25000000/],
    [
      'x509.tbs-certificate',
      {},
      'time.between(validity.notAfter, time.parse("2026-01-01T00:00:00Z"), time.parse("2027-01-01T00:00:00Z"))',
      /Certificate validity end.*2026.*2027.*including both/
    ],
    ['ap2.mandate', {}, 'payment.amountAtLeast("1.00", "USD")', /payment is in USD.*at least 1\.00/],
    ['mcintent.mandate', {}, 'payment.amountEquals("49.99", "USD")', /payment is in USD.*exactly 49\.99/]
  ];

  for (const [type, fields, source, expectation] of examples)
    assert.match(text(source, document(type, fields)), expectation, type);

  const exact = explainPolicyExpression(examples[0][2], document('custom', examples[0][1]));

  assert.ok(exact.notes.some((note) => note.includes('DECIMAL128') && note.includes('round')));
});

test('actual builder output receives a reading for nested calculations and typed binary/time comparisons', () => {
  const doc = document('custom', {
    amount: { type: 'decimal' },
    expires: { type: 'time' },
    payload: { type: 'bytes' },
    recipient: { type: 'string' }
  });
  const catalog = getVerdictCatalog('custom');
  const fields = policyBuilderFields(doc, catalog.fields);
  const base = { kind: 'comparison', operator: 'lte', negate: false, right: literal('100.00') };
  const generated = policyConditionExpression(
    { ...base, left: calculation('decimal.add', field('amount'), literal('0.01')) },
    fields,
    catalog.functions
  );

  assert.match(text(generated, doc), /sum of Amount.*0\.01.*100\.00/);

  const binary = policyConditionExpression(
    { ...base, operator: 'eq', left: field('payload'), right: literal('AAH/') },
    fields,
    catalog.functions
  );

  assert.match(text(binary, doc), /Payload.*binary value 0001ff.*3 bytes/);

  const instant = policyConditionExpression(
    { ...base, operator: 'lt', left: field('expires'), right: literal('2026-10-13T15:00:00Z') },
    fields,
    catalog.functions
  );

  assert.match(text(instant, doc), /Expires.*before.*2026-10-13T15:00:00Z/);

  const check = policyConditionExpression(
    {
      kind: 'function',
      left: { ...calculation('value.startsWith', literal('treasury.')), receiver: field('recipient') },
      negate: true,
      right: literal(''),
      operator: 'eq'
    },
    fields,
    catalog.functions
  );

  assert.match(text(check, doc), /must be false.*Recipient.*starts with.*treasury/);
});

test('custom nested schemas, string ordering and empty-list rules are described without numerical or nonempty assumptions', () => {
  const doc = document('custom', {
    customer: { type: 'object', fields: { country: { type: 'string', required: false } } },
    roles: { type: 'list', items: { type: 'string' } },
    version: { type: 'string' }
  });

  assert.match(
    text('has(customer.country) && customer.country != null && customer.country == "DE"', doc),
    /All of these.*Customer country.*present.*empty.*DE/
  );
  assert.match(text('version < "20"', doc), /alphabetically before.*20/);
  assert.match(text('semver.lt(version, "20")', doc), /less than.*software version order/);

  const list = explainPolicyExpression('lists.hasOnly(roles, ["reader", "writer"])', doc);

  assert.match(list.text, /Every item.*reader.*writer/);
  assert.ok(list.notes.some((note) => note.includes('empty list')));
  assert.equal(text('missing.customer == "DE"', doc), null);
});

test('collection rules retain all/any/exactly-one distinctions and both AND/OR grouping', () => {
  const doc = document('custom', {
    items: { type: 'list', items: { type: 'object', fields: { sku: { type: 'string' }, quantity: { type: 'int' } } } }
  });
  const all = explainPolicyExpression('items.all(item, item.sku in ["paper", "pens"] && item.quantity > 0)', doc);

  assert.match(all.text, /Every entry.*All of these.*included in.*quantity.*greater than 0/i);
  assert.ok(all.notes.some((note) => note.includes('empty list')));
  assert.match(text('items.exists(item, item.quantity > 0)', doc), /At least one entry/);
  assert.match(text('items.exists_one(item, item.quantity > 0)', doc), /Exactly one entry/);
  assert.equal(text('items.all(item, item.missing == 1)', doc), null);
  assert.match(text('items.filter(item, item.quantity > 0).size() == 1', doc), /number of entries.*quantity.*is 1/i);

  const alternatives = text(
    '(items.exists(item, item.quantity > 5) || items.exists(item, item.sku == "a && b")) && size(items) > 0',
    doc
  );

  assert.match(alternatives, /All of these.*At least one of these.*a && b.*Number of items/);
});

test('effect summaries preserve integer units, existence, matching scope and zero-sum behavior', () => {
  const doc = document('solana.transaction');
  const amount = explainPolicyExpression('bigint.lte(effect.sum(effects, "native.transfer", "amount"), "500000")', doc);

  assert.match(amount.text, /Total.*SOL transfer.*lamports.*500000/);
  assert.ok(amount.notes.some((note) => note.includes('empty matching set sums to zero')));
  assert.match(
    text('effect.all(effects, "spl.transfer", {"mint":"MINT", "amount":100})', doc),
    /At least one SPL token transfer exists.*for each one.*Token mint is.*MINT.*Amount is 100/
  );
  assert.match(
    text('effect.any(effects, "spl.transfer", {"mint":"MINT"})', doc),
    /At least one SPL token transfer exists where Token mint is.*MINT/
  );

  for (const fn of ['effect.any', 'effect.all'])
    assert.equal(text(`${fn}(effects, "native.transfer", {})`, doc), 'At least one SOL transfer exists');

  assert.ok(
    explainPolicyExpression('effect.onlyTypes(effects, ["native.transfer"])', doc).notes.some((note) =>
      note.includes('empty list')
    )
  );
  assert.equal(
    text('effect.one(effects, "native.transfer")', document('ap2.mandate')),
    null,
    'Paired payment scope has no effects root.'
  );
});

test('effect type checks name native effects and keep the meaning of an empty allowed list', () => {
  const doc = document('evm.transaction');
  const reading = explainPolicyExpression('effect.onlyTypes(effects, ["erc20.transfer"])', doc);

  assert.equal(reading.text, 'Every effect is a token transfer');
  assert.ok(
    reading.notes.includes(
      'An empty list satisfies this check. Add a nonempty check if at least one entry is required.'
    )
  );
  assert.equal(
    text('effect.onlyTypes(effects, ["native.transfer", "erc20.transfer"])', doc),
    'Every effect is a native currency transfer or a token transfer'
  );
  assert.equal(text('effect.onlyTypes(effects, [])', doc), 'No effects are present');
  assert.equal(text('effect.onlyTypes(effects, ["unknown.effect"])', doc), 'Every effect is a “unknown.effect” effect');
});

test('effect criteria explain each equality without code-shaped maps or losing quoted punctuation', () => {
  const doc = document('evm.transaction');

  assert.equal(
    text('effect.all(effects, "erc20.transfer", {"token":"0xTOKEN", "to":"destination; {desk}"})', doc),
    'At least one token transfer exists; for each one, Token contract is “0xTOKEN” and Recipient is “destination; {desk}”'
  );
  assert.equal(
    text('effect.any(effects, "erc20.transfer", {"to":"0xDEST"})', doc),
    'At least one token transfer exists where Recipient is “0xDEST”'
  );
  assert.equal(text('effect.all(effects, "erc20.transfer", {})', doc), 'At least one token transfer exists');
});

test('effect matching keeps an alternate effects list in the explanation with or without criteria', () => {
  const doc = document('custom', {
    reviewedEffects: {
      type: 'list',
      items: { type: 'object', fields: { type: { type: 'string' }, recipient: { type: 'string' } } }
    }
  });

  assert.equal(
    text('effect.all(reviewedEffects, "transfer", {"recipient":"desk"})', doc),
    'At least one “transfer” effect exists in Reviewed Effects; for each one, Recipient is “desk”'
  );
  assert.equal(
    text('effect.any(reviewedEffects, "transfer", {"recipient":"desk"})', doc),
    'At least one “transfer” effect exists in Reviewed Effects where Recipient is “desk”'
  );

  for (const fn of ['effect.any', 'effect.all'])
    assert.equal(
      text(`${fn}(reviewedEffects, "transfer", {})`, doc),
      'At least one “transfer” effect exists in Reviewed Effects'
    );
});

test('payment identities and delegation bounds explain user-configured aliases and major-unit limits', () => {
  const doc = document('mcintent.mandate');

  doc.config = {
    merchants: { 'office-shop': { id: 'shop-42', website: 'https://Shop.example/Case' } },
    methods: { card: { id: 'card-9' } }
  };

  const identity = text('payment.payeeIs(merchants["office-shop"])', doc);

  assert.match(identity, /Payment recipient.*shop-42.*https:\/\/Shop.example\/Case/);

  const bounded = explainPolicyExpression('delegation.payeesLimitedTo([merchants["office-shop"]])', doc);

  assert.match(bounded.text, /explicitly restricted.*every candidate.*shop-42/);
  assert.ok(bounded.notes.some((note) => note.includes('nonempty')));

  const total = explainPolicyExpression('request.totalAtMost("150.00", "USD")', doc);

  assert.match(total.text, /All request amounts are known, use only USD.*150\.00/);
  assert.ok(total.notes.some((note) => note.includes('major currency units')));
  assert.ok(total.notes.some((note) => note.includes('not a daily or monthly budget')));
  assert.equal(text('payment.payeeIs(merchants.missing)', doc), null);
  assert.equal(text('payment.amountAtMost("10.00", "USD")', document('custom')), null);
});

test('unknown or ambiguous syntax always remains an exact technical expression', () => {
  const doc = document('custom', { amount: { type: 'decimal' }, urgent: { type: 'bool' } });

  for (const expression of [
    'amount + 5 < 100',
    'amount == 1 == true',
    'unknown(amount)',
    'amount < 5 // comment',
    'amount == customTransform(5)',
    'urgent ? true : false',
    'unknownField == 1',
    '(urgent]'
  ]) {
    assert.deepEqual(
      explainPolicyExpression(expression, doc),
      { source: expression, text: null, notes: [] },
      expression
    );
  }
});

test('a request field named value uses the real receiver for text, lists and dates', () => {
  assert.equal(
    text('value.contains("office")', document('custom', { value: { type: 'string' } })),
    'Value contains the text “office”'
  );
  assert.match(text('value.size() == 6', document('custom', { value: { type: 'string' } })), /characters in Value.*6/);
  assert.match(
    text(
      'value.all(item, item == "admin")',
      document('custom', { value: { type: 'list', items: { type: 'string' } } })
    ),
    /Every entry in Value.*admin/
  );
  assert.match(
    text('value.getHours() == 9', document('custom', { value: { type: 'time' } })),
    /hour of Value in UTC.*9/
  );
});

test('document reading keeps separate approvals, deny precedence, exclusions and registry summaries honest', () => {
  const doc = document('custom', { urgent: { type: 'bool' } });

  doc.metadata = { title: 'Release signing' };
  doc.version = '2';
  doc.policy.approvers = {
    owner: { ref: 'owner@sha256:' + 'a'.repeat(64) },
    security: { ref: 'security@sha256:' + 'b'.repeat(64) }
  };
  doc.policy.allow = [
    { id: 'owner-check', where: ['true'], unless: ['urgent'], approvals: { threshold: 1, approvers: ['owner'] } },
    { id: 'security-check', where: ['!urgent'], approvals: { threshold: 1, approvers: ['security'] } }
  ];
  doc.policy.deny = [{ id: 'urgent-block', where: ['urgent'] }];

  const read = explainPolicyDocument(doc);

  assert.deepEqual(
    read.allow.map((rule) => rule.approvals.approvers),
    [['owner'], ['security']]
  );
  assert.match(read.allow[0].unless[0].text, /Urgent is yes/);
  assert.match(read.allow[1].where[0].text, /Urgent is no/);

  const meaning = registryPolicyMeaning(doc);

  assert.equal(meaning.title, 'Release signing');
  assert.equal(meaning.version, '2');
  assert.match(meaning.summary, /2 alternative allowed cases.*1 blocking case takes priority/);

  doc.policy.allow = [{ id: 'disabled', where: ['false'] }];

  assert.equal(registryPolicyMeaning(doc).summary, 'This authority blocks every request.');

  doc.policy.fallback = 'ALLOW';

  assert.match(registryPolicyMeaning(doc).summary, /Unmatched requests are allowed/);
});

test('all shipped policy sources remain readable with expanded human explanations', () => {
  for (const template of POLICY_TEMPLATES) {
    const doc = parsePolicyDocument(template.source, 'YAML').document;
    const reading = explainPolicyDocument(doc);

    assert.equal(reading.untranslatedCount, 0, template.id);
  }
});
