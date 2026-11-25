import assert from 'node:assert/strict';
import test from 'node:test';
import { readRoute } from '../src/util/route.ts';
import { NAVIGATION } from '../src/constant/ui.ts';
import { ExampleHub } from './support/example/service/ExampleHub.ts';
import { operationTypeOptions } from '../src/util/operation.ts';

test('Hub UI and demo expose no ECIES operation route', async () => {
  assert.equal(readRoute({ pathname: '/encryption', hash: '' }).page, 'not-found');
  assert.equal(
    NAVIGATION.some((item) => item.id === 'encryption'),
    false
  );
  const types = operationTypeOptions({ features: ['mandate', 'ecies'], builtinAuthorities: ['arbitrary'], authorityTypes: [] });
  assert.equal(types.some(({ value }) => value === 'encrypt' || value === 'decrypt'), false);

  const hub = new ExampleHub();

  for (const path of ['/v1/encryption', '/v1/decryption'])
    await assert.rejects(hub.request(path, { method: 'POST', body: { keyId: 'wallet' } }), { code: 'NOT_FOUND' });
});
