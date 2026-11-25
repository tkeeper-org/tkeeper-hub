import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { parseEdict } from '../src/language/edict/parser.ts';
import { applyEdictChanges, edictIndentChanges, edictNewline, formatEdict } from '../src/util/edict-editor.ts';
import { normalizeEdictAddresses } from '../src/util/edict-document.ts';
import { edictPolicyIssues } from '../src/util/edict-diagnostics.ts';

import { EdictHistory } from '../src/util/edict-history.ts';
import { edictEnterEdit, edictPasteEdit, edictBackspaceEdit, edictFormatEdit } from '../src/util/edict-text-editing.ts';
import { edictTabEdit } from '../src/util/edict-text-editing.ts';
import { EDICT_HISTORY_LIMIT } from '../src/constant/edict-editor.ts';
import {
  edictFoldRanges,
  edictSourcePosition,
  edictVisiblePosition,
  foldedEdict,
  visibleEdictFolds
} from '../src/util/edict-folding.ts';

const lexemes = (source) => parseEdict(source).tokens.map((token) => [token.kind, token.text]);

test('type annotations have their own color token, including nested wire types', () => {
  const source = `authority "types" {
    intent = "xlm.transaction"
    contract limits: soroban {
        fn set_limit(i32: i32, values: Vec<Option<u64>>, period: symbol)
    }
    fn read(tx: Transaction): Integer {
        return tx.fee
    }
    policy "p" {
        allow if (read(transaction) > 0)
    }
}`;
  const { issues, tokens } = parseEdict(source);

  assert.deepEqual(issues, []);
  assert.deepEqual(
    tokens.filter((token) => token.kind === 'type').map((token) => token.text),
    ['i32', 'Vec', 'Option', 'u64', 'symbol', 'Transaction', 'Integer']
  );
  assert.deepEqual(
    tokens.filter((token) => token.text === 'i32').map((token) => token.kind),
    ['name', 'type']
  );
});

test('inline folds preserve braces, source positions and nested folds across multiple blocks', () => {
  const source =
    'authority "new" {\n    input request {\n        note: Text = "🐈 { }"\n    }\n    policy "p" {\n        allow when {\n            true // }\n        }\n    }\n}';
  const ranges = edictFoldRanges(parseEdict(source).tokens);

  assert.equal(ranges.length, 4);

  const input = ranges.find((fold) => fold.line === 2),
    policy = ranges.find((fold) => fold.line === 5),
    nested = ranges.find((fold) => fold.line === 6),
    outer = ranges.find((fold) => fold.line === 1);
  const folds = [input, policy, nested];

  assert.deepEqual(visibleEdictFolds(folds), [input, policy]);

  const projected = 'authority "new" {\n    input request {…}\n    policy "p" {…}\n}';

  assert.equal(foldedEdict(source, folds), projected);

  const marker = projected.indexOf('…');

  assert.equal(edictSourcePosition(marker, folds), input.from);
  assert.equal(edictSourcePosition(marker, folds, true), input.to);
  assert.equal(edictVisiblePosition(source.indexOf('🐈'), folds), marker);

  const following = source.indexOf('policy');

  assert.equal(edictVisiblePosition(following, folds), projected.indexOf('policy'));
  assert.equal(edictSourcePosition(projected.indexOf('policy'), folds), following);
  assert.equal(edictSourcePosition(projected.length, folds), source.length);
  assert.equal(foldedEdict(source, [...folds, outer]), 'authority "new" {…}');
  assert.equal(foldedEdict(source, [nested]).includes('allow when {…}'), true);
});
test('formatting changes indentation alone, preserves exact tokens, and is idempotent across generated policies', () => {
  for (let seed = 0; seed < 100; seed++) {
    const number = (2n ** BigInt(60 + seed)).toString() + '.0000000000000000001';
    const original = EDICT_TEMPLATES[seed % EDICT_TEMPLATES.length].source.replace(
      'version = "1"',
      `version = "1"\n    let precise = ${number}\n    let text = "🐈 { [ ( \\\"value\\\"" // keep ) } ]`
    );
    const source = original
      .split('\n')
      .map((line, index) => '\t'.repeat((seed + index) % 3) + ' '.repeat((seed * index) % 7) + line.trimStart())
      .join('\n');
    const formatted = formatEdict(source);

    assert.deepEqual(lexemes(formatted), lexemes(original));
    assert.equal(formatEdict(formatted), formatted);
    assert.ok(formatted.includes(number));
    assert.ok(formatted.includes('// keep ) } ]'));

    for (const change of edictIndentChanges(source)) assert.match(source.slice(change.from, change.to), /^[\t ]*$/);
  }
});

test('Enter opens an indented line between paired brackets and keeps closing delimiters aligned', () => {
  const source = 'authority "new" {}';
  const at = source.indexOf('{') + 1;
  const before = { from: at, to: at },
    history = new EdictHistory();
  const next = edictEnterEdit(source, before);

  history.record(source, next.source, before, next.selection);

  assert.equal(next.source, 'authority "new" {\n    \n}');
  assert.equal(next.selection.to, at + 5);
  assert.equal(history.undo(next.source).source, source);

  const blank = 'authority "new" {\n    }';

  assert.equal(edictNewline(blank, blank.indexOf('}')).change.insert, '\n    ');
});

