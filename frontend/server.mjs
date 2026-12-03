import { createServer, request as httpRequest } from 'node:http';
import { randomBytes } from 'node:crypto';
import { once } from 'node:events';
import { createServer as createHttpsServer, request as httpsRequest } from 'node:https';
import { readFile, realpath } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { backendOrigin, isWorkerAsset, OPERATION_ICON_FILES, securityHeaders } from './config/security.mjs';

const DEFAULT_DIST = fileURLToPath(new URL('./dist', import.meta.url));
const BODY_LIMIT = 12 * 1024 * 1024;
const MAX_PATH_LENGTH = 8192;
const LOOPBACK = '127.0.0.1';
const TLS_RELOAD_PERIOD = 30_000;

const REQUEST_HEADERS = ['accept', 'authorization', 'content-type', 'idempotency-key', 'if-match', 'last-event-id'];
const RESPONSE_HEADERS = ['etag', 'warning', 'retry-after', 'x-hub-session', 'x-expires-at', 'x-op-id', 'x-op-hash64'];

const READ_METHODS = new Set(['GET', 'HEAD']);
const WRITE_METHODS = new Set(['POST', 'PUT']);
const BEARER = /^Bearer [^\s]+$/i;

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.txt': 'text/plain; charset=utf-8'
};

const PUBLIC_FILES = new Set([
  '/index.html',
  '/appearance.js',
  '/tkeeper-logo.svg',
  '/licenses/lucide.txt',
  '/licenses/antlr4.txt',
  '/licenses/runtime.txt',
  ...OPERATION_ICON_FILES.map((file) => '/' + file)
]);

const ASSET_PATH = /^\/assets\/[a-zA-Z0-9_.-]+\.(js|css)$/;
const APP_PATH =
  /^\/(?:(?:keys|identity-keys)(?:\/[a-z0-9]+(?:-[a-z0-9]+)*(?::[a-z0-9]+(?:-[a-z0-9]+)*)?(?:\/authorities\/[a-z0-9]+(?:[-_:/][a-z0-9]+)*)?)?|operations(?:\/[A-Za-z0-9_.-]{1,128})?|(?:policies|authorities)(?:\/[a-z0-9]+(?:[-_:/][a-z0-9]+)*)?|signing|approvers|inventory|audit|system|invite|auth\/(?:callback|popup|signed-out))\/?$/;

export function createFrontendServer({
  backend = 'http://127.0.0.1:8080',
  dist = DEFAULT_DIST,
  publicOrigin = '',
  issuer = '',
  tls
} = {}) {
  const target = new URL(backendOrigin(backend));
  const external = publicOrigin ? new URL(backendOrigin(publicOrigin)) : null;
  const root = resolve(dist);

  const handler = (req, res) => {
    const styleNonce = randomBytes(16).toString('base64');
    const worker = isWorkerAsset((req.url ?? '').split('?')[0]);

    for (const [name, value] of Object.entries(securityHeaders(false, issuer, styleNonce, worker))) {
      res.setHeader(name, value);
    }

    void handle(req, res, styleNonce).catch(() => upstreamUnavailable(req, res));
  };
  const server = tls ? createHttpsServer(tls, handler) : createServer(handler);

  server.requestTimeout = 60_000;
  server.headersTimeout = 15_000;
  server.keepAliveTimeout = 5000;

  async function handle(req, res, styleNonce) {
    const hosts = [
      `127.0.0.1:${req.socket.localPort}`,
      `localhost:${req.socket.localPort}`,
      `[::1]:${req.socket.localPort}`,
      ...(external ? [external.host] : [])
    ];

    if (!hosts.includes(req.headers.host)) return reply(res, 403, 'INVALID_HOST');

    const absolutePath = req.url?.startsWith('/') && !req.url.startsWith('//');

    if (!absolutePath || req.url.length > MAX_PATH_LENGTH) {
      return reply(res, 400, 'INVALID_PATH');
    }

    const origin = req.headers.origin;
    const protocol = req.socket.encrypted ? 'https' : 'http';
    const expectedOrigin = external?.host === req.headers.host ? external.origin : `${protocol}://${req.headers.host}`;

    if (origin && origin !== expectedOrigin && origin !== external?.origin) return reply(res, 403, 'INVALID_ORIGIN');

    const reads = READ_METHODS.has(req.method);
    const writes = WRITE_METHODS.has(req.method);

    if (!reads && !writes) return reply(res, 405, 'METHOD_NOT_ALLOWED');

    const url = new URL(req.url, expectedOrigin);

    if (url.pathname.startsWith('/v1/') || url.pathname === '/auth/config') {
      if (url.pathname === '/auth/config' && req.method !== 'GET') return reply(res, 405, 'METHOD_NOT_ALLOWED');

      if (req.headers['sec-fetch-site'] === 'cross-site') return reply(res, 403, 'INVALID_ORIGIN');

      if (writes && !origin && !BEARER.test(req.headers.authorization ?? '')) {
        return reply(res, 403, 'ORIGIN_REQUIRED');
      }

      const body = await requestBody(req, res);

      if (body === null) return;

      return proxy(req, res, target, url.pathname + url.search, body);
    }

    if (!reads) return reply(res, 405, 'METHOD_NOT_ALLOWED');

    return serveFile(req, res, root, url.pathname, styleNonce);
  }

  return server;
}

