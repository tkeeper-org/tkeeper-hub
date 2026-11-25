import type { RuntimeAccess } from '../model/access.ts';

export const NO_ACCESS: RuntimeAccess = {
  pages: {},
  actions: {},
  features: [],
  authorityTypes: [],
  builtinAuthorities: [],
  platforms: [],
  configurationStatus: 'UNAVAILABLE',
  serverTime: '1970-01-01T00:00:00Z'
};
