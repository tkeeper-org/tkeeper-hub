import type { Json, JsonObject } from './hub.ts';
import type { VerdictValueType } from './verdict-catalog.ts';

export interface PolicyPhrase {
  text: string;
  type: VerdictValueType | 'null';
  literal?: Json;
  numeric?: string;
  path?: string;
  properties?: Array<{ key: string; value: PolicyPhrase }>;
  notes: string[];
}

export interface ExplainedPolicyExpression {
  text: string | null;
  notes: string[];
}
export interface RegistryPolicyMeaning {
  title: string;
  type: string;
  version: string;
  summary: string;
}

export type PolicyExplainScope = Record<string, { label: string; type: VerdictValueType; schema?: JsonObject }>;
