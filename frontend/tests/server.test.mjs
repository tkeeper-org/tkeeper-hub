import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createServer, request } from 'node:http';
import { request as httpsRequest } from 'node:https';
import { mkdtemp, mkdir, readFile, rename, writeFile, rm, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { once } from 'node:events';
import { setTimeout as delay } from 'node:timers/promises';
import { createFrontendServer, startFrontend } from '../server.mjs';
import { backendOrigin } from '../config/security.mjs';

async function listen(server) {
  server.listen(0, '127.0.0.1');

  await once(server, 'listening');

  return `http://127.0.0.1:${server.address().port}`;
}

function raw(url, path, headers = {}) {
  return new Promise((resolve, reject) => {
    const req = request(url + path, { headers }, (res) => {
      let body = '';

      res.on('data', (chunk) => (body += chunk));
      res.on('end', () => resolve({ status: res.statusCode, body }));
    });

    req.on('error', reject);
    req.end();
  });
}

test('backend origin rejects external cleartext, paths, credentials and query strings', () => {
  for (const value of [
    'http://keeper.example',
    'https://user:password@keeper.example',
    'https://keeper.example/v1',
    'https://keeper.example/?token=test'
  ])
    assert.throws(() => backendOrigin(value));

  assert.equal(backendOrigin('https://keeper.example'), 'https://keeper.example');
  assert.equal(backendOrigin('http://127.0.0.1:8080'), 'http://127.0.0.1:8080');
});

test('frontend HTTPS reloads PEM and evaluation HTTP accepts only local requests', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'tkeeper-frontend-tls-'));
  const active = join(directory, 'active');
  const original = await makeIdentity(directory, 'original', 1);
  const next = await makeIdentity(directory, 'next', 2);
  const origin = 'https://hub.example';
  const issuer = 'https://sso.example/issuer';

  t.after(() => rm(directory, { recursive: true, force: true }));
  await writeFile(join(directory, 'index.html'), '<html><head></head><body>Frontend</body></html>');
  await symlink(original, active);

  const { https, evaluation } = await startFrontend({
    dist: directory,
    reloadPeriod: 20,
    env: {
      PORT: '0',
      HUB_FRONTEND_BIND: '0.0.0.0',
      HUB_FRONTEND_EVALUATION_PORT: '0',
      HUB_TLS_CERT_FILE: join(active, 'tls.crt'),
      HUB_TLS_KEY_FILE: join(active, 'tls.key'),
      PUBLIC_ORIGIN: origin,
      HUB_OIDC_ISSUER: 'https://internal.example/discovery',
      HUB_OIDC_TOKEN_ISSUER: issuer
    }
  });

  t.after(() => Promise.all([https, evaluation].map((server) => new Promise((resolve) => server.close(resolve)))));

  const ca = await Promise.all([original, next].map((path) => readFile(join(path, 'tls.crt'))));
  const url = `http://127.0.0.1:${evaluation.address().port}`;
  const secure = () => tlsRequest(https.address().port, ca, { host: new URL(origin).host, origin });

  assert.equal(https.address().address, '0.0.0.0');
  assert.equal(evaluation.address().address, '127.0.0.1');
  assert.notEqual(https.address().port, evaluation.address().port);
  assert.equal((await raw(url, '/')).status, 200);
  assert.equal((await raw(url, '/', { host: new URL(origin).host })).status, 403);
  assert.equal((await raw(url, '/', { origin })).status, 403);

  const initial = await secure();

  assert.equal(initial.status, 200);
  assert.equal(initial.serial, '01');
  assert.match(initial.csp, /connect-src 'self' https:\/\/sso\.example/);
  assert.doesNotMatch(initial.csp, /internal\.example/);

  const warned = t.mock.method(console, 'warn', () => {});

  await writeFile(join(original, 'tls.key'), await readFile(join(next, 'tls.key')));
  await retryAssertion(() => assert.ok(warned.mock.callCount() > 0));
  assert.equal((await secure()).serial, '01');

  const staging = join(directory, 'staging');

  await symlink(next, staging);
  await rename(staging, active);

  await retryAssertion(async () => {
    const updated = await secure();

    assert.equal(updated.status, 200);
    assert.equal(updated.serial, '02');
  });
});

test('frontend refuses external cleartext and an incomplete TLS configuration', async () => {
  for (const env of [{ HUB_FRONTEND_BIND: '0.0.0.0' }, { HUB_TLS_CERT_FILE: 'cert.pem' }, { HUB_TLS_KEY_FILE: 'key.pem' }]) {
    await assert.rejects(startFrontend({ env }), /HUB_TLS_CERT_FILE and HUB_TLS_KEY_FILE/);
  }
});

