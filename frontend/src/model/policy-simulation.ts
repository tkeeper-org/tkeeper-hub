import type { EdictType } from './edict.ts';

export interface SimulationSchema {
  intent: string;
  fields: SimulationFields;
  methods: SimulationMethod[];
  multipleCalls: boolean;
  externalPdp: boolean;
  chainId: string | null;
}

export type SimulationFields = Record<string, EdictType>;

export interface SimulationMethod {
  id: number;
  name: string;
  signature: string;
  namespace: string;
  address: string;
  fields: SimulationFields;
}

export interface SimulationResult {
  decision: 'ALLOW' | 'DENY' | 'REQUIRES_APPROVAL';
  matches: { policyId: string; source: string; effect: string }[];
  approvals: { source: string; threshold: number; total: number }[];
  externalPdpAssumed: boolean;
}

export type ScenarioValue = string | boolean | null | undefined | ScenarioValue[] | ScenarioRecord;
export interface ScenarioRecord {
  [name: string]: ScenarioValue;
}

export interface ScenarioFieldType extends EdictType {
  label?: string;
  choices?: readonly { value: string; label: string }[];
  itemLabel?: string;
  inlineOptional?: boolean;
  hideLegend?: boolean;
}

export interface GuidedScenario {
  sections: readonly { title?: string; fields: Record<string, ScenarioFieldType> }[];
  initial: ScenarioRecord;
  context: (values: ScenarioRecord) => ScenarioRecord;
}
