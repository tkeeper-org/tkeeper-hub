import type { VerdictValueType } from './verdict-catalog.ts';

export interface PolicyEffectField {
  name: string;
  label: string;
  type: VerdictValueType;
  unit?: string;
}
export interface PolicyEffectType {
  type: string;
  label: string;
  fields: PolicyEffectField[];
  unit?: string;
}
export type PolicyFunctionWidget =
  | 'value'
  | 'effect-type'
  | 'effect-types'
  | 'effect-field'
  | 'effect-criteria'
  | 'identity'
  | 'identities'
  | 'constraints'
  | 'currency'
  | 'algorithm'
  | 'timezone'
  | 'presence'
  | 'binding'
  | 'predicate'
  | 'projection';
export interface PolicyFunctionArgumentForm {
  label: string;
  widget: PolicyFunctionWidget;
  type: VerdictValueType;
  allowedTypes?: VerdictValueType[];
  allowedListItems?: VerdictValueType[];
  placeholder?: string;
  note?: string;
  group?: 'merchants' | 'methods';
}
export interface PolicyFunctionForm {
  family: string;
  receiverLabel?: string;
  arguments: PolicyFunctionArgumentForm[];
}

export interface PolicyFunctionContract extends PolicyFunctionForm {
  signature: string;
}