async function makeIdentity(root, name, serial) {
  const path = join(root, name);

  await mkdir(path);
  execFileSync('openssl', ['req', '-x509', '-newkey', 'ec', '-pkeyopt', 'ec_paramgen_curve:prime256v1',
    '-nodes', '-days', '2', '-subj', `/CN=${name}`, '-addext', 'subjectAltName=IP:127.0.0.1,DNS:hub.example',
    '-set_serial', String(serial), '-keyout', join(path, 'tls.key'), '-out', join(path, 'tls.crt')],
  { stdio: 'pipe' });

  return path;
}

function tlsRequest(port, ca, headers) {
  return new Promise((resolve, reject) => {
    const req = httpsRequest({ hostname: '127.0.0.1', port, ca, headers, agent: false }, (res) => {
      const { serialNumber } = res.socket.getPeerCertificate();

      res.resume();
      res.on('end', () => resolve({ status: res.statusCode, serial: serialNumber, csp: res.headers['content-security-policy'] }));
    });

    req.on('error', reject);
    req.end();
  });
}

async function retryAssertion(check) {
  const deadline = Date.now() + 2000;

  for (;;) {
    try {
      return await check();
    } catch (failure) {
      if (Date.now() >= deadline) throw failure;

      await delay(20);
    }
  }
}

