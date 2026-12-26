import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, readdirSync } from 'node:fs';
import { parseEdict } from '../src/language/edict/parser.ts';
import { analyzeEdict, edictCompletionAllowed, edictCompletions, edictOptionalFieldIssue } from '../src/util/edict-language.ts';
import { edictPolicyIssue } from '../src/util/edict-diagnostics.ts';
import {
  createEdict,
  edictFieldSource,
  setEdictProperty,
  switchEdictIntent,
  replaceEdictNode
} from '../src/util/edict-document.ts';
import { readEdictCondition, writeEdictCondition } from '../src/util/edict-builder.ts';
import {
  edictNamedTypes,
  edictSymbols,
  edictType,
  edictWireType,
  flattenEdictFields
} from '../src/util/edict-types.ts';
import { parseEdictWire, readEdictWireType, writeEdictWire, writeEdictWireType } from '../src/util/edict-wire.ts';
import { EDICT_WIRE_TYPES } from '../src/constant/edict-wire.ts';
import { explainEdictExpression } from '../src/util/edict-explain.ts';
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { EDICT_KEYWORDS } from '../src/constant/edict.ts';
import { readEdictCalculation, writeEdictCalculation } from '../src/util/edict-value.ts';
import { edictExpressionNode, edictRecordSource, edictRecordValues, edictValueNode } from '../src/util/edict-record.ts';
import { edictScope } from '../src/util/edict-language.ts';
import { readEdictRule, writeEdictRule } from '../src/util/edict-builder.ts';
import { evaluatePublishedEdictExample } from './support/example/util/edict-example.ts';
import nativeTypes from '../src/constant/edict-native-types.json' with { type: 'json' };

function checked(source) {
  const result = parseEdict(source);

  assert.deepEqual(result.issues, [], source);
  assert.ok(result.document);

  return result.document;
}

test('completion stays outside string tokens, including incomplete and escaped strings', () => {
  for (const template of EDICT_TEMPLATES) {
    for (const token of parseEdict(template.source).tokens.filter((token) => token.kind === 'string')) {
      for (let caret = token.from + 1; caret < token.to; caret++) {
        assert.equal(edictCompletionAllowed(template.source, caret), false, template.id + ':' + caret);
        assert.deepEqual(edictCompletions(template.source, caret), []);
      }

      assert.equal(edictCompletionAllowed(template.source, token.to), true);
    }
  }

  const values = ['plain', 'authority', 'https://keeper.example', '"quoted"', '\\path', 'line\nbreak', '🐈'];

  for (const value of values) {
    const literal = JSON.stringify(value);
    const source = 'authority ' + literal;

    for (let length = 1; length < literal.length; length++) {
      const prefix = 'authority ' + literal.slice(0, length);

      assert.deepEqual(edictCompletions(prefix, prefix.length), [], prefix);
    }

    assert.equal(edictCompletionAllowed(source, source.length), true);
  }

  for (const prefix of ['// authority', '// "authority', 'authority "a" {} // allow', '// \\"']) {
    assert.deepEqual(edictCompletions(prefix, prefix.length), []);
    assert.ok(edictCompletions(prefix + '\na', prefix.length + 2).length);
  }

  for (const newline of ['\n', '\r\n']) {
    const source = 'authority "unfinished' + newline + 'a';

    assert.ok(edictCompletions(source, source.length).length);
  }
});

test('the generated parser accepts Keeper’s complete example corpus and every bundled template', () => {
  for (const name of readdirSync(new URL('./fixtures/edict/', import.meta.url)).filter((name) =>
    name.endsWith('.edict')
  ))
    checked(readFileSync(new URL('./fixtures/edict/' + name, import.meta.url), 'utf8'));

  for (const template of EDICT_TEMPLATES) {
    assert.deepEqual(analyzeEdict(template.source).issues, [], template.id);
    assert.equal(checked(template.source).intent, template.type);
    assert.equal(
      readFileSync(
        new URL(`../../src/main/resources/policies/templates/${template.id}.edict`, import.meta.url),
        'utf8'
      ),
      template.source
    );
  }
});

