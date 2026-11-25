import type { Json, JsonObject, OperationPolicy } from './hub.ts';
import type { EdictRule } from './edict.ts';

export interface ReviewDocument {
  id: string;
  label: string;
  value: Json;
  download?: { label: string; filename: string };
}

export type PolicyChangeKind = 'added' | 'updated' | 'removed' | 'unchanged' | 'proposed';

export interface SigningPolicyChange {
  kind: PolicyChangeKind;
  before?: OperationPolicy;
  after?: OperationPolicy;
}

export interface SigningRuleChange {
  kind: Exclude<PolicyChangeKind, 'unchanged' | 'proposed'>;
  before?: EdictRule;
  after?: EdictRule;
}

export interface EvmAuthorizationDetails {
  title: string;
  amount?: { value: string; label: string };
  main: JsonObject;
  validity?: JsonObject;
  contract?: JsonObject;
}
