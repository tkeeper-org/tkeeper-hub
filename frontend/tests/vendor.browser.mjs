import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { once } from 'node:events';
import { cp, mkdtemp, readFile, readdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createFrontendServer } from '../server.mjs';
import { browser } from './support/browser.mjs';

async function listen(t, server) {
  server.listen(0, '127.0.0.1');

  await once(server, 'listening');

  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  return `http://localhost:${server.address().port}`;
}

test('production Operations rows keep transparent cells on touch, hover and keyboard focus', { timeout: 30_000 }, async (t) => {
  const { render } = await import('./support/render.mjs');
  const { OperationsTable } = await import('../src/component/operation/OperationsPage.tsx');
  const assets = join(process.env.HUB_BROWSER_DIST, 'assets');
  const stylesheet = (await readdir(assets)).find((name) => name.endsWith('.css'));
  const css = await readFile(join(assets, stylesheet));
  const html = render(OperationsTable, {
    items: [{
      type: 'sign', kind: 'intent:evm.7702', operationId: 'operation-1',
      state: 'SUCCEEDED', createdAt: '2026-11-24T00:00:00Z'
    }],
    onSelect() {}
  });
  const origin = await listen(t, createServer((req, res) => {
    if (req.url === '/styles.css') {
      res.setHeader('Content-Type', 'text/css');
      res.end(css);
      return;
    }
    res.setHeader('Content-Type', 'text/html; charset=utf-8');
    res.end('<!doctype html><html data-theme="dark"><meta name="viewport" content="width=device-width, initial-scale=1">' +
      '<link rel="stylesheet" href="/styles.css"><main>' + html + '</main></html>');
  }));
  const page = await (await browser(t))(origin);
  await page.until('document.readyState === "complete" && document.styleSheets.length === 1');
  await page.send('DOM.enable');
  await page.send('CSS.enable');
  const { root } = await page.send('DOM.getDocument');
  const row = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.operations-table tbody tr' });
  const link = await page.send('DOM.querySelector', { nodeId: root.nodeId, selector: '.operations-table .row-link' });

  for (const [width, mobile] of [[390, true], [1280, false]]) {
    await page.send('Emulation.setDeviceMetricsOverride', { width, height: 850, deviceScaleFactor: 1, mobile });
    await page.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
    await page.send('CSS.forcePseudoState', { nodeId: row.nodeId, forcedPseudoClasses: ['hover'] });
    await page.send('CSS.forcePseudoState', { nodeId: link.nodeId, forcedPseudoClasses: ['hover', 'focus-visible'] });

    const styles = await page.evaluate(`(() => {
      const row = document.querySelector('.operations-table tbody tr');
      const link = row.querySelector('.row-link');
      return {
        backgrounds: [row, ...row.cells].map((item) => getComputedStyle(item).backgroundColor),
        outline: getComputedStyle(link).outlineStyle
      };
    })()`);
    assert.deepEqual(styles.backgrounds, Array(5).fill('rgba(0, 0, 0, 0)'));
    assert.equal(styles.outline, 'solid');
  }
});