test('layout matches Keeper for nested when, multiline calls, lists and comments', () => {
  checked(`authority "layout" {
    intent = "custom"
    version = "1"
    input request { amounts: List<Number> }
    policy "layout" {
      allow when {
        request.amounts.count() > 0
        request.amounts.all(amount -> when {
          amount > 0
          amount <= 100
        })
        request.amounts.sum(
          amount -> amount
        ) < 1000 // total
      }
    }
  }`);

  for (const source of [
    'authority "broken" {',
    'authority "broken" {\npolicy "p" {\nallow if (true]\n}\n}',
    '/* unsupported */\nauthority "broken" {}'
  ])
    assert.ok(parseEdict(source).issues.length, source);
});

test('edits preserve untouched declarations, comments, Unicode and exact number lexemes across generated values', () => {
  const characters = ['plain', '"quoted"', '\\path', 'line\nbreak', '🐈', 'Привет', 'a\tb', '\u2028'];

  for (let seed = 0; seed < 128; seed++) {
    const number =
      (2n ** BigInt(seed + 54) + BigInt(seed)).toString() + '.' + String(seed).padStart(4, '0') + '0000000000000000001';
    const description = characters[seed % characters.length] + characters[(seed * 3 + 1) % characters.length];
    let source = createEdict().replace(
      '    input request {',
      `    // Keep this comment and its spacing.\n    let exact = ${number}\n    let note = ${JSON.stringify(description)}\n\n    input request {`
    );

    if (seed % 2) source = source.replaceAll('\n', '\r\n');

    const before = checked(source);
    const version = `revision ${seed} ${description}`;
    const updated = setEdictProperty(source, before, 'version', version);
    const after = checked(updated);

    assert.equal(after.version, version);
    assert.equal(after.id, before.id);
    assert.deepEqual(
      after.declarations.map((item) => item.node.text),
      before.declarations.map((item) => item.node.text)
    );
    assert.ok(updated.includes(number));
    assert.ok(updated.includes('// Keep this comment and its spacing.'));
    assert.equal(setEdictProperty(updated, after, 'version', before.version), source);
  }
});

test('field declarations roundtrip nested types, defaults and reserved field names without numeric coercion', () => {
  const types = [
    'Number',
    'Integer',
    'Text',
    'Boolean',
    'Text?',
    'List<Number>',
    'Map<Text, Integer>',
    'List<Map<Text, Number?>>'
  ];
  const values = [
    '900719925474099312345678901234567890.00000000000001',
    '115792089237316195423570985008687907853269984665640564039457584007913129639935',
    '"🐈 \\"quoted\\""',
    'false',
    'null',
    '[0.1, 0.2]',
    '{USD = 500}',
    '[{USD = null}]'
  ];

  for (let index = 0; index < types.length; index++)
    for (const name of ['field', 'approver', 'when']) {
      const source = createEdict().replace(
        'input request {\n    }',
        'input request {\n        ' + edictFieldSource(name, types[index], values[index]) + '\n    }'
      );
      const field = checked(source).declarations.find((item) => item.kind === 'inputDeclaration').fields[0];

      assert.equal(field.name, name);
      assert.equal(field.type, types[index]);
      assert.equal(field.defaultSource, values[index]);
    }
});

test('condition groups retain AND/OR meaning when edited through forms', () => {
  for (let seed = 0; seed < 80; seed++) {
    const draft = {
      kind: 'group',
      join: seed % 2 ? 'and' : 'or',
      items: [
        { kind: 'comparison', left: 'request.amount', operator: '<=', right: String(seed) + '.00000000000000001' },
        {
          kind: 'group',
          join: seed % 2 ? 'or' : 'and',
          items: [
            { kind: 'comparison', left: 'request.currency', operator: '==', right: '"USD"' },
            { kind: 'comparison', left: 'request.currency', operator: '==', right: '"EUR"' }
          ]
        }
      ]
    };
    const source = EDICT_TEMPLATES[0].source;
    const document = checked(source);
    const rule = document.rules.find((rule) => rule.effect === 'allow');
    const next = replaceEdictNode(source, rule.condition, 'if (' + writeEdictCondition(draft) + ')');
    const parsed = checked(next).rules.find((rule) => rule.effect === 'allow');

    assert.deepEqual(readEdictCondition(parsed.condition), draft);

    const explanation = explainEdictExpression(parsed.condition);

    assert.equal(explanation.join, draft.join === 'and' ? 'all' : 'any');
    assert.equal(explanation.children[1].join, draft.items[1].join === 'and' ? 'all' : 'any');
  }
});

