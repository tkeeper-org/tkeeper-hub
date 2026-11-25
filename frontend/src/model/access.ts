import type { Page } from './hub.ts';
import type { KeeperCluster } from './system.ts';

export interface RuntimeAccess {
  pages: Partial<Record<Page, boolean>>;
  actions: Record<string, boolean>;
  features: string[];
  authorityTypes: string[];
  builtinAuthorities: string[];
  platforms: string[];
  configurationStatus: 'CONSISTENT' | 'MISMATCH' | 'INCOMPLETE' | 'UNAVAILABLE';
  serverTime: string;
  configurationWarnings?: string[];
  cluster?: KeeperCluster;
}

export interface KeyAccess {
  canCreate: boolean;
  canImport: boolean;
  canRefresh: boolean;
  canRotate: boolean;
  canDestroy: boolean;
  canSign: boolean;
  canReadPublic: boolean;
  canVerify?: boolean;
}
