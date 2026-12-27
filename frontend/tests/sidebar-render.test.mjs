import assert from 'node:assert/strict';
import test from 'node:test';
import { options } from 'preact';
import { JSDOM } from 'jsdom';
import { render, visibleText } from './support/render.mjs';
import { NAVIGATION, NAVIGATION_GROUPS } from '../src/constant/ui.ts';
import { ICONS } from '../src/constant/icons.ts';
import { routePath } from '../src/util/route.ts';

const { Sidebar, SidebarContent } = await import('../src/component/common/Sidebar.tsx');
const { Icon } = await import('../src/component/common/Icon.tsx');
const { Modal } = await import('../src/component/common/Modal.tsx');

const actor = { issuer: 'https://sso.example.test', subject: 'liza', displayName: 'Liza', permissions: [] };
const defaults = {
  actor,
  page: 'keys',
  visiblePages: NAVIGATION.map((item) => item.id),
  onNavigate() {},
  onSignOut() {}
};

test('sidebar uses named links, one selected page and distinct familiar section icons', () => {
  const html = render(Sidebar, { ...defaults, waiting: 3 });
  const text = visibleText(html);

  assert.match(html, /<nav\b[^>]*aria-label="Main navigation"/);
  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);

  for (const item of NAVIGATION) {
    assert.ok(text.includes(item.label), item.label);
    assert.ok(html.includes(`href="${routePath(item.id)}"`), item.id);
    assert.ok(ICONS[item.icon], item.icon);
  }

  assert.equal(new Set(NAVIGATION.map((item) => item.icon)).size, NAVIGATION.length);
  assert.ok(text.includes('Identity Keys'));
  assert.ok(text.includes('Authorities'));
  assert.doesNotMatch(text, /Policies/);
  assert.match(html, /aria-label="3 awaiting action"/);
  assert.match(html, /<button[^>]*aria-label="Account for Liza"/);
});

test('Overview comes first outside the named navigation groups', () => {
  const html = render(Sidebar, defaults);
  const nodes = elements(SidebarContent(defaults));
  const groups = nodes.filter((node) => node.props?.class === 'nav-group');
  const { document } = new JSDOM(html).window;
  const navigation = document.querySelector('.sidebar-header + nav');
  const overview = navigation.firstElementChild;

  assert.equal(overview.textContent, 'Overview');
  assert.equal(overview.getAttribute('href'), routePath('operations'));
  assert.equal(navigation.querySelectorAll(':scope > a').length, 1);
  assert.equal(navigation.querySelector(`.nav-group a[href="${routePath('operations')}"]`), null);
  assert.equal(navigation.querySelector('[aria-labelledby="nav-access"] a[href="/signing"]')?.textContent, 'Signing');
  assert.equal(navigation.querySelector('#nav-activity'), null);
  assert.equal(groups.length, NAVIGATION_GROUPS.length);
  assert.deepEqual(
    NAVIGATION_GROUPS.map((group) => group.id),
    [...new Set(NAVIGATION.flatMap((item) => item.group ? [item.group] : []))]
  );

  for (const group of NAVIGATION_GROUPS) {
    const section = groups.find((node) => node.props['aria-labelledby'] === `nav-${group.id}`);

    assert.ok(section, group.label);

    const contents = elements(section);

    assert.equal(contents.find((node) => node.type === 'h2').props.children, group.label);
    assert.deepEqual(
      contents.filter((node) => node.type === 'a').map((node) => node.props.href),
      NAVIGATION.filter((item) => item.group === group.id).map((item) => routePath(item.id))
    );
    assert.ok(html.includes(group.label.replace('&', '&amp;')));
  }
});

test('shared icons render the official Lucide symbols as decorative inline SVG', () => {
  for (const name of Object.keys(ICONS)) {
    const html = render(Icon, { name, size: 20 });

    assert.match(html, /class="[^"]*lucide/);
    assert.match(html, /width="20"/);
    assert.match(html, /height="20"/);
    assert.match(html, /aria-hidden="true"/);
    assert.match(html, /focusable="false"/);
  }
});

