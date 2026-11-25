import assert from 'node:assert/strict';
import test, { after, afterEach } from 'node:test';
import { readFileSync } from 'node:fs';
import { runInNewContext } from 'node:vm';
import { JSDOM } from 'jsdom';
import { h, render } from 'preact';
import { act } from 'preact/test-utils';
import './support/render.mjs';
import { APPEARANCE_STORAGE_KEY } from '../src/constant/appearance.ts';
import { initializeAppearance, readAppearance, setAppearance } from '../src/util/appearance.ts';

const dom = new JSDOM('<!doctype html><html><body><main></main></body></html>', {
  url: 'http://localhost:14173',
  pretendToBeVisual: true
});
const previous = new Map();

for (const name of ['window', 'document', 'localStorage', 'Event', 'HTMLElement', 'Node']) {
  previous.set(name, Object.getOwnPropertyDescriptor(globalThis, name));
  Object.defineProperty(globalThis, name, { configurable: true, writable: true, value: dom.window[name] });
}

const system = new dom.window.EventTarget();

previous.set('ResizeObserver', Object.getOwnPropertyDescriptor(globalThis, 'ResizeObserver'));
Object.defineProperty(globalThis, 'ResizeObserver', {
  configurable: true,
  value: class {
    observe() {}
    disconnect() {}
  }
});

system.matches = false;
window.matchMedia = () => system;

const root = document.querySelector('main');

const { AppearanceControl } = await import('../src/component/common/AppearanceControl.tsx');
const { AccountMenu } = await import('../src/component/common/AccountMenu.tsx');

let stop;

function systemAppearance(dark) {
  system.matches = dark;
  system.dispatchEvent(new Event('change'));
}

afterEach(async () => {
  await act(() => render(null, root));

  stop?.();
  stop = undefined;
  localStorage.clear();
  document.documentElement.removeAttribute('data-theme');
  document.documentElement.removeAttribute('data-appearance');
  system.matches = false;
});
after(() => {
  dom.window.close();

  for (const [name, descriptor] of previous) {
    if (descriptor) Object.defineProperty(globalThis, name, descriptor);
    else delete globalThis[name];
  }
});

test('system appearance follows the OS, while explicit preferences survive reloads and OS changes', () => {
  stop = initializeAppearance();

  assert.equal(document.documentElement.dataset.theme, 'light');

  systemAppearance(true);

  assert.equal(document.documentElement.dataset.theme, 'dark');

  setAppearance('light');

  assert.equal(readAppearance(), 'light');
  assert.equal(document.documentElement.dataset.theme, 'light');

  systemAppearance(false);
  systemAppearance(true);

  assert.equal(document.documentElement.dataset.theme, 'light');

  stop();
  stop = initializeAppearance();

  assert.equal(document.documentElement.dataset.theme, 'light');

  setAppearance('dark');
  systemAppearance(false);

  assert.equal(document.documentElement.dataset.theme, 'dark');

  setAppearance('system');

  assert.equal(document.documentElement.dataset.theme, 'light');

  stop();
  stop = undefined;
  systemAppearance(true);

  assert.equal(document.documentElement.dataset.theme, 'light');
});

test('appearance changes synchronize through browser storage and ignore invalid preferences', () => {
  localStorage.setItem(APPEARANCE_STORAGE_KEY, 'invalid');

  assert.equal(readAppearance(), 'system');

  stop = initializeAppearance();
  localStorage.setItem(APPEARANCE_STORAGE_KEY, 'dark');
  window.dispatchEvent(new dom.window.StorageEvent('storage', { key: 'unrelated' }));

  assert.equal(document.documentElement.dataset.theme, 'light');

  window.dispatchEvent(new dom.window.StorageEvent('storage', { key: APPEARANCE_STORAGE_KEY }));

  assert.equal(document.documentElement.dataset.theme, 'dark');

  setAppearance('invalid');

  assert.equal(document.documentElement.dataset.theme, 'dark');

  localStorage.clear();
  window.dispatchEvent(new dom.window.StorageEvent('storage', { key: null }));

  assert.equal(document.documentElement.dataset.appearance, 'system');
  assert.equal(document.documentElement.dataset.theme, 'light');
});

