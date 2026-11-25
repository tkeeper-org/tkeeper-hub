import test from 'node:test';
import assert from 'node:assert/strict';
import { InMemoryWebStorage, OidcClient } from 'oidc-client-ts';
import { BrowserAuth, browserAuthSettings } from '../src/service/BrowserAuth.ts';
import { browserAuthConfig, safeReturnRoute } from '../src/util/auth.ts';
import { readRoute, routePath } from '../src/util/route.ts';

const config = {
  issuer: 'https://sso.example/realms/keeper',
  clientId: 'hub',
  audience: 'hub',
  scopes: ['openid', 'profile'],
  authorizationEndpoint: 'https://sso.example/realms/keeper/auth',
  tokenEndpoint: 'https://sso.example/realms/keeper/token',
  jwksUri: 'https://sso.example/realms/keeper/certs'
};

test('SSO config accepts only trusted secure endpoints and explicit openid scope', () => {
  assert.deepEqual(browserAuthConfig(config), config);

  for (const change of [
    { issuer: 'http://sso.example' },
    { tokenEndpoint: 'https://attacker.example/token' },
    { jwksUri: 'https://user:secret@sso.example/certs' },
    { authorizationEndpoint: 'https://sso.example/auth?redirect=evil' },
    { clientId: '' },
    { scopes: ['profile'] },
    { scopes: ['openid', 'profile injected'] }
  ])
    assert.throws(() => browserAuthConfig({ ...config, ...change }));

  const local = Object.fromEntries(
    Object.entries(config).map(([key, value]) => [
      key,
      typeof value === 'string' ? value.replace('https://sso.example', 'http://localhost:18080') : value
    ])
  );

  assert.equal(browserAuthConfig(local).issuer, 'http://localhost:18080/realms/keeper');
});

test('JWT user storage stays in memory and transaction storage is separate', async () => {
  const transactions = new InMemoryWebStorage();
  const settings = browserAuthSettings(config, 'https://hub.example', transactions);

  assert.equal(settings.response_type, 'code');
  assert.equal(settings.disablePKCE, false);
  assert.equal(settings.client_secret, undefined);
  assert.equal(settings.fetchRequestCredentials, 'omit');
  assert.equal(settings.loadUserInfo, false);

  await settings.userStore.set(
    'fixture-user',
    JSON.stringify({ access_token: 'jwt-fixture', refresh_token: 'refresh-fixture' })
  );

  assert.equal(transactions.length, 0);
  assert.equal(
    (await browserAuthSettings(config, 'https://hub.example', transactions).userStore.get('fixture-user')) ?? null,
    null
  );

  await settings.userStore.remove('fixture-user');
});

test('the real OIDC client creates random S256 transactions and returns the invitation only in saved client state', async () => {
  const transactions = new InMemoryWebStorage();
  const settings = browserAuthSettings(config, 'https://hub.example', transactions);
  const client = new OidcClient(settings);
  const token = 'a'.repeat(43);

  const first = await client.createSigninRequest({ nonce: 'nonce-one', state: { returnTo: '/invite#' + token } });
  const second = await client.createSigninRequest({ nonce: 'nonce-two', state: { returnTo: '/keys' } });

  const url = new URL(first.url);

  assert.equal(url.searchParams.get('code_challenge_method'), 'S256');
  assert.equal(url.searchParams.get('response_type'), 'code');
  assert.equal(url.searchParams.get('nonce'), 'nonce-one');
  assert.equal(url.searchParams.get('redirect_uri'), 'https://hub.example/auth/callback');
  assert.equal(url.searchParams.has('code_verifier'), false);
  assert.equal(first.url.includes(token), false);
  assert.notEqual(first.state.code_verifier, second.state.code_verifier);
  assert.notEqual(first.state.id, second.state.id);
  assert.equal(transactions.length, 2);

  const state = JSON.parse(transactions.getItem(transactions.key(0)));

  assert.equal(state.data.returnTo, '/invite#' + token);
  assert.equal(state.code_verifier, first.state.code_verifier);
  assert.equal(state.access_token, undefined);
  assert.equal(state.refresh_token, undefined);
});

test('routes use real paths and keep an invitation secret out of the request path', () => {
  const token = 'a'.repeat(43);

  for (const [path, page, selected] of [
    ['/keys', 'keys', null],
    ['/operations/id-1', 'operations', 'id-1'],
    ['/invite#' + token, 'invite', token],
    ['/#invite/' + token, 'invite', token],
    ['/auth/callback?code=secret&state=state', 'auth-callback', null]
  ]) {
    const url = new URL(path, 'https://hub.example');

    assert.deepEqual(readRoute(url), { page, selected });
  }

  assert.equal(routePath('invite', token), '/invite#' + token);
  assert.equal(new URL(routePath('invite', token), 'https://hub.example').pathname, '/invite');
  assert.equal(readRoute(new URL('https://hub.example/operations/id/extra')).page, 'not-found');
  assert.equal(readRoute(new URL('https://hub.example/invite#invalid')).selected, null);
});