test('completions use declared field types, native contract arguments and collection receivers', () => {
  const source = EDICT_TEMPLATES[0].source.replace('request.amount > 0', 'request.');
  const caret = source.indexOf('request.\n') + 'request.'.length;
  const completions = edictCompletions(source, caret);

  assert.ok(completions.some((item) => item.label === 'amount' && item.detail === 'Number'));
  assert.ok(completions.some((item) => item.label === 'urgent' && item.detail === 'Boolean'));
  assert.equal(
    completions.some((item) => item.label === 'keys'),
    false
  );

  const native = EDICT_TEMPLATES.find((item) => item.id === 'soroban-call');
  const document = checked(native.source);
  const input = edictSymbols(document, nativeTypes['xlm.transaction']).find((item) => item.name === 'limits');

  assert.equal(input.type.fields.set_limit.element.fields.amount.kind, 'Integer');
});

test('intent switches restore drafts while keeping current identity and version', () => {
  const original = EDICT_TEMPLATES[0].source;
  const cache = new Map();
  const xlm = switchEdictIntent(original, checked(original), 'xlm.transaction', cache);

  assert.equal(checked(xlm).intent, 'xlm.transaction');

  const changed = setEdictProperty(xlm, checked(xlm), 'version', 'release two');
  const restored = switchEdictIntent(changed, checked(changed), 'custom', cache);

  assert.equal(checked(restored).version, 'release two');
  assert.deepEqual(
    checked(restored).declarations.map((item) => item.node.text),
    checked(original).declarations.map((item) => item.node.text)
  );
});

test('matching approval rules grant conditional access and skip either spelling of the fallback', () => {
  for (const fallback of ['default allow require manager', 'default require manager']) {
    const source = EDICT_TEMPLATES[1].source.replace(/    policy "purchase-limit" \{[\s\S]*\n    \}/, `    policy "purchase-limit" {
        deny if (request.urgent)
        require manager if (request.amount > 30)
        ${fallback}
    }`);
    const result = analyzeEdict(source);

    assert.deepEqual(result.issues, []);
    assert.ok(result.warnings.some((issue) => issue.message.includes('only when no rule matches')));

    const evaluate = (amount, urgent = false) => evaluatePublishedEdictExample(result.document, { amount, urgent });

    assert.deepEqual(evaluate(31).groups.map((group) => group.rule), ['require-2']);
    assert.deepEqual(evaluate(30).groups.map((group) => group.rule), ['default-3']);
    assert.equal(evaluate(31, true).outcome, 'blocked');
  }

  const document = checked(EDICT_TEMPLATES[1].source);
  const input = { recipient: 'office-shop', currency: 'USD', amount: 31, urgent: false };

  assert.equal(evaluatePublishedEdictExample(document, input).outcome, 'approval');
  assert.equal(evaluatePublishedEdictExample(document, { ...input, currency: 'EUR' }).outcome, 'blocked');
  assert.equal(evaluatePublishedEdictExample(document, { ...input, amount: 101 }).outcome, 'blocked');
});

test('PDP requests and their action inputs are available in policy completion', () => {
  const source = `authority "quota-limit" {
    intent = "custom"
    version = "1"
    input request { amount: Integer }
    pdp quota {
        endpoint = "https://quota.example.com"
        request reserve(amount: Integer)
    }
    policy "limit" {
        allow if (quota.reserve(request.amount))
    }
}`;
  const document = checked(source);
  const caret = source.indexOf('quota.reserve') + 'quota.'.length;
  const actions = edictScope(document, {}, caret).find((symbol) => symbol.name === 'actions');

  assert.equal(actions.type.element.fields.request.fields.amount.kind, 'Integer');
  assert.ok(edictCompletions(source, caret).some((item) => item.apply === 'reserve(amount)'));
  assert.equal(edictScope(document, {}, source.indexOf('endpoint')).some((symbol) => symbol.name === 'actions'), false);
});

