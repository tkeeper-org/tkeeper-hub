import { INVITATION_TOKEN, OPERATION_ROUTE_ID } from '../constant/route.ts';
import { KEY_ID_PATTERN, NAVIGATION } from '../constant/ui.ts';
import { POLICY_ID } from '../constant/policy.ts';
import type { Page } from '../model/hub.ts';
import type { AppRoute } from '../model/route.ts';

export function isPlainClick(event: MouseEvent): boolean {
  if (event.button !== 0 || event.metaKey) return false;

  if (event.ctrlKey || event.shiftKey) return false;

  return !event.altKey;
}

export function readRoute(location: Pick<Location, 'pathname' | 'hash'>): AppRoute {
  if (location.pathname === '/auth/callback') return { page: 'auth-callback', selected: null };
  if (location.pathname === '/auth/popup') return { page: 'auth-popup', selected: null };
  if (location.pathname === '/auth/signed-out') return { page: 'signed-out', selected: null };

  if (location.pathname === '/invite') {
    const token = location.hash.slice(1);

    return { page: 'invite', selected: INVITATION_TOKEN.test(token) ? token : null };
  }

  const path =
    location.pathname === '/' && location.hash.startsWith('#') ? '/' + location.hash.slice(1) : location.pathname;

  if (path === '/') return { page: 'operations', selected: null };

  const parts = path.split('/');
  const page =
    parts[1] === 'compliance'
      ? 'inventory'
      : parts[1] === 'identity-keys'
        ? 'keys'
        : parts[1] === 'authorities'
          ? 'policies'
          : parts[1];
  const keyId = parts[2] ? decodedId(parts[2], KEY_ID_PATTERN) : null;
  const keyDetailRoute = page === 'keys' && parts.length === 3 && keyId;

  if (keyDetailRoute) return { page, selected: keyId };

  const assignedAuthorityRoute = page === 'keys' && parts.length === 5 && parts[3] === 'authorities' && keyId;

  if (assignedAuthorityRoute) {
    const authority = decodedId(parts[4], POLICY_ID);

    if (authority && authority !== 'arbitrary') return { page: 'policies', selected: authority, keyId };
  }
  if (page === 'policies' && parts.length === 3) {
    const authority = decodedId(parts[2], POLICY_ID);

    if (authority && authority !== 'arbitrary') return { page, selected: authority };
  }

  const invitationRoute = page === 'invite' && parts.length === 3 && INVITATION_TOKEN.test(parts[2]);

  if (invitationRoute) return { page: 'invite', selected: parts[2] };

  const operationRoute = page === 'operations' && parts.length === 3 && OPERATION_ROUTE_ID.test(parts[2]);

  if (operationRoute) return { page: 'operations', selected: parts[2] };
  if (parts.length === 2 && NAVIGATION.some((item) => item.id === page)) return { page: page as Page, selected: null };

  return { page: 'not-found', selected: null };
}

export function routePath(page: Page, selected: string | null = null, keyId?: string): string {
  if (page === 'invite') return '/invite' + (selected && INVITATION_TOKEN.test(selected) ? '#' + selected : '');
  if (page === 'auth-callback') return '/auth/callback';
  if (page === 'auth-popup') return '/auth/popup';
  if (page === 'signed-out') return '/auth/signed-out';
  if (page === 'not-found') return '/not-found';

  const keyLocation = page === 'keys' && selected && validId(selected, KEY_ID_PATTERN);

  if (keyLocation) return `/identity-keys/${encodeURIComponent(selected)}`;

  const policyLocation = page === 'policies' && selected && selected !== 'arbitrary' && validId(selected, POLICY_ID);

  if (policyLocation) {
    if (keyId !== undefined)
      return validId(keyId, KEY_ID_PATTERN)
        ? `/identity-keys/${encodeURIComponent(keyId)}/authorities/${encodeURIComponent(selected)}`
        : '/not-found';

    return `/authorities/${encodeURIComponent(selected)}`;
  }

  return (
    '/' +
    (page === 'keys' ? 'identity-keys' : page === 'policies' ? 'authorities' : page) +
    (page === 'operations' && selected && OPERATION_ROUTE_ID.test(selected) ? '/' + selected : '')
  );
}

function validId(value: string, pattern: RegExp) {
  return value.length <= 255 && pattern.test(value);
}

function decodedId(value: string, pattern: RegExp): string | null {
  try {
    const decoded = decodeURIComponent(value);

    return validId(decoded, pattern) ? decoded : null;
  } catch {
    return null;
  }
}
