export function backendOrigin(value = 'http://127.0.0.1:8080') {
  const url = new URL(value);
  const loopback = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);

  if (
    (url.protocol !== 'https:' && !(url.protocol === 'http:' && loopback)) ||
    url.username ||
    url.password ||
    url.pathname !== '/' ||
    url.search ||
    url.hash
  ) {
    throw new Error('HUB_BACKEND_URL must be an HTTPS origin, or literal loopback HTTP');
  }

  return url.origin;
}

export function isWorkerAsset(path) {
  try {
    return /^\/assets\/[a-zA-Z0-9_.-]+\.worker\.js$/.test(decodeURIComponent(path));
  } catch {
    return false;
  }
}

export function securityHeaders(development = false, issuer = '', styleNonce = '', worker = false) {
  const authOrigin = issuer ? backendOrigin(new URL(issuer).origin) : '';

  return {
    'Content-Security-Policy': [
      "default-src 'none'",
      "script-src 'self'",
      `style-src 'self'${styleNonce ? ` 'nonce-${styleNonce}'` : ''}${development ? " 'unsafe-inline'" : ''}`,
      `worker-src '${worker ? 'none' : 'self'}'`,
      "img-src 'self'",
      "font-src 'self'",
      worker
        ? "connect-src 'none'"
        : `connect-src 'self'${authOrigin ? ' ' + authOrigin : ''}${development ? ' ws://127.0.0.1:5173 ws://localhost:5173' : ''}`,
      "base-uri 'none'",
      "object-src 'none'",
      "frame-ancestors 'none'",
      "form-action 'self'"
    ].join('; '),
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
    'Cache-Control': 'no-store'
  };
}
export const OPERATION_ICON_FILES = ['bitcoin', 'evm', 'google', 'mastercard', 'solana', 'stellar', 'tron', 'xrp']
  .map((name) => `operation-icons/${name}.svg`);