test('a preference still applies when storage is blocked', () => {
  const storage = globalThis.localStorage;

  try {
    Object.defineProperty(globalThis, 'localStorage', {
      configurable: true,
      get() {
        throw new Error('Blocked');
      }
    });
    stop = initializeAppearance();

    assert.equal(document.documentElement.dataset.appearance, 'system');

    setAppearance('dark');

    assert.equal(document.documentElement.dataset.theme, 'dark');

    systemAppearance(true);
    systemAppearance(false);

    assert.equal(document.documentElement.dataset.theme, 'dark');
  } finally {
    Object.defineProperty(globalThis, 'localStorage', { configurable: true, writable: true, value: storage });
  }
});

test('the moon and sun switch follows the resolved system theme and keeps every control in sync', async () => {
  stop = initializeAppearance();

  await act(() => render(h('div', null, h(AppearanceControl), h(AppearanceControl)), root));

  const control = root.querySelector('[role="switch"]');

  const check = (dark) => {
    assert.equal(root.querySelectorAll('[role="switch"]').length, 2);

    for (const button of root.querySelectorAll('[role="switch"]'))
      assert.equal(button.getAttribute('aria-checked'), String(dark));
  };

  assert.equal(control.tagName, 'BUTTON');
  assert.equal(control.type, 'button');
  assert.equal(control.getAttribute('aria-label'), 'Switch theme');
  assert.ok(control.querySelector('.lucide-moon'));
  assert.ok(control.querySelector('.lucide-sun'));

  check(false);

  await act(() => systemAppearance(true));

  check(true);

  await act(() => control.click());

  assert.equal(localStorage.getItem(APPEARANCE_STORAGE_KEY), 'light');
  assert.equal(document.documentElement.dataset.theme, 'light');

  check(false);

  await act(() => {
    systemAppearance(false);
    systemAppearance(true);
  });

  check(false);

  await act(() => control.click());

  assert.equal(localStorage.getItem(APPEARANCE_STORAGE_KEY), 'dark');
  assert.equal(document.documentElement.dataset.theme, 'dark');
  assert.equal(root.querySelector('[role="switch"]'), control);

  check(true);
  localStorage.setItem(APPEARANCE_STORAGE_KEY, 'light');

  await act(() => window.dispatchEvent(new dom.window.StorageEvent('storage', { key: APPEARANCE_STORAGE_KEY })));

  check(false);
});

test('switching themes keeps the account menu open until it is dismissed', async () => {
  stop = initializeAppearance();
  const actor = { displayName: 'Alice', subject: 'account-id' };

  await act(() => render(h(AccountMenu, { actor, onSignOut() {} }), root));

  const trigger = root.querySelector('.account-trigger');
  const panel = root.querySelector('.account-options');
  const theme = panel.querySelector('[role="switch"]');

  await act(() => trigger.click());
  await act(() => theme.click());

  assert.equal(document.documentElement.dataset.theme, 'dark');
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');
  assert.equal(panel.hidden, false);

  await act(() => trigger.click());

  assert.equal(panel.hidden, true);

  await act(() => trigger.click());
  await act(() => document.body.dispatchEvent(new Event('pointerdown', { bubbles: true })));

  assert.equal(panel.hidden, true);
});

test('the drawer account settings stay open when touch does not focus the theme switch', async () => {
  stop = initializeAppearance();
  const actor = { displayName: 'Alice', subject: 'account-id' };

  await act(() => render(h('div', null,
    h('button', { type: 'button', id: 'navigation-close' }),
    h(AccountMenu, { actor, inline: true, onSignOut() {} })
  ), root));

  const trigger = root.querySelector('.account-trigger');
  const outside = root.querySelector('#navigation-close');
  const theme = root.querySelector('[role="switch"]');

  await act(() => trigger.click());
  await act(() => outside.focus());
  await act(() => theme.click());

  assert.equal(document.documentElement.dataset.theme, 'dark');
  assert.equal(trigger.getAttribute('aria-expanded'), 'true');

  await act(() => theme.click());
  assert.equal(document.documentElement.dataset.theme, 'light');

  await act(() => trigger.click());
  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
});

