import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import './support/render.mjs';
import { COPY_FEEDBACK_MS } from '../src/constant/ui.ts';
import { useCopy } from '../src/util/useCopy.ts';

test('copy feedback belongs to the latest value and expires after each successful copy', async (t) => {
  const dom = new JSDOM('<main></main>');
  const root = dom.window.document.querySelector('main');
  const writes = [];
  const globals = {
    document: dom.window.document,
    navigator: {
      clipboard: {
        writeText(value) {
          return new Promise((resolve, reject) => writes.push({ value, resolve, reject }));
        }
      }
    }
  };

  for (const [name, value] of Object.entries(globals)) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);

    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => {
      if (previous) Object.defineProperty(globalThis, name, previous);
      else delete globalThis[name];
    });
  }

  t.after(() => dom.window.close());
  t.mock.timers.enable({ apis: ['setTimeout'] });

  function Copy({ value }) {
    const { copy, copied, error } = useCopy(value, 'Copy failed');

    return h('button', { onClick: copy }, copied ? 'Copied' : (error?.message ?? 'Copy'));
  }

  const mount = (value) => act(() => render(h(Copy, { value }), root));
  const click = () => act(() => root.firstElementChild.click());
  const tick = (milliseconds) => act(() => t.mock.timers.tick(milliseconds));

  await mount('first');
  await click();
  await act(async () => writes[0].resolve());
  assert.equal(root.textContent, 'Copied');

  await tick(COPY_FEEDBACK_MS - 1);
  await click();
  await act(async () => writes[1].resolve());
  await tick(COPY_FEEDBACK_MS - 1);
  assert.equal(root.textContent, 'Copied');
  await tick(1);
  assert.equal(root.textContent, 'Copy');

  await click();
  await mount('second');
  await click();
  assert.deepEqual(writes.map(({ value }) => value), ['first', 'first', 'first', 'second']);

  await act(async () => writes[3].reject(new Error('permission denied')));
  assert.equal(root.textContent, 'Copy failed');
  await act(async () => writes[2].resolve());
  assert.equal(root.textContent, 'Copy failed');

  await click();
  await act(async () => writes[4].resolve());
  assert.equal(root.textContent, 'Copied');
  await act(() => render(null, root));
  await tick(COPY_FEEDBACK_MS);
});
