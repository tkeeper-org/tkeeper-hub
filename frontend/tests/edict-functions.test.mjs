import assert from 'node:assert/strict';
import test from 'node:test';
import catalog from '../src/constant/edict-functions.json' with { type: 'json' };
import { EDICT_FUNCTION_HELP } from '../src/constant/edict-functions.ts';
import { EDICT_INTENTS } from '../src/constant/edict.ts';
import { edictFunctionModules, edictFunctions } from '../src/util/edict-functions.ts';
import { edictCompletions } from '../src/util/edict-language.ts';
import { edictSourceType, edictSymbols, edictType, edictWireType } from '../src/util/edict-types.ts';
import { createEdict } from '../src/util/edict-document.ts';
import { parseEdict } from '../src/language/edict/parser.ts';
import { formatEdict } from '../src/util/edict-editor.ts';
import { edictJsonSchema } from '../src/util/edict-schema.ts';
import { edictInstructions } from '../src/util/edict-instructions.ts';

test('function reference covers every installed definition with an example and description', () => {
  for (const fn of catalog) {
    const name = fn.receiver ? `${fn.receiver.kind}.${fn.name}` : fn.name;

    assert.ok(EDICT_FUNCTION_HELP[name]?.every(Boolean), name);

    for (const argument of fn.parameters) assert.notEqual(argument.kind, 'Unknown', name);

    assert.notEqual(fn.result.kind, 'Unknown', name);
  }

  assert.equal(
    catalog
      .filter((fn) => !fn.constant)
      .map((fn) => fn.name)
      .join(),
    'Time.now'
  );
});

test('module functions never cross intent boundaries, even when every module is installed', async () => {
  for (const intent of EDICT_INTENTS) {
    const functions = edictFunctions(intent.id);
    const allowed = new Set([
      'core',
      'commons',
      ...(intent.id.startsWith('evm.')
        ? ['evm']
        : intent.id === 'bitcoin.transaction'
          ? ['bitcoin']
          : intent.id === 'tron.transaction'
            ? ['tron']
            : intent.id.endsWith('.mandate')
              ? ['payment']
              : [])
    ]);

    for (const fn of functions) assert.ok(allowed.has(fn.module), intent.id + ': ' + fn.label);

    for (const fn of catalog)
      assert.equal(
        functions.some((item) => item.name === fn.name && item.receiver?.kind === fn.receiver?.kind),
        allowed.has(fn.module),
        intent.id + ': ' + fn.name
      );

    const instructions = (await edictInstructions(intent.id))
      .split('## Functions for this intent')[1]
      .split('## Complete examples')[0];

    for (const fn of catalog.filter((fn) => !fn.receiver))
      assert.equal(
        instructions.includes(fn.name + '('),
        allowed.has(fn.module),
        intent.id + ': instructions ' + fn.name
      );
  }
});

test('missing Keeper modules remove their functions from the list, namespaces and instructions', async () => {
  const common = edictFunctionModules([]);

  assert.deepEqual(common, ['core', 'commons']);

  for (const intent of ['evm.transaction', 'bitcoin.transaction', 'tron.transaction', 'ap2.mandate']) {
    assert.equal(
      edictFunctions(intent, common).some((fn) => !['core', 'commons'].includes(fn.module)),
      false
    );

    const source = createEdict(intent).replace('default deny', 'allow if (crypto.)\ndefault deny');
    const position = source.indexOf('crypto.') + 'crypto.'.length;

    assert.deepEqual(
      edictCompletions(source, position, {}, undefined, common).map((fn) => fn.label),
      ['sha256']
    );
  }

  assert.equal(edictFunctionModules(['digital-assets:evm']).includes('evm'), true);
  assert.equal(edictFunctionModules(['digital-assets:bitcoin']).includes('bitcoin'), true);
  assert.equal(edictFunctionModules(['digital-assets:tron']).includes('tron'), true);
  assert.equal(edictFunctionModules(['agentic-payments']).includes('payment'), true);

  const instructions = await edictInstructions('evm.transaction', common);

  assert.equal(instructions.includes('evm.validAddress('), false);
  assert.equal(instructions.includes('crypto.keccak256('), false);
});

