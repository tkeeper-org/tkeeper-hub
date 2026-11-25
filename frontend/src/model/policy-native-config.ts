import type { JsonObject } from './hub.ts';

export type NativeConfigGroup = 'contracts' | 'merchants' | 'methods';

export interface NativeConfigEntry {
  uid: string;
  alias: string;
  source: string;
  advanced: boolean;
}

export interface NativeConfigCollection {
  shape: 'list' | 'object';
  entries: NativeConfigEntry[];
}

export interface NativeConfigModel {
  document: JsonObject;
  type: string;
  groups: Partial<Record<NativeConfigGroup, NativeConfigCollection>>;
}

export interface NativeConfigIssue {
  group: NativeConfigGroup;
  uid?: string;
  field?: string;
  message: string;
}
