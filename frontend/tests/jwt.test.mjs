import test from 'node:test';
import assert from 'node:assert/strict';
import { jwtDecode, InvalidTokenError } from '../vendor/jwt-decode/index.js';

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url');

const token = (payload, header = { alg: 'RS256', typ: 'JWT' }) => `${encode(header)}.${encode(payload)}.signature`;

test('JWT JSON decoding preserves claims, Unicode and header selection', () => {
  const payload = { sub: 'alice', exp: 1793700000, name: 'Bro 🔐', permissions: ['sign'], nested: { value: null } };

  assert.deepEqual(jwtDecode(token(payload)), payload);
  assert.deepEqual(jwtDecode(token(payload), { header: true }), { alg: 'RS256', typ: 'JWT' });
});

test('JWT JSON decoding rejects missing, invalid base64url, non-UTF-8 and non-JSON segments', () => {
  for (const value of [
    null,
    42,
    {},
    '',
    'header',
    'header.',
    'header.a.signature',
    'header.%%%.signature',
    'header.' + Buffer.from([0xff]).toString('base64url') + '.signature',
    'header.' + Buffer.from('not JSON').toString('base64url') + '.signature'
  ]) {
    assert.throws(() => jwtDecode(value), InvalidTokenError);
  }
});

test('generated JSON claims roundtrip without losing nested values or Unicode', () => {
  let seed = 0x6a09e667;

  const next = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;

    return seed >>> 0;
  };

  const text = () => Array.from({ length: next() % 20 }, () => String.fromCodePoint(next() % 0x110000)).join('');

  function value(depth = 0) {
    switch (next() % (depth < 3 ? 6 : 4)) {
      case 0:
        return null;
      case 1:
        return next() % 2 === 0;
      case 2:
        return (next() - 0x80000000) / (1 + (next() % 1000));
      case 3:
        return text();
      case 4:
        return Array.from({ length: next() % 5 }, () => value(depth + 1));
      default:
        return Object.fromEntries(Array.from({ length: next() % 5 }, () => [text(), value(depth + 1)]));
    }
  }

  for (let index = 0; index < 2000; index++) {
    const payload = value();
    const input = token(payload);

    assert.deepEqual(jwtDecode(input), payload, `JSON case ${index}`);
    assert.deepEqual(jwtDecode(input, { header: true }), { alg: 'RS256', typ: 'JWT' });
  }
});
