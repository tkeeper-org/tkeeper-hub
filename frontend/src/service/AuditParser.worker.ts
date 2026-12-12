import { parseAuditRecords } from '../util/audit.ts';

self.onmessage = (event: MessageEvent<{ input: string }>) => {
  try {
    const records = parseAuditRecords(event.data.input).map((record) => ({
      ...record,
      line: JSON.stringify(record.line)
    }));

    self.postMessage({ records });
  } catch (failure) {
    self.postMessage({ error: failure instanceof Error ? failure.message : 'The audit file could not be read.' });
  }
};
