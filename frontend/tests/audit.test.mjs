import assert from 'node:assert/strict';
import test from 'node:test';
import {
  AUDIT_CONCURRENCY,
  AUDIT_REQUEST_BYTES,
  AUDIT_REQUEST_RECORDS,
  MAX_AUDIT_BYTES,
  MAX_AUDIT_RECORDS,
  exampleAuditLines
} from '../src/constant/audit.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { auditRequestChunks, groupAuditRecords, parseAuditRecords, verifyAuditGroups } from '../src/util/audit.ts';

const peer = (id, managed = true) => ({
  id: `node-${id}`,
  keeperId: id,
  name: `Keeper ${id}`,
  state: 'UNSEALED',
  managed
});

const peers = [peer(1), peer(2)];

const line = (id = 'event-1', peerId = 1, keyVersion = 0) => ({
  event: {
    id,
    peerId,
    integrityKeyVersion: keyVersion,
    timestamp: 1760000000123,
    event: 'KEY_SIGNATURE',
    auth: { subject: 'alice', roles: ['signer'] },
    context: { reference: 'original', exactAmount: '999999999999999999.123456789' },
    request: null,
    outcome: { allowed: true },
    dead: ['node-3']
  },
  signature: 'AQIDBA=='
});

const parse = (lines) => parseAuditRecords(JSON.stringify(lines));

const result = (body) => ({ status: 200, body, etag: null, warnings: [] });

function stubHub(request) {
  const calls = [];

  return {
    calls,
    example: true,
    async request(path, options) {
      calls.push({ path, options });

      return request(path, options);
    },
    close() {},
    async watch() {}
  };
}

function freeze(value) {
  if (value && typeof value === 'object') {
    Object.freeze(value);
    Object.values(value).forEach(freeze);
  }

  return value;
}

test('a single record, JSON arrays, logs envelopes and JSON Lines retain signed events without a mode choice', () => {
  const input = [line('old-key', 2, 0), line('new-key', 1, 2147483647)];
  const variants = [
    JSON.stringify(input),
    JSON.stringify({ logs: input }),
    `\n${input.map((row) => JSON.stringify(row)).join('\r\n')}\n\n`
  ];

  for (const source of variants) {
    const records = parseAuditRecords(source);

    assert.deepEqual(
      records.map((record) => record.line),
      input
    );
    assert.deepEqual(
      records.map((record) => [record.id, record.peerId, record.keyVersion]),
      [
        ['old-key', 2, 0],
        ['new-key', 1, 2147483647]
      ]
    );
  }

  assert.deepEqual(parseAuditRecords(JSON.stringify(input[0]))[0].line, input[0]);
  assert.deepEqual(parseAuditRecords(JSON.stringify([input[0]]))[0].line, input[0]);
  assert.throws(() => parseAuditRecords(JSON.stringify({ logs: [] })), /between 1 and 25,000/);
});

test('one record always uses native single verification regardless of its input container', async () => {
  const signed = line('one-record', 2, 11);
  const sources = [
    JSON.stringify(signed, null, 2),
    JSON.stringify([signed]),
    JSON.stringify({ logs: [signed] }),
    `\n${JSON.stringify(signed)}\r\n\n`
  ];

  for (const source of sources) {
    const hub = stubHub((path, options) => {
      assert.equal(path, '/v1/compliance/audit/verify?peerId=node-2');
      assert.deepEqual(options.body, signed);

      return result({ valid: true });
    });
    const records = parseAuditRecords(source);

    const results = await verifyAuditGroups(hub, groupAuditRecords(records, peers));

    assert.equal(hub.calls.length, 1);
    assert.equal(results[0].valid, true);
  }
});

