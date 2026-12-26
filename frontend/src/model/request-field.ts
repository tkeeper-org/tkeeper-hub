import type { Json } from './hub.ts';

export interface RequestField {
  path: string[];
  label: string;
  value: Json;
  /** The value holds Unix seconds. */
  time?: boolean;
}
