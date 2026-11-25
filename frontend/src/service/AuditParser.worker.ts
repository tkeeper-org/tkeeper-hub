import { parseAuditRecords } from '../util/audit.ts';

self.onmessage = (event: MessageEvent<{ input: string }>) => {
  try {
    self.postMessage({ records: parseAuditRecords(event.data.input) });
  } catch (failure) {
    self.postMessage({ error: failure instanceof Error ? failure.message : 'The audit file could not be read.' });
  }
};
