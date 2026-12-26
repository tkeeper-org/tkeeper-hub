import assert from 'node:assert/strict';
import test from 'node:test';
import { h, render as mount } from 'preact';
import { act } from 'preact/test-utils';
import { JSDOM } from 'jsdom';
import './support/render.mjs';

const dom = new JSDOM('<main></main>', { url: 'http://localhost' });

Object.assign(globalThis, { window: dom.window, document: dom.window.document });

const { IssuedToken, hasIssuedToken } = await import('../src/component/operation/IssuedToken.tsx');
const { ApiError } = await import('../src/exception/ApiError.ts');

const operation = {
  type: 'sign',
  kind: 'intent:jwt.claims',
  state: 'SUCCEEDED',
  requirements: [{ threshold: 1, keys: [] }],
  request: { command: { type: 'jwt.claims' } },
  response: { type: 'jwt.claims', generation: 1, imposters: [] }
};

test('only the requester of an approved token operation is offered the token', () => {
  assert.equal(hasIssuedToken(operation), true);

  for (const change of [
    { response: null }, { requirements: [] }, { state: 'EXECUTING' }, { state: 'FAILED' },
    { kind: 'intent:custom', request: { command: { type: 'custom' } } }
  ])
    assert.equal(hasIssuedToken({ ...operation, ...change }), false, JSON.stringify(change));
});

async function open(request) {
  const root = document.createElement('div');

  await act(() => mount(h(IssuedToken, { hub: { request }, id: 'operation-1' }), root));

  return { root, take: () => act(async () => root.querySelector('button').click()) };
}

test('the token is requested on demand and shown once', async () => {
  const calls = [];
  const { root, take } = await open(async (path, options) => {
    calls.push([path, options.method]);

    return { body: { token: 'header.claims.signature' } };
  });

  assert.deepEqual(calls, []);

  await take();

  assert.deepEqual(calls, [['/v1/operations/operation-1/result', 'POST']]);
  assert.equal(root.querySelector('textarea').value, 'header.claims.signature');
  assert.equal(root.querySelector('button').textContent, 'Copy token');
});

test('a token that is gone is explained and other failures can be retried', async () => {
  const gone = await open(async () => {
    throw new ApiError('Gone', 410, 'RESULT_NOT_RETAINED');
  });

  await gone.take();

  assert.match(gone.root.textContent, /already taken or has expired/);
  assert.equal(gone.root.querySelector('button'), null);

  const failed = await open(async () => {
    throw new ApiError('Unavailable', 503, 'KEEPER_UNAVAILABLE');
  });

  await failed.take();

  assert.equal(failed.root.querySelector('button').textContent, 'Take token');
});
