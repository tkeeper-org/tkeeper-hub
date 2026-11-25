import assert from 'node:assert/strict';
import test from 'node:test';
import { enterPanels, fadeIn, playMotion, reveal } from '../src/util/motion.ts';

test('motion is optional and uses the native animation on the given element', () => {
  const original = globalThis.window;
  const calls = [];
  let reduced = true;

  globalThis.window = { matchMedia: (query) => {
    assert.equal(query, '(prefers-reduced-motion: reduce)');

    return { matches: reduced };
  } };

  try {
    const element = { animate: (...args) => calls.push(args) };

    assert.equal(reveal(element), undefined);
    assert.equal(fadeIn(element), undefined);
    assert.equal(calls.length, 0);

    reduced = false;

    assert.equal(playMotion(null, [], { duration: 50 }), undefined);
    reveal(element, -1);
    fadeIn(element, .86);

    assert.deepEqual(calls, [
      [[{ opacity: .72, translate: '0 -4px' }, { opacity: 1, translate: 'none' }],
        { duration: 210, easing: 'cubic-bezier(.23, .72, .25, 1)' }],
      [[{ opacity: .86 }, { opacity: 1 }], { duration: 170, easing: 'cubic-bezier(.23, .72, .25, 1)' }]
    ]);
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});

test('panel entrances animate the actual blocks and bound the stagger', () => {
  const original = globalThis.window;
  const delays = [];
  let cancelled = 0;

  globalThis.window = {};

  try {
    const panels = Array.from({ length: 6 }, () => ({ animate(frames, options) {
      assert.equal(frames[0].scale, .985);
      assert.equal(options.fill, 'backwards');
      delays.push(options.delay);

      return { cancel() { cancelled++; } };
    } }));
    const cancel = enterPanels({ querySelectorAll: () => panels }, ':scope > *');

    assert.deepEqual(delays, [0, 28, 56, 84, 84, 84]);
    cancel();
    assert.equal(cancelled, panels.length);
  } finally {
    if (original === undefined) delete globalThis.window;
    else globalThis.window = original;
  }
});
