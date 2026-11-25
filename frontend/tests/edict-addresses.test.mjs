import assert from 'node:assert/strict';
import test from 'node:test';
import { EDICT_TEMPLATES } from '../src/constant/edict-templates.ts';
import { analyzeEdict } from '../src/util/edict-language.ts';
import { edictPolicyIssues } from '../src/util/edict-diagnostics.ts';

const template = EDICT_TEMPLATES.find((item) => item.id === 'tron-contract').source;
const address = 'TD5gsCwxykWsLN9aPrq2TAfNjByuZKYp4E';

const source = (value) => template.replace(JSON.stringify(address), JSON.stringify(value));

test('Write reports malformed TRON contract addresses at the literal before server validation', () => {
  for (const value of [
    'random-contract',
    'T123',
    'T' + '0'.repeat(33),
    '41' + '11'.repeat(19),
    '42' + '11'.repeat(20),
    '0x' + '11'.repeat(20),
    '0x41' + 'gg'.repeat(20),
    ' ' + address,
    ''
  ]) {
    const input = source(value);
    const analysis = analyzeEdict(input);
    const issue = analysis.issues.find((issue) => issue.stage === 'policy');

    assert.ok(issue, value);
    assert.equal(issue.code, 'INVALID_POLICY');
    assert.equal(issue.severity, 'error');
    assert.equal(input.slice(issue.from, issue.to), JSON.stringify(value));
    assert.equal(issue.line, input.slice(0, input.indexOf('address =')).split('\n').length);
  }
});

test('Write accepts supported TRON address formats and clears a corrected address error', () => {
  for (const value of [address, '41' + 'Ab'.repeat(20), '0x41' + 'aB'.repeat(20), '0X41' + 'AB'.repeat(20)])
    assert.deepEqual(analyzeEdict(source(value)).issues, [], value);

  assert.ok(analyzeEdict(source('random-contract')).issues.length);
  assert.deepEqual(analyzeEdict(template).issues, []);
});

test('address checks do not reject constants or address-like text outside contract declarations', () => {
  const reference = template
    .replace('    contract', `    let tokenAddress = ${JSON.stringify(address)}\n    contract`)
    .replace('address = ' + JSON.stringify(address), 'address = tokenAddress');

  assert.deepEqual(analyzeEdict(reference).issues, []);
  assert.deepEqual(
    analyzeEdict(template.replace('    contract', '    let note = "random-contract"\n    contract')).issues,
    []
  );
  assert.ok(analyzeEdict(source(42)).issues.some((issue) => issue.message.includes('as text')));
});

test('EVM contract diagnostics use the same local path and preserve valid literals', () => {
  const evm = EDICT_TEMPLATES.find((item) => item.id === 'evm-transfer').source;
  const value = /address\s*=\s*"([^"]+)"/.exec(evm)?.[1];

  assert.ok(value);
  assert.deepEqual(analyzeEdict(evm).issues, []);
  assert.ok(
    analyzeEdict(evm.replace(value, 'random-contract')).issues.some((issue) => /40 hexadecimal/.test(issue.message))
  );
});

test('TRON compiler errors retain position and show the frontend address guidance', () => {
  const issue = edictPolicyIssues([
    {
      stage: 'policy',
      message: 'INVALID_POLICY at 9:9: TRON address requires Base58Check or 21-byte hexadecimal with prefix 41'
    }
  ])[0];

  assert.equal(issue.line, 9);
  assert.equal(issue.column, 9);
  assert.equal(issue.code, 'INVALID_POLICY');
  assert.match(issue.message, /Use a TRON Base58Check address/);
});