test('Format separates the language declaration once and keeps comments, tokens and editor history intact', () => {
  for (const newline of ['\n', '\r\n'])
    for (const gap of ['', newline, newline + newline]) {
      const source =
        'language "edict-v1" // language version' +
        newline +
        gap +
        '    authority "example" {' +
        newline +
        'policy "p" {' +
        newline +
        'default deny' +
        newline +
        '}' +
        newline +
        '}';
      const formatted = formatEdict(source);

      assert.ok(formatted.startsWith('language "edict-v1" // language version' + newline + newline));
      assert.deepEqual(
        lexemes(formatted).filter(([kind]) => kind !== 'comment'),
        lexemes(source).filter(([kind]) => kind !== 'comment')
      );
      assert.equal(formatEdict(formatted), formatted);

      const history = new EdictHistory(),
        before = { from: source.length, to: source.length };
      const next = edictFormatEdit(source, before);

      history.record(source, next.source, before, next.selection);

      assert.equal(next.source, formatted);
      assert.equal(history.undo(next.source).source, source);
    }
});

test('pasting is one undoable edit and retains the cursor and exact numeric values', () => {
  const original = 'authority "new" {\n    policy "p" {\n    }\n}';
  const paste = 'allow when {\nrequest.amount < 99999999999999999999.0000000000001\n}\n';
  const at = original.indexOf('    }'),
    before = { from: at, to: at };
  const next = edictPasteEdit(original, before, paste),
    history = new EdictHistory();

  history.record(original, next.source, before, next.selection);

  assert.ok(
    next.source.includes(
      '        allow when {\n            request.amount < 99999999999999999999.0000000000001\n        }'
    )
  );
  assert.ok(next.selection.to > at);
  assert.equal(history.undo(next.source).source, original);
});

test('Backspace removes an indentation step and formatting aligns a closing bracket', () => {
  const source = 'authority "new" {\n        ';
  const next = edictBackspaceEdit(source, { from: source.length, to: source.length });

  assert.ok(next.source.endsWith('\n    '));
  assert.ok(formatEdict(next.source + '}').endsWith('\n}'));
  assert.equal(edictBackspaceEdit('abc', { from: 3, to: 3 }), null);
});

test('diagnostics give a short correction and retain technical details separately', () => {
  for (const source of [
    'authority "new" {\npolicy "p" {\ndefault deny\n',
    'authority new {\n}',
    'authority "new" {\nversion = \'one\'\n}'
  ]) {
    const issues = edictPolicyIssues(parseEdict(source).issues);

    assert.ok(issues.length);
    assert.ok(
      issues.every((issue) => !/mismatched input|expecting \{|token recognition error|<EOF>/.test(issue.message))
    );
  }

  const source = 'authority "new" {\npolicy "p" {\ndefault deny';
  const action = parseEdict(source).issues.find((issue) => issue.action)?.action;

  assert.ok(action);
  assert.deepEqual(parseEdict(applyEdictChanges(source, [action])).issues, []);

  const unknown = edictPolicyIssues([
    { stage: 'policy', message: 'UNKNOWN_NAME at 7:4: Unknown name: typo', code: 'UNKNOWN_NAME' }
  ])[0];

  assert.equal(unknown.line, 7);
  assert.equal(unknown.column, 4);
  assert.match(unknown.message, /"typo" is not declared/);
  assert.match(unknown.detail, /UNKNOWN_NAME at 7:4/);
});

test('checksum EVM contract addresses are normalized without altering unrelated literals or other protocols', () => {
  const template = readFileSync(
    new URL('../../src/test/resources/policies/extension-evm.edict', import.meta.url),
    'utf8'
  );
  const address = '0x52908400098527886E0F7030069857D2E4169EE7';
  const source = template
    .replace('0x1111111111111111111111111111111111111111', address)
    .replace('version = "1"', `version = "1"\n    let note = "${address}"`);
  const normalized = normalizeEdictAddresses(source);

  assert.ok(normalized.includes('address = "' + address.toLowerCase() + '"'));
  assert.ok(normalized.includes('let note = "' + address + '"'));
  assert.equal(normalizeEdictAddresses(normalized), normalized);
  assert.equal(
    normalizeEdictAddresses(source.replace('intent = "evm.transaction"', 'intent = "xlm.transaction"')),
    source.replace('intent = "evm.transaction"', 'intent = "xlm.transaction"')
  );
});

test('indent and dedent preserve the selected text and undo history is bounded without losing the current document', () => {
  const source = '  request.amount\n  request.currency';
  const selection = { from: 2, to: source.length };
  const indented = edictTabEdit(source, selection);

  assert.equal(
    indented.source.slice(indented.selection.from, indented.selection.from + 'request.amount'.length),
    'request.amount'
  );

  const restored = edictTabEdit(indented.source, indented.selection, true);

  assert.equal(restored.source, source);

  const history = new EdictHistory();
  let value = '';

  for (let index = 0; index < EDICT_HISTORY_LIMIT + 10; index++) {
    const next = value + String(index % 10);

    history.record(value, next, { from: value.length, to: value.length }, { from: next.length, to: next.length });
    value = next;
  }

  let undone = 0,
    result;

  while ((result = history.undo(value))) {
    value = result.source;
    undone++;
  }

  assert.equal(undone, EDICT_HISTORY_LIMIT);
  assert.equal(value, '0123456789');

  const redone = history.redo(value);

  assert.equal(redone.source, '01234567890');

  history.record(redone.source, redone.source + '🐈', redone.selection, {
    from: redone.source.length + 2,
    to: redone.source.length + 2
  });

  assert.equal(history.redo(redone.source + '🐈'), null);
  assert.equal(history.undo(redone.source + '🐈').source, redone.source);
});
