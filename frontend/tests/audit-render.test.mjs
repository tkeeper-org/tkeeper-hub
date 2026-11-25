import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText } from './support/render.mjs';

const { AuditPage } = await import('../src/component/audit/AuditPage.tsx');

test('Audit accepts one or many records through the same file and paste controls without a count switch', () => {
  const html = render(AuditPage, { hub: { example: false } });
  const text = visibleText(html);

  assert.match(text, /Verify signed records/);
  assert.match(text, /Choose file/);
  assert.match(text, /One or more records.*JSON or JSON Lines.*25,000 records and 20 MB/);
  assert.match(text, /Or paste records.*Load records/);
  assert.equal((html.match(/<textarea\b/g) ?? []).length, 1);
  assert.equal((html.match(/<input\b[^>]*type="file"/g) ?? []).length, 1);
  assert.match(html, /accept="\.json,\.jsonl,application\/json"/);
  assert.doesNotMatch(html, /role="tab"|Audit record count/);
  assert.doesNotMatch(text, /One record|Files and batches|Multiple records|Use example records/);
});

test('demo records use the same unified form without introducing a separate single-record flow', () => {
  const html = render(AuditPage, { hub: { example: true } });

  assert.match(visibleText(html), /Use example records/);
  assert.equal((html.match(/<textarea\b/g) ?? []).length, 1);
  assert.doesNotMatch(html, /role="tab"|Audit record count/);
});
