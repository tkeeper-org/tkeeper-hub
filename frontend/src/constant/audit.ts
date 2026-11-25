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
    return {
      event: {
        id,
        peerId,
        integrityKeyVersion: 1,
        timestamp: Date.now() - index * 60000,
        event: 'KEY_SIGNATURE',
        auth: { subject: 'alex.morgan' },
        context: null,
        request: null,
        crypto: null,
        digest: null,
        outcome: null,
        approvers: null,
        policy: null,
        imposters: null,
        dead: null
      },
      signature: btoa(index === 2 ? 'Changed demo signature' : `Demo audit signature for ${id}`)
    };
  });
}

export const AUDIT_FILENAME_UNSAFE = /[^a-zA-Z0-9_.-]/g;