test('SSO return state cannot redirect externally, replay an auth callback or inject a query', () => {
  assert.equal(safeReturnRoute('/operations/id-1'), '/operations/id-1');
  assert.equal(safeReturnRoute('/invite#' + 'a'.repeat(43)), '/invite#' + 'a'.repeat(43));

  for (const input of [
    'https://evil.example',
    '//evil.example',
    '/\\evil.example',
    '/auth/callback?code=anything',
    '/auth/popup',
    '/keys?redirect=https://evil.example',
    {},
    null,
    '/unknown'
  ])
    assert.equal(safeReturnRoute(input), '/keys');
});

function deferred() {
  let resolve;
  let reject;
  const promise = new Promise((yes, no) => {
    resolve = yes;
    reject = no;
  });

  return { promise, resolve, reject };
}

function user(token, expires = 300) {
  return {
    access_token: token,
    refresh_token: 'refresh-' + token,
    token_type: 'Bearer',
    expired: expires <= 0,
    expires_in: expires
  };
}

function fakeManager(initial, refresh = null) {
  const manager = {
    current: initial,
    refreshCalls: 0,
    expired() {},
    expiring() {},
    events: {
      addAccessTokenExpired(callback) {
        manager.expired = callback;
      },
      addAccessTokenExpiring(callback) {
        manager.expiring = callback;
      }
    },
    async getUser() {
      return manager.current;
    },
    async removeUser() {
      manager.current = null;
    },
    stopSilentRenew() {},
    async signinSilent() {
      manager.refreshCalls++;
      manager.current = await refresh.promise;

      return manager.current;
    },
    async signinPopup() {
      manager.current = user('bob');

      return manager.current;
    }
  };

  return manager;
}

function pendingPopup(result) {
  const manager = fakeManager(null);

  manager.signinPopup = async (args) => {
    manager.popupArgs = args;
    manager.current = await result.promise;

    return manager.current;
  };

  return manager;
}

test('expired access and concurrent requests share one refresh without an unnecessary sign-in', async () => {
  const refresh = deferred();
  const manager = fakeManager(user('alice', 0), refresh);
  let required = 0;
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => required++,
    () => manager
  );

  manager.expired();
  manager.expiring();

  const first = auth.credentials();
  const second = auth.credentials();

  await Promise.resolve();
  await Promise.resolve();

  assert.equal(manager.refreshCalls, 1);

  refresh.resolve(user('renewed'));

  assert.deepEqual(await first, { accessToken: 'renewed' });
  assert.deepEqual(await second, { accessToken: 'renewed' });
  assert.equal(required, 0);

  auth.close();
});

test('a delayed old-account refresh cannot overwrite a successful popup sign-in', async () => {
  const refresh = deferred();
  const alice = fakeManager(user('alice', 0), refresh);
  const bob = fakeManager(null);
  const managers = [alice, bob];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => assert.fail('must not expire current account'),
    () => managers.shift()
  );
  const inFlight = auth.credentials();

  await Promise.resolve();
  await Promise.resolve();
  await auth.signIn('/keys', true, true);

  assert.deepEqual(await auth.credentials(), { accessToken: 'bob' });

  refresh.resolve(user('late-alice'));

  assert.deepEqual(await inFlight, { accessToken: 'bob' });
  assert.deepEqual(await auth.credentials(), { accessToken: 'bob' });

  auth.close();
});

test('closing authentication prevents a late refresh from restoring usable credentials', async () => {
  const refresh = deferred();
  const manager = fakeManager(user('alice', 0), refresh);
  let required = 0;
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => required++,
    () => manager
  );
  const inFlight = auth.credentials();

  await Promise.resolve();
  await Promise.resolve();

  auth.close();
  refresh.resolve(user('late'));

  await assert.rejects(inFlight, { code: 'HUB_SESSION_REQUIRED' });
  await assert.rejects(auth.credentials(), { code: 'HUB_SESSION_REQUIRED' });

  manager.expired();

  await Promise.resolve();

  assert.equal(required, 0);
});

