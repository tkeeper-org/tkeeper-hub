import assert from 'node:assert/strict';
import test, { after, afterEach } from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render as mount } from 'preact';
import { act } from 'preact/test-utils';
import './support/render.mjs';

const { Select } = await import('../src/component/common/Select.tsx');

const dom = new JSDOM('<!doctype html><html><body><main id="test"></main></body></html>', { pretendToBeVisual: true });
const previous = new Map();

for (const name of ['window', 'document', 'HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent']) {
  previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, name, {
    configurable: true,
    writable: true,
    value: name === 'window' ? dom.window : name === 'document' ? dom.window.document : dom.window[name]
  });
}

Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

const root = document.getElementById('test');

afterEach(async () => {
  await act(() => mount(null, root));
});
after(() => {
  dom.window.close();

  for (const [name, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

for (const count of [3, 20]) {
  test(`upward menu with ${count} options anchors its actual bottom six pixels above the field`, async () => {
    await act(() =>
      mount(
        h(
          Select,
          { 'aria-label': 'Key protection' },
          Array.from({ length: count }, (_, i) => h('option', { value: String(i) }, `Option ${i}`))
        ),
        root
      )
    );

    const trigger = root.querySelector('button');

    trigger.getBoundingClientRect = () => ({ top: 650, bottom: 690, left: 30, width: 400 });

    await act(() => trigger.click());

    const popup = document.querySelector('.smart-select-popup');

    assert.equal(popup.style.top, '644px');
    assert.equal(popup.style.transform, 'translateY(-100%)');
    assert.equal(popup.style.maxHeight, '360px');
  });
}

test('downward menu keeps a six pixel gap below the field', async () => {
  await act(() => mount(h(Select, { 'aria-label': 'Algorithm' }, h('option', { value: '1' }, 'SECP256K1')), root));

  const trigger = root.querySelector('button');

  trigger.getBoundingClientRect = () => ({ top: 100, bottom: 140, left: 30, width: 400 });

  await act(() => trigger.click());

  const popup = document.querySelector('.smart-select-popup');

  assert.equal(popup.style.top, '146px');
  assert.equal(popup.style.transform, '');
});