async function serveFile(req, res, root, pathname, styleNonce) {
  let path;

  try {
    path = decodeURIComponent(pathname);
  } catch {
    return reply(res, 400, 'INVALID_PATH');
  }

  const app = path === '/' || APP_PATH.test(path);
  const publicFile = PUBLIC_FILES.has(path) || ASSET_PATH.test(path);

  if (!app && !publicFile) return reply(res, 404, 'NOT_FOUND');

  const file = resolve(root, app ? 'index.html' : path.slice(1));

  try {
    const actual = await realpath(file);
    const actualRoot = await realpath(root);

    if (!actual.startsWith(actualRoot + sep)) return reply(res, 404, 'NOT_FOUND');

    const extension = extname(actual);
    let contents = await readFile(actual);

    if (extension === '.html') {
      contents = Buffer.from(
        contents.toString('utf8').replace('<head>', `<head><meta name="csp-nonce" content="${styleNonce}">`)
      );
    }

    res.setHeader('Content-Type', MIME_TYPES[extension] ?? 'application/octet-stream');
    res.setHeader('Content-Length', contents.byteLength);
    res.writeHead(200);
    res.end(req.method === 'HEAD' ? undefined : contents);
  } catch {
    reply(res, 404, 'NOT_FOUND');
  }
}

async function requestBody(req, res) {
  const chunks = [];
  let size = 0;

  for await (const chunk of req.iterator({ destroyOnReturn: false })) {
    size += chunk.byteLength;

    if (size > BODY_LIMIT) {
      reply(res, 413, 'REQUEST_TOO_LARGE');
      req.resume();

      return null;
    }

    chunks.push(chunk);
  }

  if (size && READ_METHODS.has(req.method)) {
    reply(res, 400, 'UNEXPECTED_BODY');

    return null;
  }

  return Buffer.concat(chunks, size);
}

function proxy(req, res, target, path, body) {
  const headers = Object.create(null);

  for (const name of REQUEST_HEADERS) {
    if (req.headers[name] !== undefined) headers[name] = req.headers[name];
  }

  if (body.length) headers['content-length'] = String(body.length);

  const request = target.protocol === 'https:' ? httpsRequest : httpRequest;
  const hostname = target.hostname.startsWith('[') ? target.hostname.slice(1, -1) : target.hostname;
  const upstream = request(
    { protocol: target.protocol, hostname, port: target.port, method: req.method, path, headers },
    (response) => {
      if (response.statusCode >= 300 && response.statusCode < 400) {
        response.resume();
        reply(res, 502, 'UPSTREAM_REDIRECT_REFUSED', req.method === 'GET' ? undefined : 'UNKNOWN');

        return;
      }

      for (const name of RESPONSE_HEADERS) {
        if (response.headers[name] !== undefined) res.setHeader(name, response.headers[name]);
      }

      const contentType = response.headers['content-type'] ?? '';

      res.setHeader(
        'Content-Type',
        contentType.startsWith('application/json') || contentType.startsWith('text/event-stream')
          ? contentType
          : 'application/octet-stream'
      );
      res.writeHead(response.statusCode ?? 502);
      response.on('error', () => res.destroy());
      response.pipe(res);
    }
  );

  upstream.setTimeout(req.headers.accept === 'text/event-stream' ? 65_000 : 40_000, () => upstream.destroy());
  upstream.on('error', () => upstreamUnavailable(req, res));
  res.on('close', () => upstream.destroy());
  upstream.end(body);
}

