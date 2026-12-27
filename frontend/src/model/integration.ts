export interface IntegrationField {
  id: string;
  label: string;
  help: string;
  placeholder: string;
  secret: boolean;
  required: boolean;
  configured: boolean;
  value?: string;
}

export interface Integration {
  id: string;
  name: string;
  description: string;
  fields: IntegrationField[];
  events: string[];
  enabled: boolean;
  configured: boolean;
  managedBy: 'HUB' | 'DEPLOYMENT';
  revision: number;
  updatedAt?: string;
  updatedBy?: string;
}

export interface Integrations {
  items: Integration[];
  events: string[];
  missingConfiguration: string[];
}

export interface IntegrationDraft {
  enabled: boolean;
  events: string[];
  values: Record<string, string>;
}

export interface IntegrationTestResult {
  delivered: boolean;
  reason?: string;
}
