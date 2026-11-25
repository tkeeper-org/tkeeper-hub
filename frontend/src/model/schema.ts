import type { JsonObject } from './hub.ts';

export interface SchemaField {
  path: string[];
  schema: JsonObject;
  required: boolean;
}

export type FieldValues = Record<string, string>;