test('automatic format detection rejects invalid containers and preserves duplicate-field errors', () => {
  for (const source of ['null', 'true', '42', '"record"', '{}', '[null]', '[[]]'])
    assert.throws(() => parseAuditRecords(source), /event object/);

  for (const logs of [[], null, 'not records', {}])
    assert.throws(() => parseAuditRecords(JSON.stringify({ logs })), /between 1 and 25,000/);

  const pretty = JSON.stringify(line(), null, 2).replace('"peerId": 1', '"peerId": 2, "peerId": 1');

  assert.throws(() => parseAuditRecords(pretty), /duplicate fields/);
  assert.throws(() => parseAuditRecords(`${JSON.stringify(line('first'))}\n{not JSON}`), /valid JSON/);
  assert.throws(
    () => parseAuditRecords(`${JSON.stringify(line('same'))}\n${JSON.stringify(line('same'))}`),
    /unique event IDs/
  );
});

test('record limits count UTF-8 bytes and event IDs across the complete upload', () => {
  const source = JSON.stringify(line());

  assert.equal(
    parseAuditRecords(source + ' '.repeat(MAX_AUDIT_BYTES - new TextEncoder().encode(source).length)).length,
    1
  );
  assert.throws(() => parseAuditRecords(source + ' '.repeat(MAX_AUDIT_BYTES)), /smaller than 20 MB/);
  assert.throws(
    () => parseAuditRecords(JSON.stringify({ ...line(), note: '😀'.repeat(MAX_AUDIT_BYTES / 4) })),
    /smaller than 20 MB/
  );

  const full = Array.from({ length: MAX_AUDIT_RECORDS }, (_, index) => ({
    event: { id: `event-${index}`, peerId: (index % 2) + 1, integrityKeyVersion: 0, timestamp: 0, event: 'A' },
    signature: 'AQ=='
  }));

  assert.equal(parse(full).length, MAX_AUDIT_RECORDS);
  assert.throws(() => parse([...full, line('extra')]), /between 1 and 25,000/);
  assert.throws(() => parse([line('duplicate', 1), line('duplicate', 2)]), /unique event IDs/);
  assert.throws(() => parse([line('')]), /event ID/);
  assert.throws(() => parse([line('a'.repeat(256))]), /event ID/);
});

test('parser rejects ambiguous fields, wrong numeric domains, malformed signatures and precision loss', () => {
  for (const version of [-1, 0.5, 2147483648, '1', null])
    assert.throws(() => parse([line('bad-version', 1, version)]), /integrity key version/);

  for (const origin of [0, 256, 1.5, '2', null]) assert.throws(() => parse([line('bad-origin', origin)]), /peer ID/);

  for (const signature of ['', 'Q Q==', 'AQIDBA==\n', '__8=', 'x', 'AQI===', 'not base64'])
    assert.throws(() => parse([{ ...line(), signature }]), /Base64 signature/);

  assert.equal(
    parse([{ ...line(), signature: 'AQI' }])[0].line.signature,
    'AQI',
    'Java Base64 decoder accepts unpadded standard input.'
  );
  assert.throws(
    () => parseAuditRecords(JSON.stringify(line()).replace('"peerId":1', '"peerId":2,"peerId":1')),
    /duplicate fields/
  );
  assert.throws(
    () => parseAuditRecords(JSON.stringify(line()).replace('1760000000123', '9007199254740993')),
    /timestamp/
  );
  assert.throws(() => parse([{ ...line(), event: { ...line().event, timestamp: -1 } }]), /event name and timestamp/);
  assert.throws(() => parse([{ ...line(), event: { ...line().event, event: '' } }]), /event name and timestamp/);
});