test(
  'production runtime renders, parses and redirects to OIDC under CSP and lockdown',
  { timeout: 30_000 },
  async (t) => {
    const dist = await mkdtemp(join(tmpdir(), 'hub-browser-dist-'));
    t.after(() => rm(dist, { recursive: true, force: true }));
    await cp(process.env.HUB_BROWSER_DIST ?? new URL('../dist/', import.meta.url), dist, { recursive: true });

    let authorizations = 0;

    const issuer = await listen(
      t,
      createServer((req, res) => {
        res.setHeader('Content-Type', 'application/json');

        if (req.url.startsWith('/authorize?')) authorizations++;
        if (req.url === '/auth/config')
          res.end(
            JSON.stringify({
              issuer,
              clientId: 'hub',
              audience: 'hub',
              scopes: ['openid'],
              authorizationEndpoint: issuer + '/authorize',
              tokenEndpoint: issuer + '/token',
              jwksUri: issuer + '/keys'
            })
          );
        else {
          res.statusCode = 401;
          res.end('{}');
        }
      })
    );
    const origin = await listen(
      t,
      createFrontendServer({ backend: issuer, issuer, dist })
    );
    const open = await browser(t);
    const page = await open(origin + '/auth/signed-out');
    await page.until('!!document.querySelector("button") && !!globalThis.__hubVendor');

    assert.deepEqual(
      await page.evaluate(`(() => {
    const vendor = globalThis.__hubVendor;
    const parsed = vendor.yaml.parseDocument(${JSON.stringify('recipient: alice\namount: 12')}).toJS();
    const stream = new vendor.antlr4.CharStream('sample');
    const node = vendor.preact.h('button', { type: 'button' }, 'Protected render');
    const container = document.createElement('div'); vendor.preact.render(node, container);
    return { parsed, stream: stream.toString(), rendered: container.textContent, frozen: Object.isFrozen(Array.prototype) };
  })()`),
      { parsed: { recipient: 'alice', amount: 12 }, stream: 'sample', rendered: 'Protected render', frozen: true }
    );

    const result = await page.evaluate(
      `(async () => {
    const { UserManager, InMemoryWebStorage, WebStorageStateStore } = globalThis.__hubVendor.oidc;
    const manager = new UserManager({ authority: ${JSON.stringify(issuer)}, client_id: 'hub', redirect_uri: location.origin + '/auth/callback', popup_redirect_uri: location.origin + '/auth/popup',
      response_type: 'code', scope: 'openid', metadata: { issuer: ${JSON.stringify(issuer)}, authorization_endpoint: ${JSON.stringify(issuer + '/authorize')}, token_endpoint: ${JSON.stringify(issuer + '/token')}, jwks_uri: ${JSON.stringify(issuer + '/keys')} },
      userStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }), stateStore: new WebStorageStateStore({ store: new InMemoryWebStorage() }),
      monitorSession: false, automaticSilentRenew: false, loadUserInfo: false, disablePKCE: false });
    await manager._redirectNavigator.prepare({});
    const request = await manager._client.createSigninRequest({ nonce: 'browser-fixture' });
    const url = new URL(request.url); manager.stopSilentRenew();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2000);
    let popupError;
    try { await manager.signinPopup({ popupSignal: controller.signal, popupAbortOnClose: true }); }
    catch (failure) { popupError = failure.message; }
    finally { clearTimeout(timer); }
    return { method: url.searchParams.get('code_challenge_method'), nonce: url.searchParams.get('nonce'), challenge: url.searchParams.get('code_challenge'), popupError };
  })()`,
      { userGesture: true }
    );

    assert.equal(result.method, 'S256');
    assert.equal(result.nonce, 'browser-fixture');
    assert.ok(result.challenge);
    assert.match(result.popupError, /abort/i);
    assert.equal(authorizations, 1, 'The OIDC popup must reach the configured issuer before cancellation.');
    assert.equal(
      page.events.some((event) => event.method === 'Runtime.exceptionThrown'),
      false
    );

    const requests = page.events
      .filter((event) => event.method === 'Network.requestWillBeSent')
      .map((event) => event.params.request.url);

    assert.ok(requests.every((url) => new URL(url).origin === origin || new URL(url).origin === issuer));

    const assets = join(dist, 'assets');
    const worker = (await readdir(assets)).find((name) => /^worker-.*\.worker\.js$/.test(name));

    assert.ok(worker, 'The Edict worker must be emitted.');

    const analysis = await page.evaluate(`new Promise((resolve, reject) => {
    const worker = new Worker(${JSON.stringify('/assets/' + worker)}, { type: 'classic' });
    const timer = setTimeout(() => { worker.terminate(); reject(new Error('Worker timed out')); }, 5000);
    worker.onmessage = event => { clearTimeout(timer); worker.terminate(); resolve({ id: event.data.analysis.document?.id, issues: event.data.analysis.issues }); };
    worker.onerror = event => { clearTimeout(timer); worker.terminate(); reject(new Error(event.message)); };
    worker.postMessage({ source: ${JSON.stringify('authority "worker-fixture" {\nintent custom\nversion "1"\ninput request: Record\npolicy "p" {\ndefault deny\n}\n}')}, revision: 1 });
  })`);

    assert.equal(analysis.id, 'worker-fixture');

    const auditWorker = (await readdir(assets)).find((name) => /^AuditParser\.worker-.*\.worker\.js$/.test(name));
    assert.ok(auditWorker, 'The Audit worker must be emitted.');

    const auditLine = '{"event":{"phase":"END","formatVersion":6,"id":"end","requestId":"request",' +
      '"peerId":1,"timestamp":0,"outcome":{"statusCode":200},"context":{"metadataRevision":9007199254740993}},' +
      '"proof":{"macKeyVersion":1,"mac":"AQ=="}}';
    const audit = await page.evaluate(`new Promise((resolve, reject) => {
      const worker = new Worker(${JSON.stringify('/assets/' + auditWorker)});
      const timer = setTimeout(() => { worker.terminate(); reject(new Error('Audit worker timed out')); }, 5000);
      worker.onmessage = event => { clearTimeout(timer); worker.terminate(); resolve(event.data); };
      worker.onerror = event => { clearTimeout(timer); worker.terminate(); reject(new Error(event.message)); };
      worker.postMessage({ input: ${JSON.stringify(auditLine)} });
    })`);

    assert.equal(audit.records?.[0]?.requestId, 'request', audit.error);
    assert.equal(audit.records[0].line, auditLine);

    await writeFile(
      join(assets, 'network-probe.worker.js'),
      `self.onmessage = () => fetch('/auth/config').then(() => postMessage(false), () => postMessage(true));`
    );
    const blocked = await page.evaluate(`new Promise((resolve, reject) => {
      const worker = new Worker('/assets/network-probe.worker.js');
      const timer = setTimeout(() => { worker.terminate(); reject(new Error('Network probe timed out')); }, 3000);
      worker.onmessage = event => { clearTimeout(timer); worker.terminate(); resolve(event.data); };
      worker.onerror = event => { clearTimeout(timer); worker.terminate(); reject(new Error(event.message)); };
      worker.postMessage('probe');
    })`);

    assert.equal(blocked, true, 'Worker CSP must block even same-origin requests.');

    await page.until(
      'Array.from(document.querySelectorAll("button")).some(button => button.textContent === "Sign in")'
    );
    await page.evaluate(
      'Array.from(document.querySelectorAll("button")).find(button => button.textContent === "Sign in").click()'
    );
    await page.until(`location.origin === ${JSON.stringify(issuer)}`);

    const authorization = new URL(await page.evaluate('location.href'));

    assert.equal(authorization.pathname, '/authorize');
    assert.equal(authorization.searchParams.get('response_type'), 'code');
    assert.equal(authorization.searchParams.get('code_challenge_method'), 'S256');
    assert.equal(authorization.searchParams.get('redirect_uri'), origin + '/auth/callback');
  }
);