test('canceling sign-in keeps the current account and ignores a late popup success', async () => {
  const result = deferred();
  const alice = fakeManager(user('alice'));
  const canceled = pendingPopup(result);
  const managers = [alice, canceled];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => assert.fail('must not expire'),
    () => managers.shift()
  );
  const controller = new AbortController();
  const attempt = auth.signIn('/keys', true, false, controller.signal);

  assert.equal(canceled.popupArgs.popupAbortOnClose, true);
  assert.equal(canceled.popupArgs.popupSignal.aborted, false);

  controller.abort();

  assert.equal(canceled.popupArgs.popupSignal.aborted, true);
  assert.deepEqual(await auth.credentials(), { accessToken: 'alice' });

  result.resolve(user('late-canceled'));

  await assert.rejects(attempt, { name: 'AbortError' });
  assert.equal(canceled.current, null);
  assert.deepEqual(await auth.credentials(), { accessToken: 'alice' });

  auth.close();
});

test('retry succeeds while a canceled attempt is still pending and its late success cannot replace it', async () => {
  const oldResult = deferred();
  const alice = fakeManager(user('alice'));
  const canceled = pendingPopup(oldResult);
  const bob = fakeManager(null);
  const managers = [alice, canceled, bob];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => assert.fail('must not expire'),
    () => managers.shift()
  );
  const controller = new AbortController();
  const oldAttempt = auth.signIn('/keys', true, true, controller.signal);

  controller.abort();

  await auth.signIn('/keys', true, true);

  oldResult.resolve(user('late-canceled'));

  await assert.rejects(oldAttempt, { name: 'AbortError' });
  assert.equal(canceled.current, null);
  assert.deepEqual(await auth.credentials(), { accessToken: 'bob' });

  auth.close();
});

test('a failed popup releases the attempt for a successful retry without discarding the current account', async () => {
  const result = deferred();
  const alice = fakeManager(user('alice'));
  const failed = pendingPopup(result);
  const bob = fakeManager(null);
  const managers = [alice, failed, bob];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => assert.fail('must not expire'),
    () => managers.shift()
  );
  const attempt = auth.signIn('/keys', true);

  result.reject(new Error('Provider unavailable'));

  await assert.rejects(attempt, /Provider unavailable/);
  assert.deepEqual(await auth.credentials(), { accessToken: 'alice' });

  await auth.signIn('/keys', true);

  assert.deepEqual(await auth.credentials(), { accessToken: 'bob' });

  auth.close();
});

test('closing authentication aborts its popup and rejects a late successful callback', async () => {
  const result = deferred();
  const alice = fakeManager(user('alice'));
  const canceled = pendingPopup(result);
  const managers = [alice, canceled];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => {},
    () => managers.shift()
  );
  const attempt = auth.signIn('/keys', true);

  auth.close();

  assert.equal(canceled.popupArgs.popupSignal.aborted, true);

  result.resolve(user('late'));

  await assert.rejects(attempt, { name: 'AbortError' });
  await assert.rejects(auth.credentials(), { code: 'HUB_SESSION_REQUIRED' });
});

test('an already canceled attempt does not open a new popup', async () => {
  const manager = fakeManager(user('alice'));
  let factories = 0;
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => {},
    () => {
      factories++;

      return manager;
    }
  );
  const controller = new AbortController();

  controller.abort();

  await assert.rejects(auth.signIn('/keys', true, false, controller.signal), { name: 'AbortError' });
  assert.equal(factories, 1);
  assert.deepEqual(await auth.credentials(), { accessToken: 'alice' });

  auth.close();
});

test('cancel after popup success while Hub validation is pending preserves the old account', async () => {
  const validation = deferred();
  const started = deferred();
  const alice = fakeManager(user('alice'));
  const candidate = fakeManager(null);
  const managers = [alice, candidate];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => {},
    () => managers.shift()
  );
  const controller = new AbortController();
  let commits = 0;
  let cancels = 0;
  const attempt = auth.signIn('/keys', true, true, controller.signal, async (credentials) => {
    assert.deepEqual(credentials, { accessToken: 'bob' });

    started.resolve();

    await validation.promise;

    return {
      commit() {
        commits++;
      },
      cancel() {
        cancels++;
      }
    };
  });

  await started.promise;

  assert.deepEqual(await auth.credentials(), { accessToken: 'alice' });

  controller.abort();
  validation.resolve();

  await assert.rejects(attempt, { name: 'AbortError' });
  assert.equal(commits, 0);
  assert.equal(cancels, 1);
  assert.equal(candidate.current, null);
  assert.deepEqual(await auth.credentials(), { accessToken: 'alice' });

  auth.close();
});

