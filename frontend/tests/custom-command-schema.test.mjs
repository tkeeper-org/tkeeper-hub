import test from 'node:test';
import assert from 'node:assert/strict';
import { customCommandFields } from '../src/util/custom-command-schema.ts';
import { commandFieldValues } from '../src/util/commands.ts';
import { commandFrom, validateValue } from '../src/util/schema.ts';

test('custom signing fields preserve nested types, exact values, optional defaults and item schemas', () => {
  const schema = customCommandFields({
    customer: {
      type: 'object',
      fields: {
        name: { type: 'string' },
        active: { type: 'bool', default: true },
        photo: { type: 'bytes', required: false }
      }
    },
    sequence: { type: 'bigint' },
    amount: { type: 'decimal' },
    expiresAt: { type: 'time' },
    lines: { type: 'list', items: { type: 'object', fields: { count: { type: 'int' }, amount: { type: 'decimal' } } } },
    delivery: { type: 'object', required: false, fields: { address: { type: 'string' } } },
    note: { type: 'string', nullable: true, required: false }
  });
  const request = {
    customer: { name: 'Alice', photo: 'AQ==' },
    sequence: '900719925474099300001',
    amount: '10.500000000000000000001',
    expiresAt: '2026-10-14T12:00:00Z',
    lines: [{ count: 2, amount: '1.25' }]
  };

  assert.doesNotThrow(() => validateValue(schema, request));

  const values = commandFieldValues(schema, JSON.stringify(request));

  assert.deepEqual(JSON.parse(JSON.stringify(commandFrom(schema, values))), request);
  assert.equal(schema.properties.customer.properties.photo.contentEncoding, 'base64');
  assert.deepEqual(schema.properties.customer.required, ['name']);
  assert.equal(schema.properties.lines.items.properties.count.type, 'integer');
  assert.deepEqual(schema.properties.note.type, ['string', 'null']);
  assert.doesNotThrow(() => validateValue(schema, { ...request, note: null }));
  assert.throws(
    () => validateValue(schema, { ...request, customer: { name: 'Alice', photo: 'not base64!' } }),
    /Base64/
  );
  assert.throws(() => validateValue(schema, { ...request, lines: [{ count: '2', amount: '1.25' }] }), /number/);
  assert.throws(() => validateValue(schema, { ...request, delivery: {} }), /address/);
});
