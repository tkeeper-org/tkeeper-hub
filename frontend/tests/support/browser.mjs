import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { setTimeout as delay } from 'node:timers/promises';

export async function browser(t) {
  const binary = [
    process.env.CHROME_BIN,
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/usr/bin/google-chrome',
    '/usr/bin/chromium',
    '/usr/bin/chromium-browser'
  ].find((path) => path && existsSync(path));

  if (!binary) throw new Error('Browser security checks require Chrome/Chromium; set CHROME_BIN to its executable.');

  const root = await mkdtemp(join(tmpdir(), 'hub-browser-security-'));
  const profile = join(root, 'profile');
  const home = join(root, 'home');

  await mkdir(profile);
  await mkdir(home);

  const child = spawn(
    binary,
    [
      '--headless=new',
      '--disable-gpu',
      '--no-first-run',
      '--no-default-browser-check',
      '--disable-background-networking',
      '--disable-component-update',
      '--disable-sync',
      '--no-proxy-server',
      '--password-store=basic',
      '--use-mock-keychain',
      '--remote-debugging-address=127.0.0.1',
      '--remote-debugging-port=0',
      '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost',
      '--user-data-dir=' + profile,
      'about:blank'
    ],
    {
      detached: true,
      stdio: ['ignore', 'ignore', 'pipe'],
      env: { PATH: process.env.PATH, HOME: home, TMPDIR: tmpdir(), LANG: 'en_US.UTF-8' }
    }
  );
  let diagnostics = '';

  child.stderr.on('data', (data) => {
    diagnostics = (diagnostics + data).slice(-4000);
  });
  child.on('error', (failure) => {
    diagnostics += failure.message;
  });
  t.after(async () => {
    try {
      process.kill(-child.pid, 'SIGTERM');
    } catch {}

    await delay(100);

    try {
      process.kill(-child.pid, 'SIGKILL');
    } catch {}

    await rm(root, { recursive: true, force: true });
  });

  let port;
  // A cold Chrome start on a busy CI runner can take well over ten seconds; tests allow 30 s in all.
  const deadline = Date.now() + 20_000;

  while (!port && Date.now() < deadline) {
    try {
      port = Number((await readFile(join(profile, 'DevToolsActivePort'), 'utf8')).split('\n')[0]);
    } catch {
      if (child.exitCode !== null || child.signalCode) break;

      await delay(50);
    }
  }

  if (!port) {
    const outcome = child.exitCode !== null || child.signalCode
      ? `exited (${child.exitCode ?? child.signalCode})`
      : 'still running after 20 s without opening DevTools';

    throw new Error(`Chrome did not start: ${outcome}\n${diagnostics}`);
  }

  return async function page(url) {
    const response = await fetch(`http://127.0.0.1:${port}/json/new?${encodeURIComponent('about:blank')}`, {
      method: 'PUT'
    });
    const target = await response.json();

    const socket = new WebSocket(target.webSocketDebuggerUrl);
    const pending = new Map();
    const events = [];
    let id = 0;

    await new Promise((resolve, reject) => {
      socket.addEventListener('open', resolve, { once: true });
      socket.addEventListener('error', reject, { once: true });
    });

    socket.addEventListener('message', (event) => {
      const value = JSON.parse(event.data);

      if (!value.id) {
        events.push(value);

        return;
      }

      const call = pending.get(value.id);

      if (!call) return;

      pending.delete(value.id);
      clearTimeout(call.timeout);

      if (value.error) call.reject(new Error(value.error.message));
      else call.resolve(value.result);
    });
    t.after(() => socket.close());

    function send(method, params = {}) {
      return new Promise((resolve, reject) => {
        const request = ++id;
        const timeout = setTimeout(() => {
          pending.delete(request);
          reject(new Error('CDP timeout: ' + method));
        }, 15_000);

        pending.set(request, { resolve, reject, timeout });
        socket.send(JSON.stringify({ id: request, method, params }));
      });
    }

    async function evaluate(expression, { userGesture = false } = {}) {
      const result = await send('Runtime.evaluate', {
        expression,
        awaitPromise: true,
        returnByValue: true,
        userGesture,
        allowUnsafeEvalBlockedByCSP: false
      });

      if (result.exceptionDetails)
        throw new Error(result.exceptionDetails.exception?.description ?? result.exceptionDetails.text);

      return result.result.value;
    }

    async function until(expression) {
      for (let attempt = 0; attempt < 150; attempt++) {
        try {
          if (await evaluate(expression)) return;
        } catch (failure) {
          if (!/Execution context was destroyed|Cannot find context with specified id/.test(failure.message))
            throw failure;
        }

        await delay(50);
      }

      throw new Error(
        'Browser condition failed: ' +
          expression +
          '\n' +
          JSON.stringify(
            events
              .filter((event) =>
                ['Runtime.exceptionThrown', 'Runtime.consoleAPICalled', 'Network.loadingFailed'].includes(event.method)
              )
              .slice(-8)
          )
      );
    }

    await send('Runtime.enable');
    await send('Network.enable');
    await send('Page.enable');
    await send('Page.navigate', { url });

    return { send, evaluate, until, events };
  };
}
