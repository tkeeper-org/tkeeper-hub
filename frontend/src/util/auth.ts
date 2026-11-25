import { OCI_WHITESPACE_PATTERN } from '../constant/command.ts';
import { AUTH_LOOPBACK_HOSTS } from '../constant/session.ts';
import type { BrowserAuthConfig } from '../model/session.ts';
import { object, strings } from './json.ts';
import { readRoute, routePath } from './route.ts';

export function browserAuthConfig(input: unknown): BrowserAuthConfig {
  const row = object(input);

  if (typeof row.issuer !== 'string' || typeof row.clientId !== 'string') throw new Error('Sign-in is not configured.');
  if (!row.clientId || typeof row.audience !== 'string') throw new Error('Sign-in is not configured.');
  if (!row.audience) throw new Error('Sign-in is not configured.');

  const issuer = authEndpoint(row.issuer);

  const endpoint = (value: unknown): string => {
    if (typeof value !== 'string') throw new Error('Sign-in is not configured.');

    const result = authEndpoint(value);

    if (new URL(result).origin !== new URL(issuer).origin) throw new Error('Invalid sign-in endpoint.');

    return result;
  };

  const scopes = strings(row.scopes);

  if (!scopes.includes('openid') || scopes.some((scope) => !scope || OCI_WHITESPACE_PATTERN.test(scope)))
    throw new Error('Invalid sign-in scopes.');

  return {
    issuer,
    clientId: row.clientId,
    audience: row.audience,
    scopes,
    authorizationEndpoint: endpoint(row.authorizationEndpoint),
    tokenEndpoint: endpoint(row.tokenEndpoint),
    jwksUri: endpoint(row.jwksUri),
    ...(row.endSessionEndpoint ? { endSessionEndpoint: endpoint(row.endSessionEndpoint) } : {}),
    ...(row.revocationEndpoint ? { revocationEndpoint: endpoint(row.revocationEndpoint) } : {})
  };
}

export function authEndpoint(value: string): string {
  const url = new URL(value);

  if (url.protocol !== 'https:' && !(url.protocol === 'http:' && AUTH_LOOPBACK_HOSTS.includes(url.hostname)))
    throw new Error('Invalid sign-in endpoint.');
  if (url.username || url.password) throw new Error('Invalid sign-in endpoint.');
  if (url.hash || url.search) throw new Error('Invalid sign-in endpoint.');

  return value;
}

export function safeReturnRoute(value: unknown): string {
  if (typeof value !== 'string' || !value.startsWith('/')) return '/keys';
  if (value.startsWith('//')) return '/keys';

  const url = new URL(value, 'https://hub.invalid');

  if (url.origin !== 'https://hub.invalid' || url.search) return '/keys';

  const route = readRoute(url);

  if (['not-found', 'auth-callback', 'auth-popup', 'signed-out'].includes(route.page)) return '/keys';

  return routePath(route.page, route.selected, route.keyId);
}
