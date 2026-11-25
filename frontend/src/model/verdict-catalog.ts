import type { JsonObject } from './hub.ts';

export type VerdictValueType =
  | 'string'
  | 'bool'
  | 'int'
  | 'uint'
  | 'double'
  | 'bigint'
  | 'decimal'
  | 'time'
  | 'duration'
  | 'bytes'
  | 'object'
  | 'list'
  | 'type'
  | 'any'
  | 'expression';
export type ArgumentTuple = [name: string, type: VerdictValueType, example: string, items?: VerdictValueType];
export type FieldTuple = [
  path: string,
  type: VerdictValueType,
  label: string,
  description: string,
  optional?: boolean,
  items?: VerdictValueType
];

export interface VerdictFunctionArgument {
  name: string;
  type: VerdictValueType;
  items?: VerdictValueType;
  example?: string;
  description?: string;
}

export interface VerdictFunction {
  id: string;
  name: string;
  label: string;
  description: string;
  category: string;
  arguments: VerdictFunctionArgument[];
  returns: VerdictValueType;
  receiver?: string;
  receiverType?: VerdictValueType;
  authorityTypes?: string[];
  example: string;
  source: string;
}

export interface VerdictField {
  path: string;
  label: string;
  type: VerdictValueType;
  description: string;
  optional?: boolean;
  items?: VerdictValueType;
  source: string;
}

export interface VerdictAuthorityType {
  id: string;
  label: string;
  description: string;
  source: string;
  starter?: JsonObject;
}

export interface VerdictCatalog {
  fields: VerdictField[];
  functions: VerdictFunction[];
}