test('collection conditions retain their source, lambda scope, groups and empty-list meaning', () => {
  for (const operation of ['all', 'any'])
    for (let seed = 0; seed < 40; seed++) {
      const draft = {
        kind: 'collection',
        collection: 'request.items',
        operation,
        parameter: 'entry',
        condition: {
          kind: 'group',
          join: seed % 2 ? 'or' : 'and',
          items: [
            { kind: 'comparison', left: 'entry.amount', operator: '>', right: seed + '.00000000000000001' },
            { kind: 'comparison', left: 'entry.currency', operator: '==', right: '"USD"' }
          ]
        }
      };
      const expression = writeEdictCondition(draft);
      const source = `authority "collections" {\nintent = "custom"\nversion = "1"\nstruct Item { amount: Number\ncurrency: Text }\ninput request { items: List<Item> }\npolicy "items" {\nallow if (${expression})\n}\n}`;
      const document = checked(source);

      assert.deepEqual(readEdictCondition(document.rules[0].condition), draft);

      const explanation = explainEdictExpression(document.rules[0].condition);

      assert.equal(explanation.children[0].join, draft.condition.join === 'and' ? 'all' : 'any');
      assert.match(explanation.notes[0], operation === 'all' ? /empty list satisfies/ : /empty list does not satisfy/);

      const caret = source.indexOf('entry.amount') + 'entry.'.length;
      const parameter = edictScope(document, {}, caret).find((item) => item.name === 'entry');

      assert.equal(parameter.type.fields.amount.kind, 'Number');
    }
});

test('calculation edits retain operand grouping, exact digits, selectors and rounding modes', () => {
  const sources = [
    'a - (b - c)',
    'a / (b / c)',
    'divide(a, 3, 12, "HALF_EVEN")',
    'integer(a)',
    'request.items.sum(item -> item.amount)',
    'request.items.count(item -> item.allowed and item.amount > 0)',
    'approvedLimit(a, "USD")'
  ];

  for (const source of sources) {
    const draft = readEdictCalculation(source);
    const rewritten = writeEdictCalculation(draft);

    assert.ok(edictExpressionNode(rewritten), rewritten);

    const parsed = readEdictCalculation(rewritten);

    assert.equal(parsed.operation, draft.operation, source);
    assert.equal(parsed.collection, draft.collection, source);
    assert.equal(parsed.parameter, draft.parameter, source);

    if (draft.projection) assert.ok(parsed.projection.includes(draft.projection), source);
  }

  for (let seed = 0; seed < 80; seed++) {
    const exact = (2n ** BigInt(64 + seed)).toString() + '.0000000000000000001';
    const source = writeEdictCalculation({
      operation: '-',
      arguments: [exact, '(fee - rebate)'],
      collection: '',
      projection: '',
      parameter: 'item'
    });

    assert.ok(source.includes(exact));
    assert.ok(readEdictCalculation(source).arguments[1].includes('(fee - rebate)'));
  }

  assert.equal(explainEdictExpression(edictExpressionNode('a - (b - c)')).text, '(A) - ((B) - (C))');
});

test('explanations keep the complete expression when a partial translation would lose meaning', () => {
  for (const expression of [
    '(a or b) == true',
    'items.count(item -> item.ok and item.amount > 0)',
    'custom(items).count()',
    'items.filter(item -> item.a or item.b).count()'
  ]) {
    const explanation = explainEdictExpression(edictExpressionNode(expression));

    assert.equal(explanation.exact, false, expression);
    assert.equal(explanation.text, expression);
  }

  const template = EDICT_TEMPLATES[1].source;
  const original = checked(template).rules.find((rule) => rule.effect === 'require');
  const source = replaceEdictNode(template, original.node, 'require 2 of reviewers if (request.amount > 30.00)');
  const rule = checked(source).rules.find((rule) => rule.effect === 'require');

  assert.equal(writeEdictRule(readEdictRule(rule)), 'require 2 of reviewers if (request.amount > 30.00)');
});

test('record keys and escaped fields accept every language keyword without changing their names', () => {
  const values = Object.fromEntries([...EDICT_KEYWORDS].map((name) => [name, '10000000000000000000000.00001']));
  const record = edictRecordSource(values);

  assert.deepEqual(edictRecordValues(edictValueNode(record)), values);

  for (const name of EDICT_KEYWORDS) {
    const source = createEdict().replace(
      'input request {\n    }',
      'input request {\n' + edictFieldSource(name, 'Text') + '\n}'
    );

    assert.equal(checked(source).declarations[0].fields[0].name, name);
  }
});