test('qualified and receiver completions retain signatures and filter shared namespaces by intent', () => {
  const complete = (intent, expression) => {
    const source = createEdict(intent).replace('default deny', `allow if (${expression})\ndefault deny`);

    return edictCompletions(source, source.lastIndexOf(expression) + expression.length);
  };

  assert.deepEqual(
    complete('custom', 'crypto.').map((fn) => fn.label),
    ['sha256']
  );
  assert.deepEqual(
    complete('evm.2612', 'crypto.').map((fn) => fn.label),
    ['sha256', 'keccak256']
  );
  assert.deepEqual(complete('custom', 'evm.'), []);
  assert.deepEqual(complete('bitcoin.transaction', 'evm.'), []);
  assert.deepEqual(complete('custom', 'tron.'), []);
  assert.deepEqual(complete('evm.transaction', 'tron.'), []);
  assert.ok(
    complete('tron.transaction', 'tron.').some((fn) => fn.label === 'addressEquals' && fn.detail.includes('Text, Text'))
  );
  assert.ok(
    complete('evm.7702', 'evm.').some((fn) => fn.label === 'addressEquals' && fn.detail.includes('Text, Text'))
  );
  assert.ok(complete('custom', 'Time.').some((fn) => fn.label === 'now' && fn.apply === 'now()'));
  assert.ok(complete('custom', 'Time.now().').some((fn) => fn.label === 'hour' && fn.apply === 'hour("Asia/Dubai")'));
  assert.ok(complete('custom', 'b"deadbeef".').some((fn) => fn.label === 'toHex'));
  assert.ok(complete('custom', '"hello".').some((fn) => fn.label === 'startsWith'));
});

test('new value types retain inferred results, native byte lengths and formatting', () => {
  const source = createEdict().replace(
    'input request {\n    }',
    'input request {\n        payload: Bytes\n        expiry: Time\n        lifetime: Duration\n    }'
  );
  const document = parseEdict(source).document;
  const symbols = edictSymbols(document);
  const cases = {
    'b"deadbeef"': 'Bytes',
    'request.payload[0]': 'Integer',
    'request.payload.slice(0, 1)': 'Bytes',
    'Bytes.fromHex("00")': 'Bytes',
    'crypto.sha256(request.payload)': 'Bytes',
    'Time.now()': 'Time',
    'Time.now().startOfDay("UTC")': 'Time',
    'Time.now().hour("UTC")': 'Integer',
    'Duration.hours(1)': 'Duration',
    'request.expiry - Time.now()': 'Duration',
    'Time.now() + request.lifetime': 'Time',
    'request.lifetime + Duration.minutes(5)': 'Duration',
    'request.payload + b"00"': 'Bytes'
  };

  for (const [expression, kind] of Object.entries(cases))
    assert.equal(edictSourceType(expression, document, symbols).kind, kind, expression);

  for (const kind of ['Bytes', 'Time', 'Duration']) assert.equal(edictType(kind, document).kind, kind);

  for (let width = 1; width <= 32; width++)
    assert.deepEqual(edictWireType('bytes' + width), { kind: 'Bytes', minimum: String(width), maximum: String(width) });

  for (const source of ['bytes', 'Vec<bytes>', 'Option<bytes>']) assert.notEqual(edictWireType(source).kind, 'Text');

  assert.deepEqual(edictJsonSchema({ kind: 'Bytes' }), { type: 'string', contentEncoding: 'base64' });
  assert.deepEqual(edictJsonSchema({ kind: 'Time' }), { type: 'string', format: 'date-time' });
  assert.deepEqual(edictJsonSchema({ kind: 'Duration' }), { type: 'string', format: 'duration' });

  const body = source.replace('default deny', 'allow if (request.payload.startsWith(b"dEaDbEeF"))\ndefault deny');
  const formatted = formatEdict(body);

  assert.deepEqual(parseEdict(formatted).issues, []);
  assert.ok(formatted.includes('b"dEaDbEeF"'));
  assert.equal(formatEdict(formatted), formatted);
  assert.ok(parseEdict(formatted).tokens.some((token) => token.kind === 'string' && token.text === 'b"dEaDbEeF"'));
});
