export interface AuditDestination {
  id: string;
  available: boolean;
}

export interface AuditDestinationStatus {
  enabled: boolean;
  sinks: AuditDestination[];
}