test('bare carriage returns preserve source offsets and cleared details stay cleared across intent switches', () => {
  let source = EDICT_TEMPLATES[0].source.replaceAll('\n', '\r');

  assert.deepEqual(
    checked(source).rules.map((rule) => rule.effect),
    checked(EDICT_TEMPLATES[0].source).rules.map((rule) => rule.effect)
  );

  source = setEdictProperty(source, checked(source), 'title', '');

  const drafts = new Map();
  const xlm = switchEdictIntent(source, checked(source), 'xlm.transaction', drafts);
  const restored = switchEdictIntent(xlm, checked(xlm), 'custom', drafts);

  assert.equal(checked(restored).title, '');
  assert.equal(
    edictSymbols(checked(restored), { request: { kind: 'Record' } }).filter((symbol) => symbol.name === 'request')
      .length,
    1
  );
});

test('function completions expose parameters and constants without suggesting an implicit request', () => {
  const source = `authority "function-scope" {\nintent = "custom"\nversion = "1"\ninput request { amount: Number }\nlet maximum = 100\nfn withinLimit(amount: Number): Boolean {\nreturn amount <= maximum\n}\npolicy "limits" {\nallow if (withinLimit(request.amount))\n}\n}`;
  const caret = source.indexOf('return amount') + 'return amount'.length;
  const scope = edictScope(checked(source), {}, caret);

  assert.ok(scope.some((symbol) => symbol.name === 'amount' && symbol.type.kind === 'Number'));
  assert.ok(scope.some((symbol) => symbol.name === 'maximum'));
  assert.equal(
    scope.some((symbol) => symbol.name === 'request'),
    false
  );
});

test('expression editors complete the surrounding typed fields instead of document declarations', () => {
  const document = checked(EDICT_TEMPLATES[0].source);
  const context = { document, symbols: edictSymbols(document) };
  const fields = edictCompletions('request.', 8, {}, context);

  assert.ok(fields.some((item) => item.label === 'amount' && item.detail === 'Number'));
  assert.ok(fields.some((item) => item.label === 'urgent' && item.detail === 'Boolean'));

  const names = edictCompletions('', 0, {}, context).map((item) => item.label);

  assert.ok(names.includes('request'));
  assert.ok(names.includes('divide'));

  for (const declaration of ['authority', 'input', 'struct', 'policy', 'require', 'List', 'Integer'])
    assert.equal(names.includes(declaration), false, declaration);
});

test('native wire controls retain the module’s collection syntax, optionality and every fixed-byte width', () => {
  for (const [module, types] of Object.entries(EDICT_WIRE_TYPES))
    for (const element of types)
      for (const list of [false, true])
        for (const optional of ['evm', 'tron'].includes(module) ? [false] : [false, true]) {
          const value = { element, list, optional };
          const source = writeEdictWireType(value, module);

          assert.deepEqual(readEdictWireType(source), value);
          assert.notEqual(edictWireType(source).kind, 'Unknown', source);

          if (module === 'soroban') assert.equal(source.includes('[]'), false);
        }

  for (let width = 1; width <= 32; width++) assert.ok(EDICT_WIRE_TYPES.evm.includes('bytes' + width));

  const template = EDICT_TEMPLATES.find((item) => item.id === 'soroban-call');
  const document = checked(template.source);
  const limits = {
    kind: 'Record',
    fields: {
      set_limit: {
        kind: 'List',
        element: { kind: 'Record', fields: { amount: { kind: 'Integer', minimum: '0', maximum: '4294967295' } } }
      }
    }
  };

  assert.deepEqual(edictSymbols(document, { limits }).find((symbol) => symbol.name === 'limits').type, limits);
});