test('sidebar keeps denied sections visible and sends its home link to an available page', () => {
  const html = render(Sidebar, { ...defaults, page: 'operations', visiblePages: ['operations', 'system'], waiting: 0 });
  const text = visibleText(html);

  assert.match(text, /Overview/);
  assert.match(text, /System/);

  for (const label of ['Identity Keys', 'Authorities', 'Approvers', 'Inventory', 'Audit', 'Integrations', 'Signing'])
    assert.ok(text.includes(label), label);

  assert.equal((html.match(/aria-disabled="true"/g) ?? []).length, 7);
  assert.doesNotMatch(html, /href="\/keys"/);
  assert.equal((html.match(/href="/g) ?? []).length, 3);
  assert.ok(html.includes(`href="${routePath('operations')}"`));
  assert.doesNotMatch(html, /nav-count/);
});

test('sidebar has no forbidden navigation or selected item when no section is available', () => {
  const html = render(Sidebar, { ...defaults, visiblePages: [], waiting: 2 });

  assert.doesNotMatch(html, /<a\b|aria-current|nav-count/);
  assert.equal((html.match(/aria-disabled="true"/g) ?? []).length, NAVIGATION.length);
  assert.match(visibleText(html), /TKeeper Hub.*L Liza/);
  assert.match(html, /aria-label="Account for Liza"/);
});

function elements(value) {
  if (!value || typeof value !== 'object') return [];

  const children = [value.props?.children].flat(Infinity);

  return [value, ...children.flatMap(elements)];
}

test('sidebar intercepts ordinary navigation while preserving browser open-in-new-tab gestures', () => {
  const destinations = [];
  const nodes = elements(SidebarContent({ ...defaults, onNavigate: (page) => destinations.push(page) }));
  const link = nodes.find((node) => node.type === 'a' && node.props.href === routePath('policies'));
  let prevented = 0;

  const click = (overrides) => ({
    button: 0,
    preventDefault() {
      prevented++;
    },
    ...overrides
  });

  link.props.onClick(click({}));

  assert.deepEqual(destinations, ['policies']);
  assert.equal(prevented, 1);

  for (const modifier of [{ metaKey: true }, { ctrlKey: true }, { shiftKey: true }, { altKey: true }, { button: 1 }])
    link.props.onClick(click(modifier));

  assert.deepEqual(destinations, ['policies']);
  assert.equal(prevented, 1);
});

test('sidebar escapes the display name and falls back to the verified subject', () => {
  const html = render(Sidebar, { ...defaults, actor: { ...actor, displayName: '<script>unexpected()</script>' } });

  assert.doesNotMatch(html, /<script>/);
  assert.match(html, /&lt;script(?:>|&gt;)/);

  const fallback = render(Sidebar, { ...defaults, actor: { ...actor, displayName: ' ' } });

  assert.match(visibleText(fallback), /liza/);
  assert.match(fallback, /aria-label="Account for liza"/);
});

test('the account row keeps theme and sign-out inside a closed disclosure', () => {
  const dom = new JSDOM(render(Sidebar, defaults));
  const footer = dom.window.document.querySelector('.sidebar-bottom');
  const menu = footer.querySelector('.account-menu');

  assert.ok(menu);
  const trigger = menu.querySelector('.account-trigger');
  const panel = menu.querySelector('.account-options');

  assert.equal(trigger.getAttribute('aria-expanded'), 'false');
  assert.equal(trigger.getAttribute('aria-controls'), panel.id);
  assert.equal(panel.hidden, true);
  assert.equal(trigger.querySelector('.account-name').textContent, 'Liza');
  const themeSwitch = menu.querySelector('[role="switch"]');

  assert.equal(themeSwitch.textContent.trim(), 'Switch theme');
  assert.equal(themeSwitch.getAttribute('aria-label'), 'Switch theme');
  assert.equal(menu.querySelector('button.account-sign-out').textContent.trim(), 'Sign out');
  assert.equal(footer.querySelectorAll('button').length, panel.querySelectorAll('button').length + 1);
});

test('mobile navigation starts collapsed behind a clearly named dialog button', () => {
  const html = render(Sidebar, defaults);

  assert.match(html, /<header\b[^>]*class="mobile-app-header"/);

  const button = html.match(/<button\b[^>]*aria-controls="mobile-navigation"[^>]*>/)?.[0];

  assert.ok(button);
  assert.match(button, /aria-haspopup="dialog"/);
  assert.match(button, /aria-expanded="false"/);
  assert.match(html, />Menu<\/button>/);
  assert.doesNotMatch(html, /<dialog\b/);
});

test('drawer content retains permissions, the selected section and distinct group labels', () => {
  const html = render(SidebarContent, {
    ...defaults,
    scope: 'mobile-nav',
    page: 'operations',
    visiblePages: ['operations', 'system'],
    waiting: 2
  });

  assert.equal((html.match(/aria-current="page"/g) ?? []).length, 1);
  assert.equal((html.match(/aria-disabled="true"/g) ?? []).length, 7);
  assert.match(html, /aria-label="2 awaiting action"/);

  const { document } = new JSDOM(html).window;
  const overview = document.querySelector('nav').firstElementChild;

  assert.equal(overview.getAttribute('aria-current'), 'page');
  assert.equal(overview.querySelector('span').textContent, 'Overview');

  for (const group of NAVIGATION_GROUPS) {
    assert.ok(html.includes(`id="mobile-nav-${group.id}"`));
    assert.ok(html.includes(`aria-labelledby="mobile-nav-${group.id}"`));
  }

  assert.match(html, /<button[^>]*aria-label="Account for Liza"/);
  assert.match(html, /Sign out<\/button>/);
});

test('backdrop dismissal is opt-in and respects busy and non-dismissible dialogs', () => {
  for (const settings of [
    {},
    { dismissOnBackdrop: true },
    { dismissOnBackdrop: true, busy: true },
    { dismissOnBackdrop: true, dismissible: false }
  ]) {
    let closed = 0;
    let dialog;
    const previous = options.vnode;

    options.vnode = (node) => {
      previous?.(node);

      if (node.type === 'dialog') dialog = node.props;
    };

    try {
      render(Modal, {
        ...settings,
        title: 'Navigation',
        onClose() {
          closed++;
        }
      });
    } finally {
      options.vnode = previous;
    }

    const backdrop = {};

    dialog.onClick({ target: {}, currentTarget: backdrop });

    assert.equal(closed, 0, 'clicking dialog content must not close it');

    dialog.onClick({ target: backdrop, currentTarget: backdrop });

    assert.equal(closed, settings.dismissOnBackdrop && !settings.busy && settings.dismissible !== false ? 1 : 0);
  }
});

test('modal keyboard focus wraps between visible enabled controls in both directions', () => {
  let dialogProps;
  const previous = options.vnode;

  options.vnode = (node) => {
    previous?.(node);

    if (node.type === 'dialog') dialogProps = node.props;
  };

  try {
    render(Modal, { title: 'Navigation', onClose() {} });
  } finally {
    options.vnode = previous;
  }

  const ownerDocument = { activeElement: null };

  const control = (visible = true, disabled = false) => ({
    tabIndex: 0,
    matches: () => disabled,
    getClientRects: () => (visible ? [{}] : []),
    focus() {
      ownerDocument.activeElement = this;
    }
  });

  const first = control(),
    last = control(),
    hidden = control(false),
    disabled = control(true, true);
  const dialog = { ownerDocument, querySelectorAll: () => [first, last, hidden, disabled] };
  let prevented = 0;

  const press = (key, shiftKey = false) =>
    dialogProps.onKeyDown({
      key,
      shiftKey,
      currentTarget: dialog,
      preventDefault() {
        prevented++;
      }
    });

  ownerDocument.activeElement = last;
  press('Tab');

  assert.equal(ownerDocument.activeElement, first);

  ownerDocument.activeElement = first;
  press('Tab', true);

  assert.equal(ownerDocument.activeElement, last);
  assert.equal(prevented, 2);

  ownerDocument.activeElement = first;
  press('Tab');
  press('ArrowDown');

  assert.equal(prevented, 2, 'ordinary movement between controls remains native');
});
