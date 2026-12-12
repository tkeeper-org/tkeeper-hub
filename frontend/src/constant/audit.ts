import type { JsonObject } from '../model/hub.ts';

export const MAX_AUDIT_BYTES = 20_000_000;
export const MAX_AUDIT_RECORDS = 25_000;
export const AUDIT_REQUEST_RECORDS = 1000;
export const AUDIT_REQUEST_BYTES = 2_000_000;
export const AUDIT_CONCURRENCY = 2;
export const AUDIT_PAGE_SIZE = 25;

export function exampleAuditLines(batch: boolean): JsonObject[] {
  return (batch ? [1, 2, 1] : [1]).map((peerId, index) => {
    const id = `audit-example-${index + 1}`;
    const finished = index === 2;

    return {
      event: {
        id,
        peerId,
        formatVersion: 7,
        requestId: `request-example-${peerId}`,
        timestamp: Date.now() - (2 - index) * 60000,
        ...(finished
          ? { phase: 'END', outcome: { statusCode: 200 } }
          : {
              phase: 'START',
              event: 'command.sign',
              auth: { subject: 'alex.morgan' },
              request: { method: 'POST', path: '/v3/commands/sign' }
            })
      },
      proof: { macKeyVersion: 1, mac: btoa(finished ? 'Changed demo MAC' : `Demo audit MAC for ${id}`) }
    };
  });
}

export const AUDIT_FILENAME_UNSAFE = /[^a-zA-Z0-9_.-]/g;