test('production server serves only build assets and isolates the upstream', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'tkeeper-frontend-'));

  const dist = join(directory, 'dist');

  await mkdir(join(dist, 'assets'), { recursive: true });
  await mkdir(join(dist, 'private'));

  const fixture = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);

  await writeFile(join(dist, 'private/fixture.png'), fixture);
  await writeFile(
    join(dist, 'index.html'),
    '<!doctype html><html lang="en"><head><title>Test</title></head><body>Test</body></html>'
  );
  await writeFile(join(dist, 'assets/app.js'), 'export const safe = true;');
  await writeFile(join(dist, 'appearance.js'), 'document.documentElement.dataset.theme = "dark";');
  await writeFile(join(directory, '.env'), 'secret-fixture');
  await symlink(join(directory, '.env'), join(dist, 'assets/leak.js'));

  let requests = [];
  const upstream = createServer(async (req, res) => {
    requests.push({ path: req.url, method: req.method, headers: req.headers });

    if (req.url === '/v1/redirect') {
      res.writeHead(307, { location: 'https://outside.invalid/', 'set-cookie': 'unsafe=1' });
      res.end();

      return;
    }
    if (req.url === '/v1/events') {
      res.writeHead(200, { 'content-type': 'text/event-stream' });
      res.end('data: {"state":"READY"}\n\n');

      return;
    }
    if (req.url === '/v1/drop') {
      req.socket.destroy();

      return;
    }

    let body = '';

    for await (const chunk of req) body += chunk;

    res.writeHead(200, {
      'content-type': 'application/json',
      'set-cookie': 'unsafe=1',
      warning: 'Native warning',
      etag: '"3"',
      'x-expires-at': '1792071000',
      'x-op-id': 'ea9dd990-8c08-46cd-b2eb-04b25c146399',
      'x-op-hash64': 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA='
    });
    res.end(JSON.stringify({ ok: true, body }));
  });

  const upstreamUrl = await listen(upstream);

  const server = createFrontendServer({ backend: upstreamUrl, dist });

  const base = await listen(server);

  t.after(async () => {
    server.closeAllConnections();
    upstream.closeAllConnections();

    await Promise.all([
      new Promise((resolve) => server.close(resolve)),
      new Promise((resolve) => upstream.close(resolve))
    ]);
    await rm(directory, { recursive: true, force: true });
  });

  const page = await fetch(base);

  assert.equal(page.status, 200);

  const csp = page.headers.get('content-security-policy');

  assert.match(csp, /default-src 'none'/);
  assert.match(csp, /frame-ancestors 'none'/);
  assert.equal(csp.includes('unsafe-inline'), false);
  assert.equal(csp.includes('unsafe-eval'), false);
  assert.match(csp, /worker-src 'self'/);

  const nonce = /style-src 'self' 'nonce-([A-Za-z0-9+/=]+)'/.exec(csp)?.[1];

  assert.ok(nonce);

  const html = await page.text();

  assert.ok(html.includes(`<meta name="csp-nonce" content="${nonce}">`));
  assert.equal(Number(page.headers.get('content-length')), Buffer.byteLength(html));

  const anotherPage = await fetch(base + '/authorities');
  const anotherHtml = await anotherPage.text();

  const anotherNonce = /style-src 'self' 'nonce-([A-Za-z0-9+/=]+)'/.exec(
    anotherPage.headers.get('content-security-policy')
  )?.[1];

  assert.ok(anotherNonce && anotherNonce !== nonce);
  assert.ok(anotherHtml.includes(`<meta name="csp-nonce" content="${anotherNonce}">`));
  assert.equal(page.headers.get('cache-control'), 'no-store');
  assert.equal(page.headers.get('x-content-type-options'), 'nosniff');
  assert.equal(page.headers.get('referrer-policy'), 'no-referrer');

  const appearance = await fetch(base + '/appearance.js');

  assert.equal(appearance.status, 200);
  assert.match(appearance.headers.get('content-type'), /javascript/);
  assert.equal(await appearance.text(), 'document.documentElement.dataset.theme = "dark";');

  const privateAsset = await fetch(base + '/private/fixture.png');

  assert.equal(privateAsset.status, 404);

  const privateAssetHead = await fetch(base + '/private/fixture.png', { method: 'HEAD' });

  assert.equal(privateAssetHead.status, 404);
  assert.equal((await privateAssetHead.arrayBuffer()).byteLength, 0);
  assert.equal((await fetch(base + '/private/private.png')).status, 404);

  for (const path of ['/.env', '/server.mjs', '/package.json', '/assets/leak.js', '/%2e%2e/.env'])
    assert.equal((await fetch(base + path)).status, 404, path);

  assert.equal((await raw(base, '/', { Host: 'attacker.invalid' })).status, 403);
  assert.equal((await fetch(base + '/v1/system/me', { headers: { Origin: 'https://attacker.invalid' } })).status, 403);
  assert.equal((await fetch(base + '/v1/system/seal', { method: 'POST' })).status, 403);
  assert.equal(requests.length, 0);

  const response = await fetch(base + '/v1/operations/test/execute', {
    method: 'POST',
    headers: {
      Origin: base,
      Authorization: 'Bearer test-hub',
      'X-JWT-TOKEN': 'test-keeper',
      'X-OP-ID': 'client-supplied',
      'X-OP-HASH64': 'client-supplied',
      Cookie: 'must-not-forward=1',
      'Idempotency-Key': 'test-id',
      'Content-Type': 'application/json'
    },
    body: '{"proofs":[]}'
  });

  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, body: '{"proofs":[]}' });
  assert.equal(response.headers.get('set-cookie'), null);
  assert.equal(response.headers.get('warning'), 'Native warning');
  assert.equal(response.headers.get('etag'), '"3"');
  assert.equal(response.headers.get('x-expires-at'), '1792071000');
  assert.equal(response.headers.get('x-op-id'), 'ea9dd990-8c08-46cd-b2eb-04b25c146399');
  assert.equal(response.headers.get('x-op-hash64'), 'AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=');
  assert.equal(requests[0].headers.authorization, 'Bearer test-hub');
  assert.equal(requests[0].headers['x-jwt-token'], undefined);
  assert.equal(requests[0].headers['x-op-id'], undefined);
  assert.equal(requests[0].headers['x-op-hash64'], undefined);
  assert.equal(requests[0].headers.cookie, undefined);
  assert.equal(requests[0].headers.origin, undefined);

  const redirect = await fetch(base + '/v1/redirect', { method: 'POST', headers: { Origin: base } });

  assert.equal(redirect.status, 502);
  assert.equal(redirect.headers.get('location'), null);
  assert.equal((await redirect.json()).outcome, 'UNKNOWN');

  const events = await fetch(base + '/v1/events', { headers: { Accept: 'text/event-stream', 'Last-Event-ID': '7' } });

  assert.equal(await events.text(), 'data: {"state":"READY"}\n\n');
  assert.equal(requests.at(-1).headers['last-event-id'], '7');

  const before = requests.length;

  const dropped = await fetch(base + '/v1/drop', { method: 'POST', headers: { Origin: base } });

  assert.equal(dropped.status, 502);
  assert.equal((await dropped.json()).outcome, 'UNKNOWN');
  assert.equal(requests.length, before + 1);

  const tooLarge = await fetch(base + '/v1/keys', {
    method: 'POST',
    headers: { Origin: base },
    body: 'x'.repeat(12 * 1024 * 1024 + 1)
  });

  assert.equal(tooLarge.status, 413);
  assert.equal(requests.length, before + 1);
});

test('configured HTTPS public origin does not allow its cleartext counterpart', async (t) => {
  const server = createFrontendServer({ publicOrigin: 'https://hub.example' });

  const base = await listen(server);

  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  assert.equal((await raw(base, '/v1/system/me', { Host: 'hub.example', Origin: 'http://hub.example' })).status, 403);
});

