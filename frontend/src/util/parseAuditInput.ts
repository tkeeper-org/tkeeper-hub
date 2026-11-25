import type { AuditRecord } from '../model/audit.ts';

export function parseAuditInput(input: string, signal: AbortSignal): Promise<AuditRecord[]> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new DOMException('Aborted', 'AbortError'));

      return;
    }

    const worker = import.meta.env?.PROD
      ? new Worker(new URL('../service/AuditParser.worker.ts', import.meta.url), {
          type: 'classic',
          name: 'audit-records'
        })
      : new Worker(new URL('../service/AuditParser.worker.ts', import.meta.url), {
          type: 'module',
          name: 'audit-records'
        });

    const finish = () => {
      worker.terminate();
      signal.removeEventListener('abort', abort);
    };

    const abort = () => {
      finish();
      reject(new DOMException('Aborted', 'AbortError'));
    };

    worker.onmessage = (event: MessageEvent<{ records?: AuditRecord[]; error?: string }>) => {
      finish();

      if (event.data.records) resolve(event.data.records);
      else reject(new Error(event.data.error ?? 'The audit file could not be read.'));
    };
    worker.onerror = () => {
      finish();
      reject(new Error('The audit file could not be read. Choose another file or paste the records.'));
    };
    signal.addEventListener('abort', abort, { once: true });
    worker.postMessage({ input });
  });
}