test('one upload forwards each Keeper audit format unchanged to its originating peer', async () => {
  const [start, otherPeer, end] = exampleAuditLines(true);
  const legacy = line('legacy', 1, 3);
  const archived = { ...start, event: { ...start.event, id: 'archived', formatVersion: 6, event: 'KEY_SIGNATURE' } };
  end.event.command = { type: 'arbitrary', authorityId: 'arbitrary' };
  assert.equal(start.event.formatVersion, 7);
  const mac = {
    event: { formatVersion: 5, id: 'mac', peerId: 1, timestamp: 0, event: 'KEY_SIGNATURE', macKeyVersion: 4 },
    mac: 'AQ=='
  };
  const unsigned = { event: { ...end.event, id: 'unsigned' }, unsigned: true };
  const records = parse([start, otherPeer, end, legacy, mac, unsigned, archived]);

  assert.deepEqual(records.map(({ keyVersion }) => keyVersion), [1, 1, 1, 3, 4, null, 1]);
  assert.equal(records[0].requestId, records[2].requestId);
  assert.equal(records[2].event, 'Request completed');

  const hub = stubHub((_path, { body }) => body.logs
    ? result(Object.fromEntries(body.logs.map(({ event, unsigned }) => [event.id, { valid: !unsigned }])))
    : result({ valid: true }));
  const verified = await verifyAuditGroups(hub, groupAuditRecords(records, peers));

  assert.deepEqual(hub.calls[0].options.body.logs, [start, end, legacy, mac, unsigned, archived]);
  assert.deepEqual(hub.calls[1].options.body, otherPeer);
  assert.equal(verified.find(({ record }) => record.id === 'unsigned').valid, false);
});

test('parser rejects ambiguous and malformed v5 audit records', () => {
  const [start, , end] = exampleAuditLines(true);

  assert.throws(() => parse([{ ...start, event: { ...start.event, formatVersion: 8 } }]), /unsupported audit format/);
  assert.throws(() => parse([{ ...start, signature: 'AQ==' }]), /one audit proof/);
  assert.throws(() => parse([{ ...start, proof: { macKeyVersion: 0, mac: 'AQ==' } }]), /integrity key version/);
  assert.throws(() => parse([{ ...start, proof: { macKeyVersion: 1, mac: 'not Base64' } }]), /Base64 MAC/);
  assert.throws(() => parse([{ ...start, event: { ...start.event, requestId: '' } }]), /request ID/);
  assert.throws(() => parse([{ ...start, event: { ...start.event, phase: 'FINISH' } }]), /START or END/);
  assert.throws(() => parse([{ ...end, event: { ...end.event, outcome: null } }]));
  assert.throws(() => parse([{ event: end.event, unsigned: false }]), /audit proof/);
});

test('grouping uses exact Keeper identities and keeps the original record order within each peer', () => {
  const records = parse([line('second-a', 2), line('first', 1), line('second-b', 2)]);
  const before = structuredClone(records);

  freeze(records);
  freeze(peers);

  const groups = groupAuditRecords(records, peers);

  assert.deepEqual(
    groups.map((group) => [group.peer.id, group.records.map((record) => record.id)]),
    [
      ['node-2', ['second-a', 'second-b']],
      ['node-1', ['first']]
    ]
  );
  assert.deepEqual(records, before);
  assert.equal(groups[0].records[0], records[0]);
  assert.throws(() => groupAuditRecords(records, [peer(1)]), /No peer is configured/);
  assert.throws(
    () => groupAuditRecords(records, [peer(1), peer(2), { ...peer(2), id: 'duplicate-origin' }]),
    /multiple configured peers/
  );
  assert.throws(() => groupAuditRecords(records, [peer(1), peer(2, false)]), /no request route/);
  assert.throws(
    () => groupAuditRecords(records, [{ id: 'node-1', name: 'Unidentified', state: 'READY', managed: true }]),
    /No peer is configured/,
    'Route names are not guessed into Keeper identities.'
  );
  assert.throws(() => groupAuditRecords(records, [peer(1), { ...peer(2), id: 'node-1' }]), /distinct request routes/);
});