test('a canceled validation finishing after a successful retry cannot commit its old account', async () => {
  const validation = deferred();
  const started = deferred();
  const alice = fakeManager(user('alice'));
  const canceled = fakeManager(null);
  const retry = fakeManager(null);

  retry.signinPopup = async () => {
    retry.current = user('carol');

    return retry.current;
  };

  const managers = [alice, canceled, retry];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => {},
    () => managers.shift()
  );
  const controller = new AbortController();
  let commits = 0;
  let cancels = 0;
  const oldAttempt = auth.signIn('/keys', true, true, controller.signal, async () => {
    started.resolve();

    await validation.promise;

    return {
      commit() {
        commits++;
      },
      cancel() {
        cancels++;
      }
    };
  });

  await started.promise;

  controller.abort();

  await auth.signIn('/keys', true, true);

  validation.resolve();

  await assert.rejects(oldAttempt, { name: 'AbortError' });
  assert.equal(commits, 0);
  assert.equal(cancels, 1);
  assert.deepEqual(await auth.credentials(), { accessToken: 'carol' });

  auth.close();
});

test('successful Hub validation promotes candidate credentials and commits the UI once', async () => {
  const validation = deferred();
  const started = deferred();
  const alice = fakeManager(user('alice'));
  const candidate = fakeManager(null);
  const managers = [alice, candidate];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => {},
    () => managers.shift()
  );
  let commits = 0;
  const attempt = auth.signIn('/keys', true, true, undefined, async () => {
    started.resolve();

    await validation.promise;

    return {
      commit() {
        commits++;
      },
      cancel() {
        assert.fail('successful validation must not cancel');
      }
    };
  });

  await started.promise;

  assert.deepEqual(await auth.credentials(), { accessToken: 'alice' });

  validation.resolve();

  await attempt;

  assert.equal(commits, 1);
  assert.equal(alice.current, null);
  assert.deepEqual(await auth.credentials(), { accessToken: 'bob' });

  auth.close();
});

test('Hub validation failure leaves the previous account intact and permits retry', async () => {
  const alice = fakeManager(user('alice'));
  const failed = fakeManager(null);
  const retry = fakeManager(null);
  const managers = [alice, failed, retry];
  const auth = new BrowserAuth(
    config,
    'https://hub.example',
    new InMemoryWebStorage(),
    () => {},
    () => managers.shift()
  );

  await assert.rejects(
    auth.signIn('/keys', true, true, undefined, async () => {
      throw new Error('Hub unavailable');
    }),
    /Hub unavailable/
  );
  assert.equal(failed.current, null);
  assert.deepEqual(await auth.credentials(), { accessToken: 'alice' });

  await auth.signIn('/keys', true, true);

  assert.deepEqual(await auth.credentials(), { accessToken: 'bob' });

  auth.close();
});

function popupWindow(t) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'window');
  const navigated = deferred();
  const popup = {
    closed: false,
    focus() {},
    close() {
      popup.closed = true;
    },
    location: {
      replace(url) {
        navigated.resolve(url);
      }
    }
  };
  const events = new EventTarget();

  Object.defineProperty(globalThis, 'window', {
    configurable: true,
    value: {
      location: { origin: 'https://hub.example' },
      outerWidth: 1200,
      outerHeight: 900,
      screenX: 0,
      screenY: 0,
      open() {
        return popup;
      },
      addEventListener: events.addEventListener.bind(events),
      removeEventListener: events.removeEventListener.bind(events)
    }
  });
  t.after(() => {
    popup.close();

    if (previous) Object.defineProperty(globalThis, 'window', previous);
    else delete globalThis.window;
  });

  return { popup, navigated: navigated.promise };
}

test(
  'the installed OIDC popup navigator rejects a user-closed window instead of waiting forever',
  { timeout: 3000 },
  async (t) => {
    const { popup, navigated } = popupWindow(t);
    const auth = new BrowserAuth(config, 'https://hub.example', new InMemoryWebStorage(), () => {});

    t.after(() => auth.close());

    const attempt = auth.signIn('/keys', true);

    await navigated;

    popup.close();

    await assert.rejects(attempt, { name: 'AbortError' });
  }
);

test('cancel reaches the installed OIDC navigator and closes its pending popup', { timeout: 3000 }, async (t) => {
  const { popup, navigated } = popupWindow(t);
  const auth = new BrowserAuth(config, 'https://hub.example', new InMemoryWebStorage(), () => {});

  t.after(() => auth.close());

  const controller = new AbortController();
  const attempt = auth.signIn('/keys', true, false, controller.signal);

  await navigated;

  controller.abort();

  await assert.rejects(attempt);
  assert.equal(popup.closed, true);
});
