import type { JsonObject } from './hub.ts';
import type { VerdictFunction, VerdictValueType } from './verdict-catalog.ts';

export interface PolicyConditionComposerProps {
  document: JsonObject;
  initial?: string;
  onSave: (expression: string) => void;
  onCancel: () => void;
}

export interface PolicyValueProps {
  value: PolicyValueChoice;
  fields: PolicyValueField[];
  functions: VerdictFunction[];
  onChange: (value: PolicyValueChoice) => void;
  depth: number;
}

export interface PolicyFunctionArgumentsProps extends PolicyValueProps {
  document?: JsonObject;
}

export interface PolicyValueChoice {
  mode: 'field' | 'literal' | 'function' | 'expression';
  value: string;
  literalType?: VerdictValueType;
  itemType?: VerdictValueType;
  items?: PolicyValueChoice[];
  functionId?: string;
  arguments?: PolicyValueChoice[];
  receiver?: PolicyValueChoice;
  entries?: Array<{ key: string; value: PolicyValueChoice }>;
}

export interface PolicyConditionChoice {
  kind: 'comparison' | 'function' | 'expression';
  left: PolicyValueChoice;
  operator: 'eq' | 'ne' | 'lt' | 'lte' | 'gt' | 'gte';
  right: PolicyValueChoice;
  negate: boolean;
}

export interface PolicyValueField {
  path: string;
  label: string;
  type: VerdictValueType;
  description?: string;
  optional?: boolean;
  items?: VerdictValueType;
}
export interface PolicyValueEdit {
  label: string;
  value: PolicyValueChoice;
  expected: VerdictValueType;
  depth: number;
  allowedTypes?: VerdictValueType[];
  allowedListItems?: VerdictValueType[];
  onSave: (value: PolicyValueChoice) => void;
}
export interface NativeRuleLocation {
  outcome: 'allow' | 'deny';
  index: number;
}
export interface NativeRuleDraft {
  original: JsonObject;
  id: string;
  mode: 'disabled' | 'conditions' | 'always';
  where: string[];
  unless: string[];
  approvers: string[];
  threshold: string;
}