test('nested wire types preserve generic arguments and every array dimension', () => {
  for (const module of ['evm', 'tron', 'solana', 'soroban'])
    for (let seed = 0; seed < 40; seed++) {
      const primitive = EDICT_WIRE_TYPES[module][seed % EDICT_WIRE_TYPES[module].length];
      const source = ['evm', 'tron'].includes(module)
        ? `${primitive}[${seed + 1}][][2]`
        : `Vec<Option<Vec<${primitive}>>>`;
      const parsed = parseEdictWire(source);

      assert.ok(parsed, source);
      assert.equal(writeEdictWire(parsed), source);

      const type = edictWireType(source);

      assert.equal(type.kind, 'List');

      if (['evm', 'tron'].includes(module)) {
        assert.equal(type.minimum, '2');
        assert.equal(type.element.element.minimum, String(seed + 1));
      } else assert.equal(type.element.kind, 'Optional');
    }

  assert.equal(parseEdictWire('Vec<Option<u32>'), null);
  assert.equal(parseEdictWire('uint256[?]'), null);
});

test('native namespaces expose direct typed parameters, local tuples and optional multi-method EVM calls', () => {
  for (const module of ['evm', 'tron', 'solana', 'soroban']) {
    const source = readFileSync(
      new URL(`../../src/test/resources/policies/extension-${module}.edict`, import.meta.url),
      'utf8'
    );
    const document = checked(source);
    const alias = ['evm', 'tron'].includes(module) ? 'token' : module === 'solana' ? 'system' : 'limits';
    const namespace = edictSymbols(document).find((symbol) => symbol.name === alias).type;
    const call = namespace.fields.submit;

    assert.equal(call.kind, ['evm', 'tron'].includes(module) ? 'Record' : 'List');

    const fields = (['evm', 'tron'].includes(module) ? call : call.element).fields;

    assert.equal(fields.arguments, undefined);
    assert.equal(fields.batches.element.kind, 'Record');

    const member = fields.batches.element.fields[['evm', 'tron'].includes(module) ? 'transfers' : 'recipients'];

    assert.equal(member.kind, 'List');

    const recipient = member.element.kind === 'Optional' ? member.element.element : member.element;

    assert.equal(recipient.fields.amount.kind, 'Integer');
    assert.equal(recipient.fields.amount.maximum, (2n ** (module === 'solana' ? 64n : 256n) - 1n).toString());

    if (module !== 'soroban') assert.equal(member.maximum, '2');
    else assert.equal(member.element.kind, 'Optional');

    const methodType = edictType(alias + '.submit', document);

    assert.deepEqual(methodType.fields, fields);

    const names = edictNamedTypes(document);

    assert.ok(names.Transaction.fields);

    const caret = source.indexOf('default deny');

    assert.ok(edictCompletions(source, caret).some((item) => item.label === 'Transaction'));

    const typeCaret = source.indexOf(['evm', 'tron'].includes(module) ? 'Batch[]' : 'Vec<Batch>');

    assert.ok(edictCompletions(source, typeCaret).some((item) => item.label === 'Batch' && item.type === 'type'));

    if (['evm', 'tron'].includes(module)) {
      const multiple = checked(source.replace('fn submit', 'fn clear(): bool\n        fn submit'));
      const types = edictSymbols(multiple);

      assert.equal(types.find((symbol) => symbol.name === alias).type.fields.submit.kind, 'Optional');
      assert.ok(flattenEdictFields(types).some((symbol) => symbol.name === 'token.submit.batches'));

      const expression = 'token.submit.';
      const suggestions = edictCompletions(expression, expression.length, {}, { document: multiple, symbols: types });

      assert.ok(suggestions.some((item) => item.label === 'batches'));
    }
  }
});

test('native named types complete helper parameters and runtime namespaces stay outside helper scope', () => {
  const template = EDICT_TEMPLATES.find((item) => item.id === 'evm-transfer');
  const source = template.source.replace(
    '    policy ',
    '    fn gasOk(tx: Transaction): Boolean {\n        return tx.gasLimit > 0\n    }\n    policy '
  );
  const caret = source.indexOf('tx.gasLimit') + 'tx.'.length;
  const scope = edictScope(checked(source), {}, caret);

  assert.equal(
    scope.some((symbol) => symbol.name === 'transaction' || symbol.name === 'token'),
    false
  );

  const completions = edictCompletions(source, caret);

  assert.ok(completions.some((item) => item.label === 'gasLimit' && item.detail === 'Integer'));
  assert.equal(
    edictType('Certificate', checked(EDICT_TEMPLATES.find((item) => item.id === 'x509-server').source)).kind,
    'Record'
  );
});

