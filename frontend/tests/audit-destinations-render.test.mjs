import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText } from './support/render.mjs';
import { auditDestinationStatus } from '../src/util/audit-destinations.ts';

const { AuditDestinationsView } = await import('../src/component/system/AuditDestinations.tsx');

const props = { data: null, loading: false, error: null, onRefresh() {} };

const status = (sinks, enabled = true) => ({ enabled, sinks });

const file = (available) => ({ id: 'FILE', available });

const socket = (available) => ({ id: 'SOCKET', available });

test('audit panel shows useful provider names and readable availability without raw JSON or badges', () => {
  const html = render(AuditDestinationsView, { ...props, data: status([file(true), socket(true)]) });
  const text = visibleText(html);

  for (const phrase of [
    'Audit destinations',
    'Audit recording is available',
    '2 of 2 available',
    'Local audit files',
    'Remote audit collector',
    'Protected operations require a working audit destination'
  ])
    assert.ok(text.includes(phrase), phrase);

  assert.match(html, /<th\b[^>]*scope="col"[^>]*>Destination<\/th>/);
  assert.match(html, /<th\b[^>]*scope="col"[^>]*>Status<\/th>/);
  assert.match(html, /aria-label="Refresh audit destinations"/);
  assert.doesNotMatch(html, /class="[^"]*(?:badge|chip|mono)|<pre\b|<code\b/);
  assert.doesNotMatch(text, /\bFILE\b|\bSOCKET\b/);
});

test('disabled audit explains the missing record without claiming destinations are usable', () => {
  const html = render(AuditDestinationsView, { ...props, data: status([file(true)], false) });
  const text = visibleText(html);

  assert.match(text, /Audit recording is off/);
  assert.match(text, /does not record audit events/);
  assert.match(text, /Enable audit logging in its configuration/);
  assert.doesNotMatch(text, /operations are blocked|Operations can continue|Local audit files|of 1 available/);
  assert.doesNotMatch(html, /<table\b/);
});

test('missing and unavailable destinations explain why operations are blocked and how to restore them', () => {
  const empty = render(AuditDestinationsView, { ...props, data: status([]) });

  assert.match(visibleText(empty), /No audit destination is configured/);
  assert.match(visibleText(empty), /Protected operations are blocked because Keeper cannot record their audit events/);
  assert.match(visibleText(empty), /Configure a file destination or remote collector/);
  assert.match(empty, /role="alert"/);
  assert.doesNotMatch(empty, /<table\b/);

  const unavailable = render(AuditDestinationsView, { ...props, data: status([file(false), socket(false)]) });

  assert.match(visibleText(unavailable), /0 of 2 available/);
  assert.match(visibleText(unavailable), /Restore at least one destination/);
  assert.equal((unavailable.match(/audit-destination-status danger-text/g) ?? []).length, 2);
  assert.match(unavailable, /role="alert"/);
});

test('degraded and single-destination states distinguish continued operations from their outage risk', () => {
  const degraded = render(AuditDestinationsView, { ...props, data: status([file(true), socket(false)]) });

  assert.match(visibleText(degraded), /1 of 2 available/);
  assert.match(visibleText(degraded), /Some audit destinations are unavailable/);
  assert.match(visibleText(degraded), /Operations can continue through the remaining destination/);
  assert.match(visibleText(degraded), /Restore unavailable destinations/);

  const single = render(AuditDestinationsView, { ...props, data: status([file(true)]) });

  assert.match(visibleText(single), /If this destination becomes unavailable, protected operations will stop/);
  assert.match(visibleText(single), /Configure another destination for backup/);
  assert.doesNotMatch(degraded + single, /role="alert"/);
});

test('loading and error states do not present old availability as current', () => {
  const loading = render(AuditDestinationsView, { ...props, loading: true, data: status([file(true)]) });

  assert.match(visibleText(loading), /Loading/);
  assert.match(loading, /<button\b[^>]*disabled/);
  assert.doesNotMatch(visibleText(loading), /Local audit files|Audit recording is available/);

  const error = render(AuditDestinationsView, {
    ...props,
    error: new Error('Peer connection timed out'),
    data: status([file(true)])
  });

  assert.match(visibleText(error), /Couldn’t check audit recording/);
  assert.match(visibleText(error), /availability.*unknown/);
  assert.match(error, /<details\b/);
  assert.doesNotMatch(visibleText(error), /Audit recording is available|Operations can continue/);
});

test('future provider identifiers remain escaped and recognisable without inventing a storage type', () => {
  const html = render(AuditDestinationsView, {
    ...props,
    data: status([{ id: '<script>custom</script>', available: true }])
  });

  assert.match(visibleText(html), /Custom destination/);
  assert.match(html, /Provider: &lt;script/);
  assert.doesNotMatch(html, /<script>/);
});

test('audit response accepts boolean states only and rejects malformed or missing destination data', () => {
  const expected = status([file(true), socket(false)]);

  assert.deepEqual(auditDestinationStatus(expected), expected);

  for (const value of [
    null,
    [],
    {},
    { enabled: 'false', sinks: [] },
    { enabled: 1, sinks: [] },
    { enabled: true },
    { enabled: true, sinks: {} },
    status([{}]),
    status([null]),
    status([{ id: 'FILE', available: 'false' }]),
    status([{ id: 'FILE', available: 1 }]),
    status([{ id: '', available: false }])
  ])
    assert.throws(() => auditDestinationStatus(value));
});