test('the external head script restores the explicit theme before styles load without inline scripts', () => {
  const bootstrap = readFileSync(new URL('../public/appearance.js', import.meta.url), 'utf8');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

  assert.ok(html.indexOf('<script src="/appearance.js"></script>') < html.indexOf('</head>'));

  for (const preference of ['light', 'dark', 'system', 'invalid', null]) {
    const document = { documentElement: { dataset: {} } };

    runInNewContext(bootstrap, { document, localStorage: { getItem: () => preference } });

    assert.equal(
      document.documentElement.dataset.theme,
      ['light', 'dark'].includes(preference) ? preference : undefined
    );
  }

  assert.doesNotThrow(() =>
    runInNewContext(bootstrap, {
      document,
      get localStorage() {
        throw new Error('Blocked');
      }
    })
  );
});

function luminance(hex) {
  const value = hex.slice(1);
  const rgb = hex.startsWith('#')
    ? (value.length === 3 ? [...value].map((character) => character.repeat(2)) : value.match(/../g)).map((component) =>
        parseInt(component, 16)
      )
    : hex.match(/\d+/g).map(Number);

  return rgb
    .map((component) => component / 255)
    .map((value) => (value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4))
    .reduce((sum, value, index) => sum + value * [0.2126, 0.7152, 0.0722][index], 0);
}

function contrast(foreground, background) {
  const values = [luminance(foreground), luminance(background)].sort((left, right) => right - left);

  return (values[0] + 0.05) / (values[1] + 0.05);
}

test('both palettes keep normal text, actions and editor tokens readable on their surfaces', () => {
  const style = document.createElement('style');

  style.textContent = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8').replace(
    /^@charset[^;]*;/,
    ''
  );
  document.head.append(style);

  try {
    const rules = [...style.sheet.cssRules];
    const variables = rules.find((rule) =>
      rule.selectorText?.split(',').some((selector) => selector.trim() === ':root')
    ).style;

    const color = (name, mode) =>
      /light-dark\((#[\da-f]+), (#[\da-f]+)\)/.exec(variables.getPropertyValue(name))[mode + 1];

    assert.equal(color('--canvas', 1), '#161616');
    assert.equal(color('--surface', 1), '#262626');
    assert.equal(color('--border', 1), '#393939');
    assert.equal(color('--text', 1), '#f4f4f4');
    assert.equal(color('--secondary', 1), '#c6c6c6');

    const check = (foreground, background) =>
      assert.ok(
        contrast(foreground, background) >= 4.5,
        `${foreground} on ${background}: ${contrast(foreground, background).toFixed(2)}`
      );

    for (const mode of [0, 1]) {
      for (const background of ['--canvas', '--surface', '--code-background']) {
        for (const foreground of ['--text', '--secondary', '--blue', '--danger', '--green'])
          check(color(foreground, mode), color(background, mode));
      }

      check('#fff', color('--accent-fill', mode));
      check('#fff', color('--accent-fill-hover', mode));
      check('#fff', color('--danger-fill', mode));
      check(color('--code-selection-text', mode), color('--code-selection', mode));

      for (const kind of ['keyword', 'string', 'number', 'name', 'operator', 'comment']) {
        const selector = (mode ? ':root[data-theme="dark"] ' : '') + '.edict-token-' + kind;
        const foreground = rules.find((rule) => rule.selectorText === selector).style.getPropertyValue('color');

        check(foreground, color('--code-background', mode));
        check(foreground, color('--code-active-line', mode));
      }
    }
  } finally {
    style.remove();
  }
});

test('dark structural backgrounds and borders stay neutral throughout the hub', () => {
  const css = readFileSync(new URL('../src/styles.css', import.meta.url), 'utf8');

  for (const match of css.matchAll(/(?:^|[;{])\s*((?:background|border)[\w-]*):\s*([^;{}]+)/gm)) {
    for (const pair of match[2].matchAll(/light-dark\([^,()]+,\s*#([\da-f]{6})(?:[\da-f]{2})?\)/g)) {
      const [red, green, blue] = pair[1].match(/../g);

      if (pair[1] === 'da1e28') continue;

      assert.equal(red, green, pair[0]);
      assert.equal(green, blue, pair[0]);
    }
  }
});
