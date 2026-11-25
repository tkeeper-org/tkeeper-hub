import assert from 'node:assert/strict';
import test from 'node:test';
import { readSignedRequest, signedCommandFile, signedRequestFile } from '../src/util/signature-file.ts';

const request = {
  keyId: 'treasury-production',
  command: { type: 'custom', artifact: { amount: '10.00', approved: false } },
  signature64: 'AQID',
  generation: 3,
  tweak: 'invoice'
};

test('signed request export and import retain the exact native verification input without approval credentials', () => {
  const exported = signedRequestFile({
    type: 'sign',
    state: 'SUCCEEDED',
    request: {
      keyId: request.keyId,
      command: { ...request.command, authorityId: 'purchase' },
      tweak: request.tweak,
      approvals: { proofs: [{ secret: 'not exported' }] }
    },
    response: { signature64: request.signature64, generation: 3 }
  });

  assert.deepEqual(exported, request);
  assert.deepEqual(
    signedCommandFile(
      { keyId: request.keyId, command: { ...request.command, authorityId: 'purchase' }, tweak: request.tweak },
      { signature64: request.signature64, generation: 3 }
    ),
    request
  );
  assert.deepEqual(readSignedRequest(JSON.stringify(exported)), request);
});
test('malformed or unfinished signed requests never reach verification', () => {
  for (const patch of [
    { keyId: 'invalid.key' },
    { generation: 0 },
    { signature64: '!!!' },
    { signature64: 'A QID' },
    { command: { type: 'custom', artifact: null } },
    { unexpected: true }
  ])
    assert.throws(() => readSignedRequest(JSON.stringify({ ...request, ...patch })));

  assert.equal(signedRequestFile({ type: 'sign', state: 'FAILED' }), null);
  assert.equal(
    signedRequestFile({
      type: 'sign',
      state: 'SUCCEEDED',
      request: { keyId: 'treasury' },
      response: { signature64: 'AQID' }
    }),
    null
  );
});