test('verification preflights every group before sending and rejects records changed after review', async () => {
  const hub = stubHub(() => result({ valid: true }));
  const records = parse([line('first', 1), line('second', 2)]);

  await assert.rejects(
    verifyAuditGroups(hub, [
      { peer: peer(1), records: [records[0]] },
      { peer: peer(2, false), records: [records[1]] }
    ]),
    /no request route/
  );
  assert.equal(hub.calls.length, 0);
  await assert.rejects(verifyAuditGroups(hub, [{ peer: peer(1), records: [] }]), /at least one audit record/);
  assert.equal(hub.calls.length, 0);

  const groups = groupAuditRecords(records, peers);

  records[1].line.event.integrityKeyVersion = 99;

  await assert.rejects(verifyAuditGroups(hub, groups), /changed after review/);
  assert.equal(hub.calls.length, 0);

  records[1].line.event.integrityKeyVersion = records[1].keyVersion;

  await assert.rejects(
    verifyAuditGroups(hub, [
      { peer: peer(2), records: [records[0]] },
      { peer: peer(1), records: [records[1]] }
    ]),
    /changed after review/
  );
  assert.equal(hub.calls.length, 0);
});

test('single and batch requests keep exact bodies and recorded integrity key versions without rewriting', async () => {
  const records = parse([line('a', 2, 7), line('b', 1, 2), line('c', 2, 11)]);
  const groups = groupAuditRecords(records, peers);
  const before = structuredClone(groups);

  freeze(groups);

  const hub = stubHub((path, options) => {
    if (path === '/v1/compliance/audit/verify-batch?peerId=node-2')
      return result({ a: { valid: true }, c: { valid: false } });

    assert.equal(path, '/v1/compliance/audit/verify?peerId=node-1');
    assert.deepEqual(options.body, records[1].line);

    return result({ valid: true });
  });

  const results = await verifyAuditGroups(hub, groups);

  assert.deepEqual(
    results.map((row) => [row.record.id, row.valid]),
    [
      ['a', true],
      ['c', false],
      ['b', true]
    ]
  );
  assert.deepEqual(hub.calls[0].options, { method: 'POST', body: { logs: [records[0].line, records[2].line] } });
  assert.deepEqual(hub.calls[1].options, { method: 'POST', body: records[1].line });
  assert.deepEqual(groups, before);
  assert.deepEqual(
    results.map((row) => row.record.keyVersion),
    [7, 11, 2]
  );
});

test('native boolean results distinguish invalid signatures from unavailable or malformed responses', async () => {
  const group = groupAuditRecords(parse([line()]), peers);

  for (const valid of [true, false]) {
    const results = await verifyAuditGroups(
      stubHub(() => result({ valid })),
      group
    );

    assert.equal(results[0].valid, valid);
    assert.equal(results[0].error, undefined);
  }

  for (const body of [{ valid: 'false' }, { valid: 0 }, {}, false, null]) {
    const results = await verifyAuditGroups(
      stubHub(() => result(body)),
      group
    );

    assert.equal(results[0].valid, null);
    assert.ok(results[0].error);
  }

  const httpError = await verifyAuditGroups(
    stubHub(() => ({ ...result({ valid: false }), status: 503 })),
    group
  );

  assert.equal(httpError[0].valid, null);
  assert.match(httpError[0].error, /HTTP 503/);
});

test('partial response and peer failures preserve completed results for other records', async () => {
  const groups = groupAuditRecords(parse([line('a', 1), line('b', 1), line('c', 1), line('d', 2)]), peers);
  const hub = stubHub((path) => {
    if (path.includes('peerId=node-2')) throw new Error('Keeper 2 is unreachable.');

    return result({ a: { valid: true }, b: { valid: 'false' } });
  });

  const results = await verifyAuditGroups(hub, groups);

  assert.deepEqual(
    results.map((row) => [row.record.id, row.valid]),
    [
      ['a', true],
      ['b', null],
      ['c', null],
      ['d', null]
    ]
  );
  assert.match(results[3].error, /unreachable/);
  assert.equal(hub.calls.length, 2);
});

