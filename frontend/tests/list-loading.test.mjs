import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import { useListResource } from '../src/util/useResource.ts';
import './support/render.mjs';

const { ListLoading, ListRows } = await import('../src/component/common/ListRows.tsx');

const dom = new JSDOM('<main></main>', { pretendToBeVisual: true });
globalThis.window = dom.window;
globalThis.document = dom.window.document;
const root = document.querySelector('main');

test.afterEach(async () => act(() => render(null, root)));
test.after(() => dom.window.close());

function deferredHub() {
  const requests = [];
  const hub = {
    example: true,
    request(path, { signal }) {
      return new Promise((resolve, reject) => requests.push({ path, signal, resolve, reject }));
    }
  };

  return { hub, requests };
}

function Results({ hub, path }) {
  const result = useListResource(hub, path, (body) => body);

  return h('section', null,
    h('button', { onClick: result.reload }, 'Refresh'),
    result.error && h('p', { role: 'alert' }, result.error.message),
    result.loading && !result.data && h(ListLoading, { label: 'Loading results…' }),
    result.data && h(ListRows, { as: 'div', stale: result.stale, batch: result.data },
      result.data.map((id) => h('button', { key: id }, id))
    )
  );
}

test('filter requests hold the old list inert and ignore late responses and other sessions', async () => {
  const { hub, requests } = deferredHub();
  const draw = (path, activeHub = hub) => act(() => render(h(Results, { hub: activeHub, path }), root));
  const rows = () => root.querySelector('.list-rows');
  const result = (index, ...body) => act(async () => {
    requests[index].resolve({ body });

    await Promise.resolve();
  });

  await draw('/v1/operations?search=one');
  assert.match(root.querySelector('[role=status]').textContent, /Loading results/);

  await result(0, 'first row');
  assert.equal(rows().textContent, 'first row');

  await draw('/v1/operations?search=two');
  assert.equal(rows().textContent, 'first row');
  assert.ok(rows().hasAttribute('inert'));
  assert.equal(rows().getAttribute('aria-busy'), 'true');

  await draw('/v1/operations?search=three');
  assert.ok(requests[1].signal.aborted);
  await result(1, 'out of date');
  assert.equal(rows().textContent, 'first row');

  await result(2, 'new row');
  assert.equal(rows().textContent, 'new row');
  assert.ok(!rows().hasAttribute('inert'));

  await act(() => root.querySelector('button').click());
  assert.equal(rows().textContent, 'new row');
  assert.ok(!rows().hasAttribute('inert'));
  await act(async () => {
    requests[3].reject(new Error('Access denied'));

    await Promise.resolve();
  });
  assert.equal(rows(), null);
  assert.match(root.querySelector('[role=alert]').textContent, /Access denied/);

  await draw('/v1/operations?search=four');
  await result(4, 'another row');
  await draw('/v1/operations?search=four', deferredHub().hub);
  assert.equal(rows(), null);

  await draw('');
  assert.equal(root.querySelector('[role=status]'), null);
});

test('visible rows spring immediately and offscreen rows spring once when scrolled into view', async () => {
  const animations = [];
  const prototype = dom.window.HTMLElement.prototype;
  const motion = prototype.animate;
  const measure = prototype.getBoundingClientRect;
  const originalObserver = globalThis.IntersectionObserver;
  const observed = new Set();
  let notify;

  globalThis.IntersectionObserver = class {
    constructor(callback) { notify = callback; }
    observe(row) { observed.add(row); }
    unobserve(row) { observed.delete(row); }
    disconnect() { observed.clear(); }
  };

  prototype.getBoundingClientRect = function () {
    const ordinal = Number(this.textContent?.match(/^row (\d+)$/)?.[1]);

    return ordinal > 9 ? { top: 1000, bottom: 1040, height: 40 } : { top: 20, bottom: 60, height: 40 };
  };

  prototype.animate = function (frames, options) {
    animations.push([this.textContent, options.delay, options.duration, frames[0].translate]);

    return { finished: Promise.resolve(), cancel() {} };
  };

  function draw(ids, batch, stale = false) {
    return act(() => render(h(ListRows, { as: 'div', batch, stale }, ids.map((id) =>
      h('div', { key: id }, id)
    )), root));
  }

  function show(rows) {
    notify(rows.map((target) => ({ target, isIntersecting: true })));
  }

  try {
    const ids = Array.from({ length: 12 }, (_, index) => 'row ' + (index + 1));

    await draw(ids, {});
    const rows = [...observed];

    assert.deepEqual(rows.map((row) => row.textContent), ids.slice(9));
    assert.deepEqual(animations, ids.slice(0, 9).map((id, index) => [id, index * 15, 340, '0 11px']));

    animations.length = 0;
    notify(rows.map((target) => ({ target, isIntersecting: false })));
    show(rows.slice(0, 2));
    assert.deepEqual(animations, [['row 10', 0, 340, '0 6px'], ['row 11', 20, 340, '0 6px']]);
    animations.length = 0;
    await draw(ids, {});
    show(rows.slice(0, 2));
    assert.deepEqual(animations, []);

    await draw(['new row', ...ids], {});
    assert.deepEqual(animations, [['new row', 0, 340, '0 11px']]);

    await draw(ids, {}, true);
    assert.equal(observed.size, 0);
    show(rows.slice(2));
    assert.equal(animations.length, 1);
  } finally {
    if (originalObserver) globalThis.IntersectionObserver = originalObserver;
    else delete globalThis.IntersectionObserver;

    if (motion) prototype.animate = motion;
    else delete prototype.animate;
    prototype.getBoundingClientRect = measure;
  }
});