test('SDK bearer mutations need no browser Origin while foreign browser requests remain blocked', async (t) => {
  const calls = [];
  const upstream = createServer(async (req, res) => {
    let body = '';

    for await (const chunk of req) body += chunk;

    calls.push({ method: req.method, authorization: req.headers.authorization, cookie: req.headers.cookie, body });
    res.writeHead(200, { 'content-type': 'application/json' });
    res.end('{"ok":true}');
  });
  const server = createFrontendServer({ backend: await listen(upstream) });

  const base = await listen(server);

  t.after(() => {
    server.closeAllConnections();
    upstream.closeAllConnections();
    server.close();
    upstream.close();
  });

  const source = '{"amount":100.00000000000000000001}';

  for (const method of ['POST', 'PUT']) {
    const response = await fetch(base + '/v1/policies/validate', {
      method,
      headers: { Authorization: 'Bearer sdk-token', 'Content-Type': 'application/json', Cookie: 'ignored=1' },
      body: source
    });

    assert.equal(response.status, 200);
    assert.deepEqual(calls.at(-1), { method, authorization: 'Bearer sdk-token', cookie: undefined, body: source });
  }

  for (const headers of [
    { Authorization: 'Bearer sdk-token', Origin: 'https://attacker.invalid' },
    { Authorization: 'Bearer sdk-token', Origin: 'null' },
    { Authorization: 'Bearer sdk-token', 'Sec-Fetch-Site': 'cross-site' },
    { Cookie: 'session=some-token' },
    { Authorization: 'Basic abc' },
    { Authorization: 'Bearer token with spaces' },
    {}
  ])
    assert.equal((await fetch(base + '/v1/policies/validate', { method: 'POST', headers })).status, 403);

  assert.equal(calls.length, 2);
});

test('normal routes and SSO callback serve the application; config is public read-only and tokens remain headers only', async (t) => {
  const directory = await mkdtemp(join(tmpdir(), 'tkeeper-routes-'));
  await writeFile(join(directory, 'index.html'), '<!doctype html><title>Hub</title>');

  const calls = [];
  const upstream = createServer((req, res) => {
    calls.push({ path: req.url, headers: req.headers });
    res.writeHead(req.url === '/v1/session' ? 401 : 200, {
      'Content-Type': 'application/json',
      'X-Hub-Session': 'required',
      'Set-Cookie': 'forbidden=1'
    });
    res.end('{}');
  });

  const backend = await listen(upstream);

  const server = createFrontendServer({ backend, dist: directory, issuer: 'https://sso.example/realms/keeper' });

  const base = await listen(server);

  t.after(async () => {
    server.closeAllConnections();
    upstream.closeAllConnections();

    await Promise.all([
      new Promise((resolve) => server.close(resolve)),
      new Promise((resolve) => upstream.close(resolve))
    ]);
    await rm(directory, { recursive: true, force: true });
  });

  for (const path of [
    '/keys',
    '/identity-keys/treasury%3Asigning',
    '/authorities/team%2Fpayment',
    '/identity-keys/treasury%3Asigning/authorities/team%2Fpayment',
    '/operations/op-1',
    '/invite',
    '/approvers',
    '/auth/callback?code=one-use-code&state=state',
    '/auth/popup',
    '/auth/signed-out'
  ]) {
    const response = await fetch(base + path);

    assert.equal(response.status, 200, path);
    assert.match(response.headers.get('content-type'), /text\/html/);
    assert.match(response.headers.get('content-security-policy'), /connect-src 'self' https:\/\/sso.example/);
    assert.match(await response.text(), /<title>Hub/);
  }

  assert.equal(calls.length, 0);
  assert.equal((await fetch(base + '/unknown')).status, 404);
  assert.equal((await fetch(base + '/unknown?mode=preview')).status, 404);
  assert.equal((await fetch(base + '/private/private')).status, 404);

  const config = await fetch(base + '/auth/config', { headers: { Cookie: 'no-session=1' } });

  assert.equal(config.status, 200);
  assert.equal(config.headers.get('set-cookie'), null);
  assert.equal(calls[0].headers.cookie, undefined);
  assert.equal((await fetch(base + '/auth/config', { method: 'POST', headers: { Origin: base } })).status, 405);
  assert.equal((await fetch(base + '/auth/login')).status, 404);

  const expired = await fetch(base + '/v1/session');

  assert.equal(expired.status, 401);
  assert.equal(expired.headers.get('x-hub-session'), 'required');
});
