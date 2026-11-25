import type { AuditDestinationStatus } from '../model/audit-destinations.ts';
import type { Json } from '../model/hub.ts';
import { object } from './json.ts';

export function auditDestinationStatus(value: Json): AuditDestinationStatus {
  const status = object(value);

  if (typeof status.enabled !== 'boolean' || !Array.isArray(status.sinks))
    throw new Error('Keeper returned an invalid audit destination status.');

  const sinks = status.sinks.map((value) => {
    const sink = object(value);

    if (typeof sink.id !== 'string' || !sink.id.trim())
      throw new Error('Keeper returned an invalid audit destination status.');
    if (typeof sink.available !== 'boolean') throw new Error('Keeper returned an invalid audit destination status.');

    return { id: sink.id, available: sink.available };
  });

  return { enabled: status.enabled, sinks };
}
