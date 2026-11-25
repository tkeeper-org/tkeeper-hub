import assert from 'node:assert/strict';
import test from 'node:test';
import { effectFieldNameError, effectNumberValue } from '../src/util/effect-mapping.ts';

test('action field drafts reject empty and duplicate names without replacing a previous field', () => {
  assert.match(effectFieldNameError('', 'amount', ['amount', 'recipient']), /name/);
  assert.match(effectFieldNameError('recipient', 'amount', ['amount', 'recipient']), /Another/);
  assert.equal(effectFieldNameError('amount', 'amount', ['amount', 'recipient']), null);
  assert.equal(effectFieldNameError('quantity', 'amount', ['amount', 'recipient']), null);
});

test('fixed number drafts retain incomplete input and reject precision loss before changing the source', () => {
  for (const input of ['', '-', '.', '1e', '9007199254740992', '0.1000000000000000001', '1e-324', '1e100000'])
    assert.equal(effectNumberValue(input).value, null, input);

  for (const [input, expected] of [
    ['0', 0],
    ['-1', -1],
    ['1.', 1],
    ['+.5', 0.5],
    ['1.2500', 1.25],
    ['1e3', 1000],
    ['1e-3', 0.001],
    ['9007199254740991', 9007199254740991]
  ]) {
    assert.equal(effectNumberValue(input).error, null, input);
    assert.equal(effectNumberValue(input).value, expected, input);
  }
});