test('call completion explains the native EVM field and stays out of declared interface namespaces', () => {
  const source = createEdict('evm.transaction');
  const caret = source.indexOf('default deny');
  const suggestion = edictCompletions(source, caret).find((item) => item.label === 'call');

  assert.match(suggestion.detail, /Decoded contract call/);
  assert.match(suggestion.info, /May be null/);

  const fields = flattenEdictFields(edictSymbols(checked(source)));

  assert.equal(fields.find((item) => item.name === 'call').label, 'Decoded contract call');
  assert.equal(fields.find((item) => item.name === 'call.contract').label, undefined);

  const declared = EDICT_TEMPLATES.find((item) => item.id === 'evm-transfer').source;
  const scope = edictCompletions(declared, declared.indexOf('allow'));

  assert.equal(
    scope.some((item) => item.label === 'call'),
    false
  );
  assert.ok(scope.some((item) => item.label === 'token'));

  const lambda = source.replace('default deny', 'allow if (effects.all(call -> call.type == "native.transfer"))');
  const position = lambda.indexOf('call.type');
  const locals = edictScope(checked(lambda), {}, position);
  const call = locals.filter((symbol) => symbol.name === 'call');

  assert.equal(call.length, 1);
  assert.equal(call[0].type.kind, 'Record');
  assert.equal(call[0].type.fields.type.kind, 'Text');
  assert.equal(call[0].label, 'Item from effects');
});

test('new EVM intents expose the native fields and preserve separate drafts when switched', () => {
  const expected = {
    'evm.7702': ['chainId', 'address', 'nonce'],
    'evm.2612': ['domain', 'owner', 'spender', 'value', 'nonce', 'deadline'],
    'evm.3009': ['domain', 'operation', 'authorizer', 'nonce', 'transfer']
  };

  for (const [intent, roots] of Object.entries(expected)) {
    const source = createEdict(intent);
    const document = checked(source);

    assert.deepEqual(
      edictSymbols(document)
        .map((item) => item.name)
        .sort(),
      [...roots, 'caller'].sort()
    );

    const suggestions = edictCompletions(source, source.indexOf('default deny'));

    for (const name of roots)
      assert.ok(
        suggestions.some((item) => item.label === name),
        intent + ':' + name
      );

    assert.equal(
      suggestions.some((item) => item.label === 'transaction' || item.label === 'call'),
      false
    );

    const cache = new Map();
    const altered = source.replace('default deny', 'deny if (true)');
    const next = switchEdictIntent(altered, checked(altered), 'custom', cache);

    assert.equal(switchEdictIntent(next, checked(next), intent, cache), altered);

    if (intent === 'evm.3009') {
      assert.ok(flattenEdictFields(edictSymbols(document)).some((item) => item.name === 'transfer.value'));
      assert.equal(edictSymbols(document).find((item) => item.name === 'transfer').type.kind, 'Optional');
    }
  }
});

test('PDP declaration keywords, types and request completions are contextual', () => {
  const source = `authority "quota-limit" {
    intent = "custom"
    version = "1"
    input request { amount: Integer }
    struct Account { name: Text }
    pdp quota {
        endpoint = "https://quota.example.com"
        struct Transfer { amount: Integer }
        request reserve(transfer: Transfer, account: Account)
    }
    policy "limit" {
        allow if (quota.reserve(transfer, account) and request.amount > 0)
    }
}`;
  const analysis = parseEdict(source);
  assert.deepEqual(analysis.issues, []);
  assert.deepEqual(analysis.tokens.filter((token) => token.text === 'request').map((token) => token.kind),
    ['name', 'keyword', 'name']);
  assert.equal(analysis.tokens.find((token) => token.text === 'endpoint').kind, 'keyword');
  assert.equal(analysis.tokens.findLast((token) => token.text === 'Transfer').kind, 'type');

  const type = source.indexOf('transfer: Transfer') + 'transfer: Tra'.length;
  assert.ok(edictCompletions(source, type).some(({ label, type }) => label === 'Transfer' && type === 'type'));
  const shared = source.indexOf('account: Account') + 'account: Acc'.length;
  assert.ok(edictCompletions(source, shared).some(({ label }) => label === 'Account'));

  const partial = source.replace('request reserve(transfer: Transfer, account: Account)', 'requ');
  assert.ok(edictCompletions(partial, partial.indexOf('requ\n') + 4).some(({ label }) => label === 'request'));

  const call = source.indexOf('quota.reserve(') + 'quota.res'.length;
  assert.ok(edictCompletions(source, call).some(({ label, detail }) => label === 'reserve' && detail.includes(': Boolean')));
});

