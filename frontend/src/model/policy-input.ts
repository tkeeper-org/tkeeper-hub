import type { JsonObject } from './hub.ts';

export type PolicyInputType = 'string' | 'bool' | 'int' | 'bigint' | 'decimal' | 'time' | 'bytes' | 'object' | 'list';
export interface PolicyInputNode {
  uid: string;
  name: string;
  type: PolicyInputType;
  required: boolean;
  nullable: boolean;
  original: JsonObject;
  fields: PolicyInputNode[];
  item?: PolicyInputNode;
}
export interface PolicyInputModel {
  original: JsonObject;
  fields: PolicyInputNode[];
}
