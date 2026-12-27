import type { AuthorityDraft } from '../model/command.ts';
import type { RuntimeAccess, KeyAccess } from '../model/access.ts';
import type { Json, Page } from '../model/hub.ts';
import { NAVIGATION } from '../constant/ui.ts';
import { object } from './json.ts';
import { keeperCluster } from './system.ts';
import { hubPath } from './api-path.ts';

export function runtimeAccess(input: Json): RuntimeAccess {
  const row = object(input);
  const pages = object(row.pages);
  const actions = object(row.actions);

  for (const value of [...Object.values(pages), ...Object.values(actions)])
    if (typeof value !== 'boolean') throw new Error('Available actions could not be checked.');

  const list = (value: Json | undefined) => {
    if (!Array.isArray(value) || value.some((item) => typeof item !== 'string' || !item))
      throw new Error('Keeper modules could not be checked.');

    return [...new Set(value as string[])];
  };

  if (
    !['CONSISTENT', 'MISMATCH', 'INCOMPLETE', 'UNAVAILABLE'].includes(String(row.configurationStatus)) ||
    typeof row.serverTime !== 'string'
  )
    throw new Error('Keeper configuration could not be checked.');
  if (!Number.isFinite(Date.parse(row.serverTime))) throw new Error('Keeper configuration could not be checked.');

  return {
    pages: pages as RuntimeAccess['pages'],
    actions: actions as Record<string, boolean>,
    features: list(row.features),
    authorityTypes: list(row.authorityTypes),
    builtinAuthorities: list(row.builtinAuthorities),
    platforms: list(row.platforms),
    configurationWarnings: row.configurationWarnings === undefined ? [] : list(row.configurationWarnings),
    configurationStatus: row.configurationStatus as RuntimeAccess['configurationStatus'],
    serverTime: row.serverTime,
    ...(row.cluster ? { cluster: keeperCluster(row.cluster) } : {})
  };
}

export function keyAccess(input: Json): KeyAccess {
  const row = object(input);

  for (const key of [
    'canCreate',
    'canImport',
    'canRefresh',
    'canRotate',
    'canDestroy',
    'canSign',
    'canReadPublic',
    'canVerify'
  ])
    if (typeof row[key] !== 'boolean') throw new Error('Identity Key actions could not be checked.');

  return row as unknown as KeyAccess;
}

export function visiblePages(access: RuntimeAccess): Page[] {
  return NAVIGATION.filter((item) => access.pages[item.id] === true).map((item) => item.id);
}

export function resourceAllowed(access: RuntimeAccess, path: string): boolean {
  let route: string;

  try {
    route = new URL(hubPath(path), 'https://hub.invalid').pathname;
  } catch {
    return false;
  }

  if (route === '/v1/keys/authorities/resolve')
    return ['createKey', 'importKey', 'refreshKey', 'rotateKey'].some((action) => access.actions[action] === true);
  if (
    [
      '/v1/capabilities',
      '/v1/session',
      '/v1/keys/capabilities',
      '/v1/approvers/capabilities',
      '/v1/policies/capabilities',
      '/v1/system/peers',
      '/v1/system/config'
    ].includes(route)
  )
    return true;
  if (route === '/v1/approvers/me' || route.startsWith('/v1/operations')) return true;
  if (route === '/v1/approvers/invitations') return access.actions.listInvitations === true;
  if (route.startsWith('/v1/approvers/invitations/')) return true;
  if (route.startsWith('/v1/approvers')) return access.actions.readApprovers === true;
  if (route === '/v1/policies/simulate' || route === '/v1/policies/simulate/schema')
    return access.actions.writeAuthorities === true;
  if (route.startsWith('/v1/policies')) return access.actions.readAuthorities === true;
  if (route.startsWith('/v1/identities')) return access.actions.identityList === true;
  if (route.startsWith('/v1/compliance/inventory')) return access.actions.inventory === true;
  if (route.startsWith('/v1/expirations')) return access.actions.expiredInventory === true;
  if (route.startsWith('/v1/integrations')) return access.actions.manageIntegrations === true;
  if (route.startsWith('/v1/system/controls')) return access.actions.systemControls === true;
  if (route.startsWith('/v1/system/audit-sinks')) return access.actions.auditSinks === true;
  if (route.startsWith('/v1/system/authorization')) return access.actions.authorizationConfig === true;

  const systemAction = {
    status: 'systemStatus',
    health: 'systemStatus',
    readiness: 'systemStatus',
    ping: 'ping',
    'peer-id': 'peerId',
    capabilities: 'systemConfig',
    config: 'systemConfig',
    me: 'authorizationConfig'
  }[route.slice('/v1/system/'.length)];

  if (route.startsWith('/v1/system/')) return Boolean(systemAction && access.actions[systemAction]);
  if (route.startsWith('/v1/keys/') && route.endsWith('/public')) return access.pages.keys === true;

  return false;
}

export function checkAuthorityAvailability(rows: AuthorityDraft[], access: RuntimeAccess): void {
  if (rows.some((row) => row.id.trim() !== 'arbitrary' && (!row.type || !access.authorityTypes.includes(row.type))))
    throw new Error('Choose an authority supported by every Keeper and wait for its reference to be checked.');
  if (rows.some((row) => row.id.trim() === 'arbitrary') && !access.builtinAuthorities.includes('arbitrary'))
    throw new Error('Keeper has not confirmed that arbitrary signing is enabled. Choose a published authority.');
}