test('demo verification routes each originating peer and surfaces the tampered sample as invalid', async () => {
  const hub = new ExampleHub();
  const configured = (await hub.request('/v1/system/peers')).body.items;
  const records = parseAuditRecords(JSON.stringify(exampleAuditLines(true)));
  const before = structuredClone(records);

  const results = await verifyAuditGroups(hub, groupAuditRecords(records, configured));

  assert.deepEqual(
    results.map((row) => [row.record.id, row.peer.keeperId, row.valid]),
    [
      ['audit-example-1', 1, true],
      ['audit-example-3', 1, false],
      ['audit-example-2', 2, true]
    ]
  );
  assert.deepEqual(records, before);
});

function recordsWithoutParsing(count, prefix = 'chunk') {
  return Array.from({ length: count }, (_, index) => {
    const value = line(`${prefix}-${index}`);

    return {
      id: value.event.id,
      peerId: value.event.peerId,
      keyVersion: value.event.integrityKeyVersion,
      timestamp: value.event.timestamp,
      event: value.event.event,
      line: value
    };
  });
}

function validResponse(options) {
  return result(
    options.body.logs
      ? Object.fromEntries(options.body.logs.map((row) => [row.event.id, { valid: true }]))
      : { valid: true }
  );
}

function bytes(value) {
  return new TextEncoder().encode(JSON.stringify(value)).length;
}

function padRecord(record, length) {
  record.line.padding = '';
  record.line.padding = 'x'.repeat(length - bytes(record.line));

  assert.equal(bytes(record.line), length);

  return record;
}

test('large imports split by native request count without losing records, versions or order', async () => {
  const records = recordsWithoutParsing(2501);
  const groups = groupAuditRecords(records, peers);
  const chunks = auditRequestChunks(groups);

  assert.deepEqual(
    chunks.map((chunk) => chunk.records.length),
    [1000, 1000, 501]
  );
  assert.deepEqual(
    chunks.flatMap((chunk) => chunk.records),
    records
  );

  const hub = stubHub((_path, options) => validResponse(options));
  const updates = [];

  const results = await verifyAuditGroups(hub, groups, {
    onProgress: (progress, completed) => updates.push({ ...progress, rows: completed.length })
  });

  assert.equal(results.length, 2501);
  assert.deepEqual(
    results.map((row) => row.record.id),
    records.map((row) => row.id)
  );
  assert.equal(hub.calls.length, 3);
  assert.deepEqual(updates[0], { completed: 0, total: 2501, requestsCompleted: 0, totalRequests: 3, rows: 0 });
  assert.deepEqual(updates.at(-1), { completed: 2501, total: 2501, requestsCompleted: 3, totalRequests: 3, rows: 501 });

  for (const call of hub.calls)
    assert.ok(
      call.options.body.logs.length <= AUDIT_REQUEST_RECORDS && bytes(call.options.body) <= AUDIT_REQUEST_BYTES
    );
});

test('chunk byte boundaries use exact UTF-8 body size including batch envelope and commas', async () => {
  const [first, second] = recordsWithoutParsing(2, 'bytes');
  const firstSize = bytes(first.line);

  padRecord(second, AUDIT_REQUEST_BYTES - 12 - firstSize);

  const groups = groupAuditRecords([first, second], peers);

  assert.equal(bytes({ logs: [first.line, second.line] }), AUDIT_REQUEST_BYTES);
  assert.deepEqual(
    auditRequestChunks(groups).map((chunk) => chunk.records.length),
    [2]
  );

  second.line.padding += 'é';

  assert.equal(bytes({ logs: [first.line, second.line] }), AUDIT_REQUEST_BYTES + 2);
  assert.deepEqual(
    auditRequestChunks(groups).map((chunk) => chunk.records.length),
    [1, 1]
  );

  const single = padRecord(recordsWithoutParsing(1, 'single-bytes')[0], AUDIT_REQUEST_BYTES);

  assert.deepEqual(
    auditRequestChunks(groupAuditRecords([single], peers)).map((chunk) => chunk.records.length),
    [1]
  );

  const hub = stubHub((_path, options) => {
    assert.equal(bytes(options.body), AUDIT_REQUEST_BYTES);

    return validResponse(options);
  });

  assert.equal((await verifyAuditGroups(hub, groupAuditRecords([single], peers)))[0].valid, true);

  const smaller = recordsWithoutParsing(1, 'smaller')[0];

  assert.deepEqual(
    auditRequestChunks(groupAuditRecords([single, smaller], peers)).map((chunk) => chunk.records.length),
    [1, 1]
  );
});