test(
  'a dependency activated after load cannot use DOM, storage, network, prototypes or privileged imports',
  { timeout: 30_000 },
  async (t) => {
    if (!process.env.HUB_BROWSER_PROBE) throw new Error('Run npm run build to prepare the security probe.');

    const code = await readFile(process.env.HUB_BROWSER_PROBE);

    let leaks = 0;

    const origin = await listen(
      t,
      createServer((req, res) => {
        res.setHeader('Content-Security-Policy', "default-src 'none'; script-src 'self'; connect-src 'self'");

        if (req.url === '/probe.js') {
          res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
          res.end(code);
        } else if (req.url === '/unexpected') {
          leaks++;
          res.end('unexpected');
        } else {
          res.setHeader('Content-Type', 'text/html; charset=utf-8');
          res.end('<!doctype html><script src="/probe.js"></script>');
        }
      })
    );
    const open = await browser(t);
    const page = await open(origin);
    await page.until('typeof globalThis.__hubProbe?.probe === "function"');
    await page.evaluate('localStorage.setItem("credential", "fixture-secret")');

    assert.equal(await page.evaluate('globalThis.__hubProbe.probe("safe")'), 'safe');

    for (const action of [
      'dom',
      'storage',
      'network',
      'global',
      'websocket',
      'credential',
      'prototype',
      'constructor',
      'import'
    ]) {
      const blocked = await page.evaluate(
        `(async () => { try { await globalThis.__hubProbe.probe(${JSON.stringify(action)}); return false; } catch { return true; } })()`
      );

      assert.equal(blocked, true, 'Forbidden capability: ' + action);
    }

    assert.equal(await page.evaluate('Object.prototype.infected === undefined'), true);
    assert.equal(leaks, 0);
  }
);
