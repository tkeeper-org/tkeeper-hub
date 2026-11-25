import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import './support/render.mjs';

const { MotionRegion } = await import('../src/component/common/MotionRegion.tsx');

const dom = new JSDOM('<main></main>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const root = document.querySelector('main');

test.after(() => dom.window.close());

test('step transitions resize in place and reverse from the displayed size', async () => {
  const prototype = dom.window.HTMLElement.prototype;
  const height = Object.getOwnPropertyDescriptor(prototype, 'offsetHeight');
  const width = Object.getOwnPropertyDescriptor(prototype, 'offsetWidth');
  const animations = [];
  let reducedMotion = false;
  let displayed;

  Object.defineProperty(prototype, 'offsetWidth', { configurable: true, get: () => 500 });
  Object.defineProperty(prototype, 'offsetHeight', { configurable: true, get() {
    if (this.matches('[data-resizing]') && displayed !== undefined) return displayed;

    return Number(this.querySelector('[data-height]')?.dataset.height ?? 0);
  } });
  window.matchMedia = () => ({ matches: reducedMotion });
  prototype.animate = function (frames) {
    const animation = { frames, cancelled: false, finished: new Promise(() => {}), cancel() { this.cancelled = true; } };

    animations.push(animation);

    return animation;
  };
  const draw = (step, height, page = false) => act(() => render(h(MotionRegion, { step, page }, h('div', { 'data-height': height })), root));

  try {
    await draw(1, 240);
    assert.equal(animations.length, 0);

    await draw(2, 120);
    assert.deepEqual(animations[0].frames, [{ height: '240px' }, { height: '120px' }]);
    assert.equal(animations[1].frames[0].translate, '9px 0');

    displayed = 175;
    await draw(1, 240);
    assert.equal(animations[0].cancelled, true);
    assert.deepEqual(animations[2].frames, [{ height: '175px' }, { height: '240px' }]);
    assert.equal(animations[3].frames[0].translate, '-9px 0');

    reducedMotion = true;
    await draw(2, 120);
    assert.equal(animations.length, 4);
    assert.equal(root.querySelector('.motion-region').hasAttribute('data-resizing'), false);

    reducedMotion = false;
    await draw(1, 240, true);
    assert.deepEqual(animations[4].frames, [{ opacity: .88 }, { opacity: 1 }]);
    assert.equal(animations.length, 5);
    assert.equal(root.querySelector('.motion-region').hasAttribute('data-resizing'), false);
  } finally {
    await act(() => render(null, root));
    Object.defineProperty(prototype, 'offsetHeight', height);
    Object.defineProperty(prototype, 'offsetWidth', width);
    delete prototype.animate;
  }
});
