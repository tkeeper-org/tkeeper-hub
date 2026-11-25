import assert from 'node:assert/strict';
import test from 'node:test';
import { h, render as mount } from 'preact';
import { act } from 'preact/test-utils';
import { FULL_ACCESS, render } from './support/render.mjs';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { JSDOM } from 'jsdom';

const { OperationsPage, OperationSearch, OperationPagination } = await import(
  '../src/component/operation/OperationsPage.tsx'
);
const { RuntimeAccessContext } = await import('../src/util/useAccess.ts');

test('operation types and their categories update when Keeper modules change', async () => {
  const dom = new JSDOM('<main></main>', { pretendToBeVisual: true });
  const { window } = dom;
  const previous = { window: globalThis.window, document: globalThis.document, getComputedStyle: globalThis.getComputedStyle };
  Object.assign(globalThis, { window, document: window.document, getComputedStyle: window.getComputedStyle.bind(window) });
  window.HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  window.HTMLDialogElement.prototype.close = function () { this.open = false; };

  const root = window.document.querySelector('main');
  const example = new ExampleHub();
  const [operation] = (await example.request('/v1/operations')).body.items;
  const requests = [];
  const hub = {
    example: false,
    async request(path, options) {
      const url = new URL(path, 'https://hub.invalid');

      requests.push(url);

      const response = await example.request(path, options);

      if (url.searchParams.get('kind') === 'intent:bitcoin.transaction') {
        const items = [{ ...operation, kind: 'intent:bitcoin.transaction' }];

        return { ...response, body: { ...response.body, items, nextCursor: 'bitcoin-next' } };
      }

      return response;
    }
  };
  const props = { hub, selected: null, reload() {}, onSelect() {} };
  const changeTypes = (authorityTypes) => act(() => mount(h(RuntimeAccessContext.Provider, {
    value: { ...FULL_ACCESS, authorityTypes, builtinAuthorities: [], features: [] }
  }, h(OperationsPage, props)), root));
  const categories = () => [...root.querySelectorAll('[aria-label="Operation categories"] button')]
    .map((button) => button.textContent);
  const operationQuery = () => requests.filter((url) => url.pathname === '/v1/operations').at(-1)?.searchParams;

  try {
    await changeTypes(['bitcoin.transaction', 'x509.tbs-certificate']);
    await act(() => root.querySelector('[aria-label="Operation type"]').click());

    assert.deepEqual(categories(), ['All', 'Blockchain', 'Certificates', 'Keys', 'Approvers', 'Keeper']);

    const bitcoin = [...root.querySelectorAll('.operation-type-option')].find((option) => option.textContent === 'Bitcoin');

    await act(() => bitcoin.click());
    assert.equal(operationQuery()?.get('kind'), 'intent:bitcoin.transaction');

    const nextPage = () => [...root.querySelectorAll('button')]
      .find((button) => button.textContent.trim() === 'Next' && !button.disabled);

    for (let attempt = 0; attempt < 30 && !nextPage(); attempt++) {
      await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    }

    assert.ok(nextPage(), root.textContent);
    await act(() => nextPage().click());
    assert.equal(operationQuery()?.get('cursor'), 'bitcoin-next');

    await changeTypes(['x509.tbs-certificate']);

    assert.equal(operationQuery()?.has('kind'), false);
    assert.equal(operationQuery()?.has('cursor'), false);
    await act(() => root.querySelector('[aria-label="Operation type"]').click());

    assert.deepEqual(categories(), ['All', 'Certificates', 'Keys', 'Approvers', 'Keeper']);
  } finally {
    await act(() => mount(null, root));
    Object.assign(globalThis, previous);
    window.close();
  }
});

function element(node, type, name) {
  if (!node || typeof node !== 'object') return null;
  if (node.type === type && (!name || node.props['aria-label'] === name || node.props.children === name)) return node;

  for (const child of [node.props?.children].flat(Infinity)) {
    const found = element(child, type, name);

    if (found) return found;
  }

  return null;
}