test('oversized later chunks fail validation before any earlier request is sent', async () => {
  const records = recordsWithoutParsing(2, 'oversized');

  padRecord(records[1], AUDIT_REQUEST_BYTES + 1);

  const hub = stubHub((_path, options) => validResponse(options));

  await assert.rejects(verifyAuditGroups(hub, groupAuditRecords(records, peers)), /larger than the 2 MB/);
  assert.equal(hub.calls.length, 0);
});

test('verification runs at most two simultaneous chunks and preserves order after out-of-order completion', async () => {
  const records = recordsWithoutParsing(2501, 'parallel');
  const pending = [];
  let running = 0,
    peak = 0;
  const hub = stubHub(
    (_path, options) =>
      new Promise((resolve) => {
        running++;
        peak = Math.max(peak, running);
        pending.push(() => {
          running--;
          resolve(validResponse(options));
        });
      })
  );
  const work = verifyAuditGroups(hub, groupAuditRecords(records, peers));

  assert.equal(hub.calls.length, AUDIT_CONCURRENCY);

  pending[1]();

  await new Promise((resolve) => setImmediate(resolve));

  assert.equal(hub.calls.length, 3);
  assert.equal(running, 2);

  pending[2]();
  pending[0]();

  const results = await work;

  assert.equal(peak, 2);
  assert.deepEqual(
    results.map((row) => row.record.id),
    records.map((row) => row.id)
  );
});

test('stop prevents unsent chunks while keeping both in-flight responses and progress', async () => {
  const records = recordsWithoutParsing(2501, 'stop');
  const pending = [];
  const updates = [];
  const controller = new AbortController();
  const hub = stubHub(
    (_path, options) => new Promise((resolve) => pending.push(() => resolve(validResponse(options))))
  );
  const work = verifyAuditGroups(hub, groupAuditRecords(records, peers), {
    signal: controller.signal,
    onProgress: (progress, rows) => updates.push([progress.completed, rows.length])
  });

  assert.equal(hub.calls.length, 2);
  assert.equal(hub.calls[0].options.signal, undefined, 'Stopping the queue does not cancel a request already sent.');

  controller.abort();
  pending[1]();
  pending[0]();

  const results = await work;

  assert.equal(hub.calls.length, 2);
  assert.equal(results.length, 2000);
  assert.deepEqual(
    results.map((row) => row.record.id),
    records.slice(0, 2000).map((row) => row.id)
  );
  assert.deepEqual(updates, [
    [0, 0],
    [1000, 1000],
    [2000, 1000]
  ]);

  const cancelled = new AbortController();

  cancelled.abort();

  const untouched = stubHub((_path, options) => validResponse(options));

  assert.deepEqual(
    await verifyAuditGroups(untouched, groupAuditRecords(records, peers), { signal: cancelled.signal }),
    []
  );
  assert.equal(untouched.calls.length, 0);
});

test('an unavailable chunk is reported once without retry and later chunks continue', async () => {
  const records = recordsWithoutParsing(2501, 'unavailable');
  const hub = stubHub((_path, options) => {
    if (options.body.logs?.[0].event.id === 'unavailable-0') throw new Error('Peer did not respond.');

    return validResponse(options);
  });

  const results = await verifyAuditGroups(hub, groupAuditRecords(records, peers));

  assert.equal(hub.calls.length, 3);
  assert.equal(results.filter((row) => row.valid === null).length, 1000);
  assert.equal(results.filter((row) => row.valid === true).length, 1501);
  assert.equal(hub.calls.filter((call) => call.options.body.logs?.[0].event.id === 'unavailable-0').length, 1);
});
