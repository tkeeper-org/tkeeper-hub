import assert from 'node:assert/strict';
import test from 'node:test';
import { FULL_ACCESS, render, visibleText } from './support/render.mjs';

const { KeysPage, KeySearch, KeySearchEmpty } = await import('../src/component/key/KeysPage.tsx');

const pageProps = { hub: {}, onOperation() {}, onConnect() {} };

function element(node, type) {
  if (!node || typeof node !== 'object') return null;
  if (node.type === type) return node;

  for (const child of [node.props?.children].flat(Infinity)) {
    const found = element(child, type);

    if (found) return found;
  }

  return null;
}

test('Identity Keys has one search for page filtering and opening an exact key ID', () => {
  const html = render(KeysPage, pageProps);

  assert.match(html, /<h1>Identity Keys<\/h1><p>Create or import keys and assign signing authorities\.<\/p>/);
  assert.equal((html.match(/<input\b/g) ?? []).length, 1);
  assert.match(html, /<form\b[^>]*role="search"/);
  assert.match(html, /aria-label="Search keys by ID"/);
  assert.match(visibleText(html), /All algorithms/);
  assert.doesNotMatch(visibleText(html), /Open key|Find by full ID/);
  assert.doesNotMatch(visibleText(html), /Open a key by ID/);
});

test('a scoped key user can search without a list permission or algorithm filter', () => {
  const access = { ...FULL_ACCESS, actions: { readPublicKey: true } };
  const html = render(KeysPage, pageProps, access);

  assert.equal((html.match(/<input\b/g) ?? []).length, 1);
  assert.match(visibleText(html), /Find a key.*full key ID/);
  assert.doesNotMatch(visibleText(html), /Open key|Find by full ID/);
  assert.doesNotMatch(visibleText(html), /All algorithms|Loading|No keys yet/);
  assert.doesNotMatch(html, /Refresh keys/);
});

test('list permission alone does not offer direct key access, and creation alone adds no search', () => {
  const list = render(KeysPage, pageProps, { ...FULL_ACCESS, actions: { identityList: true } });

  assert.match(list, /aria-label="Search keys by ID"/);
  assert.match(visibleText(list), /All algorithms/);
  assert.doesNotMatch(visibleText(list), /Open key/);

  const create = render(KeysPage, pageProps, { ...FULL_ACCESS, actions: { createKey: true } });

  assert.match(visibleText(create), /Create key/);
  assert.doesNotMatch(create, /<input\b|role="search"/);
});

test('typing filters without opening a partial ID; submission opens one exact trimmed ID', () => {
  const changed = [];
  const opened = [];
  const tree = KeySearch({
    value: ' treasury:signing-key ',
    onChange: (value) => changed.push(value),
    onOpen: (value) => opened.push(value)
  });
  const input = element(tree, 'input');

  (input.props.onInput ?? input.props.oninput)({ currentTarget: { value: 'treas' } });

  assert.deepEqual(changed, ['treas']);
  assert.deepEqual(opened, []);

  let prevented = 0;

  tree.props.onSubmit({
    preventDefault() {
      prevented++;
    }
  });

  assert.deepEqual(opened, ['treasury:signing-key']);
  assert.equal(prevented, 1);
  assert.equal(element(tree, 'button'), null);
});

test('empty and malformed search text never opens a key; valid partial text remains searchable', () => {
  for (const value of ['', ' ', 'Treasury', '../key', 'treasury:', 'a'.repeat(256)]) {
    const tree = KeySearch({
      value,
      onChange() {},
      onOpen() {
        assert.fail('Invalid key ID must not open');
      }
    });

    assert.equal(element(tree, 'button'), null);

    tree.props.onSubmit({ preventDefault() {} });
  }

  const text = 'treasury:';
  const html = render(KeySearch, { value: text, onChange() {}, onOpen() {} });

  assert.match(html, /value="treasury:"/);
  assert.doesNotMatch(html, /\bpattern=|\brequired\b/);

  const listOnly = KeySearch({ value: 'treasury', onChange() {} });

  assert.equal(element(listOnly, 'button'), null);
  assert.doesNotThrow(() => listOnly.props.onSubmit({ preventDefault() {} }));
});

test('direct lookup appears only in an empty result with a valid full ID and permission', () => {
  const opened = [];
  const html = render(KeySearchEmpty, { value: 'treasury-signing', onOpen: (value) => opened.push(value) });

  assert.match(visibleText(html), /No matching keys on this page.*Find by full ID/);
  assert.doesNotMatch(html, /<p[^>]*>(?:(?!<\/p>)[\s\S])*<button/);

  const tree = KeySearchEmpty({ value: ' treasury-signing ', onOpen: (value) => opened.push(value) });

  tree.props.action.props.onClick();

  assert.deepEqual(opened, ['treasury-signing']);

  for (const value of ['', '../key', 'treasury:', 'a'.repeat(256)])
    assert.doesNotMatch(visibleText(render(KeySearchEmpty, { value, onOpen() {} })), /Find by full ID/);

  assert.doesNotMatch(visibleText(render(KeySearchEmpty, { value: 'treasury-signing' })), /Find by full ID/);
  assert.match(
    visibleText(render(KeySearchEmpty, { value: 'treasury-signing', listUnavailable: true, onOpen() {} })),
    /Find a key.*Find by full ID/
  );
});
