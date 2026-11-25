import assert from 'node:assert/strict';
import test from 'node:test';
import { approvalStatus, approvalWindowDeadline, remainingApprovalTime } from '../src/util/approval.ts';
import { operationSummary } from '../src/util/json.ts';
import { available } from '../src/util/operation.ts';

const timestamp = Date.parse('2026-10-15T12:00:00Z');

const iso = (delta) => new Date(timestamp + delta).toISOString();

const operation = {
  operationId: 'test',
  type: 'dkg',
  state: 'READY',
  version: 1,
  createdAt: iso(0),
  updatedAt: iso(0),
  expiresAt: iso(900_000),
  responseStatus: null,
  errorCode: null
};
const base = {
  canApprove: false,
  canExecute: true,
  canCancel: true,
  receivedByMe: true,
  credentials: [],
  requirements: [],
  approvalExpiresAt: null,
  serverTime: iso(0)
};

test('the earliest authoritative approval or mandate expiry limits all actions', () => {
  const limited = { ...operation, approvalExpiresAt: iso(180_000) };

  assert.equal(approvalWindowDeadline(limited), timestamp + 180_000);
  assert.equal(approvalWindowDeadline(limited, { approvalExpiresAt: iso(120_000) }), timestamp + 120_000);
  assert.equal(approvalWindowDeadline({ ...limited, expiresAt: iso(60_000) }), timestamp + 60_000);
  assert.equal(available(limited, timestamp + 179_999), true);
  assert.equal(available(limited, timestamp + 180_000), false);
  assert.equal(available({ ...limited, state: 'FAILED' }, timestamp), false);
});

test('a missing live approval deadline never falls back to the demo TTL or mandate duration', () => {
  assert.equal(approvalWindowDeadline(operation), null);
  assert.equal(approvalWindowDeadline({ ...operation, approvalExpiresAt: null }, base), null);
  assert.equal(approvalWindowDeadline(operation, { approvalExpiresAt: iso(120_000) }), timestamp + 120_000);
});

test('countdown rounds up partial seconds and stops at zero', () => {
  for (const [remaining, expected] of [
    [180_000, '3:00'],
    [179_001, '3:00'],
    [179_000, '2:59'],
    [1000, '0:01'],
    [1, '0:01'],
    [0, '0:00'],
    [-1, '0:00'],
    [3_601_000, '1:00:01']
  ]) {
    assert.equal(remainingApprovalTime(timestamp + remaining, timestamp), expected);
  }
});

test('operation and status decoders reject malformed deadlines and preserve unknown expiry', () => {
  assert.equal(approvalStatus(base).approvalExpiresAt, null);
  assert.equal(operationSummary(operation).approvalExpiresAt, undefined);
  assert.equal(operationSummary({ ...operation, approvalExpiresAt: null }).approvalExpiresAt, null);

  for (const approvalExpiresAt of [123, 'bad date', '']) {
    assert.throws(() => approvalStatus({ ...base, approvalExpiresAt }));
    assert.throws(() => operationSummary({ ...operation, approvalExpiresAt }));
  }

  for (const serverTime of [null, 123, 'bad date']) assert.throws(() => approvalStatus({ ...base, serverTime }));
});