function upstreamUnavailable(req, res) {
  if (res.headersSent) {
    res.destroy();

    return;
  }

  reply(res, 502, 'UPSTREAM_UNAVAILABLE', req.method === 'GET' ? undefined : 'UNKNOWN');
}

function reply(res, status, error, outcome) {
  if (res.writableEnded) return;

  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(JSON.stringify({ error, ...(outcome ? { outcome } : {}) }));
}

export async function startFrontend({ env = process.env, dist = DEFAULT_DIST, reloadPeriod = TLS_RELOAD_PERIOD } = {}) {
  const bind = env.HUB_FRONTEND_BIND ?? LOOPBACK;
  const port = listenPort(env.PORT ?? '4173', 'PORT');
  const certFile = env.HUB_TLS_CERT_FILE;
  const keyFile = env.HUB_TLS_KEY_FILE;

  if ((!certFile && bind !== LOOPBACK) || Boolean(certFile) !== Boolean(keyFile)) {
    throw new Error('HUB_TLS_CERT_FILE and HUB_TLS_KEY_FILE are required for frontend HTTPS');
  }
  if (certFile && env.PUBLIC_ORIGIN && new URL(env.PUBLIC_ORIGIN).protocol !== 'https:') {
    throw new Error('PUBLIC_ORIGIN must use HTTPS when frontend TLS is configured');
  }

  await readFile(resolve(dist, 'index.html'));

  const loadTls = async () => {
    const [cert, key] = await Promise.all([readFile(certFile), readFile(keyFile)]);

    return { cert, key };
  };
  const tls = certFile ? await loadTls() : null;
  const options = { backend: env.HUB_BACKEND_URL, dist, issuer: env.HUB_OIDC_TOKEN_ISSUER || env.HUB_OIDC_ISSUER };
  const https = tls ? createFrontendServer({ ...options, publicOrigin: env.PUBLIC_ORIGIN, tls }) : null;
  const evaluation = createFrontendServer(options);
  const evaluationPort = listenPort(env.HUB_FRONTEND_EVALUATION_PORT ?? String(https ? 4174 : port), 'HUB_FRONTEND_EVALUATION_PORT');

  try {
    if (https) await listen(https, port, bind);

    await listen(evaluation, evaluationPort, LOOPBACK);
  } catch (failure) {
    https?.close();

    throw failure;
  }

  if (https) reloadTls(https, loadTls, tls, reloadPeriod);

  return { https, evaluation };
}

function reloadTls(server, load, current, period) {
  let timer = setTimeout(reload, period).unref();
  let closed = false;

  server.once('close', () => {
    closed = true;
    clearTimeout(timer);
  });

  async function reload() {
    try {
      const next = await load();

      if (!closed && (!current.cert.equals(next.cert) || !current.key.equals(next.key))) {
        server.setSecureContext(next);
        current = next;
      }
    } catch (failure) {
      console.warn('Frontend TLS reload failed. Keeping the current certificate.', failure.message);
    } finally {
      if (!closed) timer = setTimeout(reload, period).unref();
    }
  }
}

async function listen(server, port, hostname) {
  server.listen(port, hostname);

  await once(server, 'listening');
}

function listenPort(value, name) {
  if (!/^\d+$/.test(value) || Number(value) > 65535) throw new Error(`${name} must be a port number`);

  return Number(value);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { https, evaluation } = await startFrontend();

  for (const [protocol, server] of [['HTTPS', https], ['evaluation HTTP', evaluation]]) {
    if (!server) continue;

    const { address, port } = server.address();
    process.stdout.write(`TKeeper Hub frontend ${protocol} listens on ${address}:${port}\n`);
  }
}
