import assert from 'node:assert/strict';
import test from 'node:test';
import { parseAuditInput } from '../src/util/parseAuditInput.ts';

const line = {
  event: { id: 'signed-event', peerId: 2, integrityKeyVersion: 7, timestamp: 1760000000123, event: 'KEY_SIGNATURE' },
  signature: 'AQIDBA=='
};

test('the audit worker accepts either input shape without a batch flag and returns validation errors', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'self');
  const messages = [];
  const worker = {
    postMessage(value) {
      messages.push(value);
    }
  };

  Object.defineProperty(globalThis, 'self', { configurable: true, value: worker });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'self', original);
    else delete globalThis.self;
  });

  await import('../src/service/AuditParser.worker.ts');

  for (const source of [JSON.stringify(line), JSON.stringify([line]), JSON.stringify({ logs: [line] })]) {
    worker.onmessage({ data: { input: source } });

    assert.equal(messages.at(-1).records[0].line, JSON.stringify(line));
    assert.equal(messages.at(-1).records.length, 1);
  }

  worker.onmessage({ data: { input: 'not JSON' } });

  assert.match(messages.at(-1).error, /valid JSON/);
  assert.equal(messages.at(-1).records, undefined);
});

test('the browser parser sends only the input and terminates its worker on completion or cancellation', async (t) => {
  const original = Object.getOwnPropertyDescriptor(globalThis, 'Worker');
  const workers = [];

  class ParserWorker {
    constructor() {
      workers.push(this);
    }
    postMessage(message) {
      this.message = message;
    }
    terminate() {
      this.terminated = true;
    }
  }

  Object.defineProperty(globalThis, 'Worker', { configurable: true, value: ParserWorker });
  t.after(() => {
    if (original) Object.defineProperty(globalThis, 'Worker', original);
    else delete globalThis.Worker;
  });

  const controller = new AbortController();
  const records = [{ id: 'signed-event', line }];
  const result = parseAuditInput(JSON.stringify(line), controller.signal);

  assert.deepEqual(workers[0].message, { input: JSON.stringify(line) });

  workers[0].onmessage({ data: { records: [{ id: 'signed-event', line: JSON.stringify(line) }] } });

  assert.deepEqual(await result, records);
  assert.equal(workers[0].terminated, true);

  const precise = JSON.stringify(line).replace('"signature"', '"example":9007199254740993,"signature"');
  const pendingPrecise = parseAuditInput(precise, controller.signal);

  workers.at(-1).onmessage({ data: { records: [{ id: 'signed-event', line: precise }] } });

  assert.equal(JSON.stringify((await pendingPrecise)[0].line), precise);

  const cancelled = new AbortController();
  const pending = parseAuditInput(JSON.stringify([line]), cancelled.signal);

  cancelled.abort();

  await assert.rejects(pending, { name: 'AbortError' });
  assert.equal(workers.at(-1).terminated, true);
  await assert.rejects(parseAuditInput('{}', cancelled.signal), { name: 'AbortError' });
  assert.equal(workers.length, 3, 'An already cancelled parse must not create a worker');
});