test('operation search and both filters share the table toolbar instead of the page header', () => {
  const page = render(OperationsPage, {
    hub: new ExampleHub(),
    reload() {},
    selected: null,
    onSelect() {},
    onConnect() {}
  });
  const dom = new JSDOM(page),
    doc = dom.window.document;
  const header = doc.querySelector('header'),
    table = doc.querySelector('.table-surface');
  const toolbar = table.querySelector('.table-toolbar');

  assert.equal(header.querySelector('h1').textContent, 'Overview');
  assert.equal(table.getAttribute('aria-label'), 'Operations');
  assert.equal(table.tabIndex, -1);
  assert.ok(!Array.from(doc.querySelectorAll('h2')).some((heading) => heading.textContent === 'Operations'));
  assert.equal(header.querySelector('[role="search"]'), null);
  assert.ok(header.querySelector('[aria-label="Refresh operations"]'));
  assert.equal(table.firstElementChild, toolbar);
  assert.ok(toolbar.querySelector('[role="search"] input[type="search"]'));
  assert.ok(toolbar.querySelector('[aria-label="Operation view"]'));
  assert.ok(toolbar.querySelector('[aria-label="Operation status"]'));
  assert.doesNotMatch(page, /<button[^>]*>Search<\/button>/);

  const filled = render(OperationSearch, { value: 'treasury', onChange() {}, onSearch() {} });

  assert.match(filled, /aria-label="Clear search"/);
  assert.match(filled, /maxLength="256"/i);
  assert.equal(header.querySelector('[aria-label="Clear search"]'), null);

  dom.window.close();
});

test('typing, clearing, Escape and Enter use the same scoped search', () => {
  const changes = [];
  let submitted = 0;
  let prevented = 0;
  let focused = 0;
  const tree = OperationSearch({
    value: 'treasury',
    onChange: (value) => changes.push(value),
    onSearch() {
      submitted++;
    }
  });
  const input = element(tree, 'input');

  (input.props.onInput ?? input.props.oninput)({ currentTarget: { value: 'wallet' } });
  input.props.onKeyDown({
    key: 'Escape',
    preventDefault() {
      prevented++;
    }
  });
  element(tree, 'button', 'Clear search').props.onClick({
    currentTarget: {
      form: {
        querySelector() {
          return {
            focus() {
              focused++;
            }
          };
        }
      }
    }
  });
  tree.props.onSubmit({
    preventDefault() {
      prevented++;
    }
  });

  assert.deepEqual(changes, ['wallet', '', '']);
  assert.equal(submitted, 1);
  assert.equal(prevented, 2);
  assert.equal(focused, 1);
});

test('pagination disables unavailable directions and keeps both controls inactive during loading', () => {
  const props = { count: 23, page: 1, loading: false, nextCursor: null, onPrevious() {}, onNext() {} };

  const buttons = (html) =>
    [...html.matchAll(/<button\b([^>]*)>(Previous|Next)<\/button>/g)].map((match) => ({
      name: match[2],
      disabled: /\sdisabled(?:[\s=>]|$)/.test(match[1]),
      type: /type="button"/.test(match[1])
    }));

  assert.deepEqual(buttons(render(OperationPagination, props)), [
    { name: 'Previous', disabled: true, type: true },
    { name: 'Next', disabled: true, type: true }
  ]);
  assert.deepEqual(
    buttons(render(OperationPagination, { ...props, nextCursor: 'next-page' })).map((button) => button.disabled),
    [true, false]
  );
  assert.deepEqual(
    buttons(render(OperationPagination, { ...props, page: 2 })).map((button) => button.disabled),
    [false, true]
  );
  assert.deepEqual(
    buttons(render(OperationPagination, { ...props, page: 2, nextCursor: 'next-page', loading: true })).map(
      (button) => button.disabled
    ),
    [true, true]
  );

  const calls = [];

  element(OperationPagination({ ...props, onNext: (value) => calls.push(value) }), 'button', 'Next').props.onClick();

  assert.deepEqual(calls, []);

  element(
    OperationPagination({ ...props, nextCursor: 'next-page', onNext: (value) => calls.push(value) }),
    'button',
    'Next'
  ).props.onClick();

  assert.deepEqual(calls, ['next-page']);
});
