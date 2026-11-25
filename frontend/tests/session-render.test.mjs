import test from 'node:test';
import assert from 'node:assert/strict';
import { render, visibleText } from './support/render.mjs';

const { SessionExpired } = await import('../src/component/session/SessionExpired.tsx');

function buttons(node) {
  if (!node || typeof node !== 'object') return [];
  if (Array.isArray(node)) return node.flatMap(buttons);

  return [...(node.type === 'button' ? [node.props] : []), ...buttons(node.props?.children)];
}

test('waiting for sign-in keeps a red Cancel enabled while sign-in stays disabled', () => {
  let canceled = 0;
  const props = {
    busy: true,
    error: null,
    onSignIn() {
      assert.fail('waiting cannot start another sign-in');
    },
    onSignOut() {},
    onCancel() {
      canceled++;
    }
  };
  const actions = buttons(SessionExpired(props));
  const cancel = actions.find((button) => button.children === 'Cancel');

  assert.ok(cancel);
  assert.match(cancel.class, /\bdanger\b/);
  assert.notEqual(cancel.disabled, true);

  cancel.onClick();

  assert.equal(canceled, 1);
  assert.equal(actions.find((button) => button.children === 'Waiting for sign-in…').disabled, true);
  assert.equal(
    actions.some((button) => button.children === 'Sign out'),
    false
  );
});

test('the idle expired-sign-in dialog restores retry and sign-out without discarding work', () => {
  const props = {
    busy: false,
    error: null,
    onSignIn() {},
    onSignOut() {},
    onCancel() {
      assert.fail('no active attempt');
    }
  };
  const html = render(SessionExpired, props);

  assert.match(visibleText(html), /Your open work is still here/);

  const actions = buttons(SessionExpired(props));

  assert.notEqual(actions.find((button) => button.children === 'Sign in again').disabled, true);
  assert.notEqual(actions.find((button) => button.children === 'Sign out').disabled, true);
  assert.equal(
    actions.some((button) => button.children === 'Cancel'),
    false
  );
});

test('an authentication error remains retryable and account switching cannot dismiss a pending attempt', () => {
  const props = {
    busy: true,
    switching: true,
    error: new Error('Provider unavailable'),
    onSignIn() {},
    onSignOut() {},
    onCancel() {},
    onClose() {}
  };
  const waiting = render(SessionExpired, props);

  assert.match(visibleText(waiting), /Provider unavailable/);

  const close = waiting.match(/<button\b[^>]*aria-label="Close"[^>]*>/)?.[0];

  assert.ok(close);
  assert.match(close, /\sdisabled(?:[\s=>])/);

  const retry = render(SessionExpired, { ...props, busy: false });

  assert.match(visibleText(retry), /Provider unavailable.*Sign in again/);
  assert.doesNotMatch(visibleText(retry), /Waiting for sign-in/);
});