test('a compiler field error suggests a null check only for known fields on the optional receiver', () => {
  const source = `authority "erc-3009-test" {
    intent = "evm.3009"
    version = "1"
    config { chainId = 1 }
    pdp otherService {
        endpoint = "https://test.example"
        request foo(boo: Text, doo: Integer)
    }
    policy "request-rules" {
        allow if (otherService.foo("Hi world", transfer.validAfter))
    }
}`;
  const types = nativeTypes['evm.3009'];
  const issue = edictPolicyIssue({ stage: 'policy', message: 'TYPE at 10:48: Unknown field: validAfter' });
  const result = edictOptionalFieldIssue(issue, checked(source), types);

  assert.equal(result.message, 'Check transfer != null before reading transfer.validAfter.');
  assert.equal(result.detail, undefined);
  assert.equal(result.line, issue.line);
  assert.equal(result.column, issue.column);

  const typo = { ...issue, message: 'Unknown field: validAftr' };
  assert.equal(edictOptionalFieldIssue(typo, checked(source.replace('validAfter', 'validAftr')), types), typo);
  assert.equal(edictOptionalFieldIssue({ ...issue, column: 1 }, checked(source), types).message, issue.message);

  const nested = `authority "optional-details" {
    intent = "custom"
    version = "1"
    struct Info { amount: Integer }
    input request { info: Info? }
    policy "request-rules" {
        allow if (request.info.amount > 0)
    }
}`;
  const comparison = edictPolicyIssue({ stage: 'policy', message: 'TYPE at 7:19: Unknown field: amount' });

  assert.equal(
    edictOptionalFieldIssue(comparison, checked(nested), {}).message,
    'Check request.info != null before reading request.info.amount.'
  );

  const mutable = nested.replace('    policy', `    fn hasAmount(info: Info?): Boolean {
        var current = info
        return current != null and current.amount > 0
    }
    policy`).replace('request.info.amount > 0', 'hasAmount(request.info)');
  const local = edictPolicyIssue({ stage: 'policy', message: 'TYPE at 8:36: Unknown field: amount' });

  assert.equal(
    edictOptionalFieldIssue(local, checked(mutable), {}).message,
    'Copy current to a let binding, then check it for null before reading amount.'
  );
});

test('JSON field names survive a form edit and the declared name stays in the rules', () => {
  const source = `authority "aws-tokens" {
    intent = "jwt.claims"
    version = "1"
    config {
        issuer = "https://id.example"
        maxTtlSeconds = 900
    }
    input claims {
        iss: Text
        project: Text as "https://aws.amazon.com/tags/principal_tags/Project"
        level: Integer as "access-level" = 1
    }
    policy "tokens" {
        allow if (claims.project == "billing" and caller.subject == claims.iss)
    }
}`;
  const document = checked(source);
  const [, project, level] = document.declarations.find((item) => item.kind === 'inputDeclaration').fields;

  assert.deepEqual([project.name, project.jsonName], ['project', 'https://aws.amazon.com/tags/principal_tags/Project']);
  assert.deepEqual([level.name, level.jsonName, level.defaultSource], ['level', 'access-level', '1']);

  for (const field of [project, level])
    assert.equal(edictFieldSource(field.name, field.type, field.defaultSource, field.jsonName), field.node.text);

  assert.deepEqual(analyzeEdict(source).issues, []);
  assert.ok(analyzeEdict(source.replace('input claims', 'input request')).issues.some(({ message }) => message.includes('named claims')));
});

test('a declaration named caller hides the authenticated caller', () => {
  const document = checked(createEdict('custom').replace('    policy', '    let caller = 5\n\n    policy'));

  assert.deepEqual(edictSymbols(document).filter((item) => item.name === 'caller').map((item) => item.type.kind), ['Integer']);
});
