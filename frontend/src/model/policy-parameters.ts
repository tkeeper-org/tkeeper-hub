import type { Json, JsonObject } from './hub.ts';

export interface PolicyParameter {
  id: string;
  path: Array<string | number>;
  label: string;
  help: string;
  section: 'request' | 'rules';
  type: 'text' | 'number' | 'boolean' | 'text-list';
  value: string;
  original: Json;
}
export interface PolicyParametersModel {
  original: JsonObject;
  id: string;
  title: string;
  titleEditable: boolean;
  version: string;
  parameters: PolicyParameter[];
  preserved: string[];
}
export interface PolicyParameterIssue {
  id: string;
  message: string;
}
