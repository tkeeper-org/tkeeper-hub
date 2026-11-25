import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { approverNameProblem, edictApproverName } from '../src/util/approver-name.ts';
import { createEdict, appendEdictDeclaration } from '../src/util/edict-document.ts';
import { parseEdict } from '../src/language/edict/parser.ts';
import { EDICT_IDENTIFIER, EDICT_KEYWORDS } from '../src/constant/edict.ts';

const names = JSON.parse(
  readFileSync(new URL('../../src/test/resources/approvers/names.json', import.meta.url), 'utf8')
);

test('Hub name validation accepts and rejects the same boundary cases as the backend', () => {
  for (const value of names.valid) assert.equal(approverNameProblem(value), null, value);

  for (const value of names.invalid) assert.ok(approverNameProblem(value), value);
});

test('display names become readable camelCase aliases and avoid reserved or occupied names', () => {
  for (const [display, expected] of [
    ['Liza', 'liza'],
    ['LIve Protocol Test', 'liveProtocolTest'],
    ['Treasury-service 2', 'treasuryService2'],
    ['ALLOW', 'allowApprover']
  ])
    assert.equal(edictApproverName(display), expected);

  assert.equal(edictApproverName('Liza', ['liza', 'liza2']), 'liza3');
});

test('generated aliases remain unique, bounded and parseable for valid names and older registry labels', () => {
  const labels = [...names.valid, ...names.invalid, '123', '😀', 'fn', 'null'];
  const used = [];

  for (let seed = 0; seed < 150; seed++) {
    const display =
      seed < labels.length
        ? labels[seed]
        : ['LIve', 'Protocol', 'Test', 'Service', 'Key'][seed % 5] + ' ' + 'A'.repeat(seed % 70);
    const name = edictApproverName(display, used);

    assert.match(name, EDICT_IDENTIFIER);
    assert.ok(name.length <= 64);
    assert.equal(EDICT_KEYWORDS.has(name), false);
    assert.equal(used.includes(name), false);

    const source = createEdict();
    const result = parseEdict(
      appendEdictDeclaration(
        source,
        parseEdict(source).document,
        `approver ${name} { type = "reference", id = "person", ref = "person@sha256:${'a'.repeat(64)}" }`
      )
    );

    assert.deepEqual(result.issues, [], display);
    assert.equal(result.document.declarations.find((item) => item.kind === 'approverDeclaration').name, name);

    used.push(name);
  }
});
