import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText } from './support/render.mjs';
import { parseJson } from '../src/util/json.ts';
import { commandFields, formatTime } from '../src/util/request-fields.ts';

const { RequestSummary } = await import('../src/component/operation/RequestSummary.tsx');

const claims = {
  aud: 'k8s-prod', exp: 1798115227, iat: 1798114337, iss: 'https://hub.example/v1/openid/restarters',
  jti: '6ddddffc64a5256e', role: 'restarter', sub: 'alice'
};

function summary(type, artifact) {
  return visibleText(render(RequestSummary, { value: { command: { type, authorityId: 'authority', artifact } }, showAuthority: false }));
}

function token(changes = {}) {
  return summary('jwt.claims', { claims: { ...claims, ...changes }, typ: 'JWT' });
}

test('token claims have names and dates, with the subject and audience first', () => {
  const time = (seconds) => formatTime(new Date(seconds * 1000));

  assert.equal(token(), [
    'Subject alice', 'Audience k8s-prod', 'Role restarter', `Issued at ${time(claims.iat)}`, `Expires ${time(claims.exp)}`,
    `Issuer ${claims.iss}`, `Token ID ${claims.jti}`, 'Token type JWT'
  ].join(' '));
  assert.match(formatTime(new Date(claims.exp * 1000)), /2026/);
});

test('times that are not valid Unix seconds stay as they were sent', () => {
  for (const exp of ['tomorrow', 1.5, 1e20]) assert.ok(token({ exp }).includes(`Expires ${exp} `), String(exp));

  assert.match(token({ exp: parseJson('18446744073709551615') }), /Expires 18446744073709551615 /);
  assert.match(token({ exp: { at: 1 } }), /Expires At 1 /);
});

test('a custom claim cannot pass for a standard one', () => {
  const text = token({ issuer: 'https://evil.example', claims: { sub: 'admin' } });

  assert.match(text, /Issuer \(claims\.issuer\) https:\/\/evil\.example/);
  assert.match(text, /Issuer \(claims\.iss\) https:\/\/hub\.example/);
  assert.match(text, /^Subject alice /);
  assert.match(text, / Claims Sub admin /);
});

test('nested objects are groups and lists show every value', () => {
  const html = render(RequestSummary, { value: { command: { type: 'custom', artifact: {
    order: { id: 'A-1', customer: { name: 'Alice', vip: true } },
    items: [{ sku: 'X1', count: 2 }, { sku: 'X2', count: 1 }],
    regions: ['eu, west', 'us'],
    type: 'purchase', note: null, comment: '', tags: [], extra: {}
  } } } });

  assert.equal(visibleText(html), 'Order Id A-1 Customer Name Alice Vip Yes Items Sku X1 Count 2 Sku X2 Count 1 ' +
    'Regions eu, west us Type purchase Note None Comment Empty Tags None Extra None');
  assert.equal(html.match(/class="request-group"/g).length, 3);
  assert.doesNotMatch(html, / · /);
});

test('SSH principals are readable instead of a count', () => {
  const text = summary('ssh.certificate', { subject: 'agent', principals: ['root', 'deploy'], serial: 7 });

  assert.equal(text, 'Subject agent Principals root deploy Serial 7');
});

test('nothing is dropped from large or deep requests', () => {
  const wide = Object.fromEntries(Array.from({ length: 60 }, (_, index) => [`field${index}`, `value-${index}`]));
  let deep = { secret: 'deepest-value' };

  for (let index = 0; index < 20; index++) deep = { level: deep };

  assert.equal(commandFields({ type: 'custom', artifact: wide }).length, 60);
  assert.match(summary('custom', wide), /value-59/);
  assert.match(summary('custom', deep), /deepest-value/);
});

test('long lists open in full from the review', () => {
  const text = summary('custom', { hosts: Array.from({ length: 12 }, (_, index) => `host-${index}`) });

  assert.equal(text, 'Hosts View 12 items');
});

test('only the type and authority of the command itself are left out', () => {
  const fields = commandFields({ type: 'custom', authorityId: 'authority', payload: { type: 'inner', amount: 5 } });

  assert.deepEqual(fields.map(({ label, value }) => [label, value]), [['Type', 'inner'], ['Amount', 5]]);
});
