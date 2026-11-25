import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { render, visibleText } from './support/render.mjs';
import { operation } from '../src/util/json.ts';
import { operationReviewDocuments } from '../src/util/review.ts';

const { OperationRequest } = await import('../src/component/operation/OperationDetail.tsx');
const { ReviewData } = await import('../src/component/operation/ReviewData.tsx');

const privateMarker = 'private-payload-marker';
const hub = { example: false };
const base = {
  operationId: 'operation-reference',
  type: 'sign',
  state: 'SUCCEEDED',
  version: 1,
  approvalWorkflow: true,
  owner: { issuer: 'issuer', subject: 'alice' },
  expiresAt: '2026-10-16T10:15:00Z',
  createdAt: '2026-10-16T10:00:00Z',
  updatedAt: '2026-10-16T10:01:00Z',
  requirements: [],
  request: {
    keyId: 'wallet',
    mode: 'CREATE',
    algorithm: 'ED25519',
    generation: 1,
    value64: privateMarker,
    shares64: [privateMarker],
    credential: { token: privateMarker }
  },
  responseStatus: 200,
  response: { shares64: [privateMarker], token: privateMarker },
  responseHeaders: { warning: [privateMarker] },
  errorMessage: privateMarker,
  errorCode: null
};
const directTypes = [
  'initialize',
  'unseal',
  'import',
  'promote-quorum',
  'seal',
  'rotate-integrity',
  'fix-consistency',
  'recover',
  'register-approver',
  'update-approver',
  'invite-approver',
  'enroll-approver'
];

test('sensitive direct commands discard unexpected payloads at the frontend boundary', () => {
  for (const type of [...directTypes, 'UNSEAL', 'future-command']) {
    for (const approvalWorkflow of [true, false, undefined]) {
      const value = operation({ ...base, type, approvalWorkflow });

      assert.equal(value.approvalWorkflow, false, type);
      assert.deepEqual(value.request, { keyId: 'wallet', mode: 'CREATE', algorithm: 'ED25519', generation: 1 });
      assert.equal(value.response, null);
      assert.deepEqual(value.responseHeaders, {});
      assert.equal(value.errorMessage, null);
      assert.doesNotMatch(JSON.stringify(value), /private-payload-marker/);
    }
  }
});

test('journal and retired entries never mount request details, summaries or result sections even without decoding', () => {
  for (const type of [...directTypes, 'dkg', 'sign', 'destroy']) {
    const value = {
      ...base,
      type,
      request: { ...base.request, command: { authorityId: privateMarker } },
      approvalWorkflow: false,
      errorCode: 'ACCESS_DENIED'
    };
    const request = render(OperationRequest, { hub, value, onCopy() {} });

    assert.doesNotMatch(request, /Request details|private-payload-marker|wallet|ED25519/);
    assert.match(visibleText(request), /Operation details Requester alice Created/);
    assert.match(visibleText(request), /Operation reference operation-reference Copy/);
    assert.doesNotMatch(request, /<details\b/);
    assert.deepEqual(operationReviewDocuments(value), [], type);
  }

  for (const type of [...directTypes, 'future-command']) {
    assert.doesNotMatch(
      render(OperationRequest, { hub, value: { ...base, type }, onCopy() {} }),
      /Request details|private-payload-marker/
    );
    assert.deepEqual(operationReviewDocuments({ ...base, type }), []);
  }
});

test('operation details contain the authority and reference separately from the request preview', () => {
  const value = {
    ...base,
    request: { keyId: 'wallet', command: { type: 'custom', authorityId: 'bitcoin-transfer', artifact: 'review-artifact' } }
  };
  const html = render(OperationRequest, { value, onCopy() {} });

  const dom = new JSDOM(html);
  const { document } = dom.window;
  const details = document.querySelector('.operation-details');
  const request = document.querySelector('.operation-request');

  assert.equal(details.previousElementSibling, request);
  assert.match(details.textContent, /Signing authoritybitcoin-transferRequesteralice.*Operation referenceoperation-reference/);
  assert.ok(details.querySelector('button[aria-label="Copy operation reference"]'));
  assert.match(request.textContent, /review-artifact/);
  assert.doesNotMatch(request.textContent, /Signing authority|Requester|Operation reference/);
  dom.window.close();
});

test('journal-only creation and rejected mandate requests are reduced before use', () => {
  for (const type of ['dkg', 'sign', 'destroy']) {
    const value = operation({ ...base, type, approvalWorkflow: false });

    assert.doesNotMatch(JSON.stringify(value), /private-payload-marker/);
    assert.equal(value.response, null);
    assert.deepEqual(operationReviewDocuments(value), []);
  }
});

test('approval workflows keep their review request and permitted result', () => {
  for (const type of ['sign', 'dkg', 'destroy']) {
    const value = operation({
      ...base,
      type,
      request: { keyId: 'wallet', command: { artifact: { value64: 'review-artifact' } } },
      response: { signature64: 'public-signature' },
      responseHeaders: {},
      errorMessage: null
    });

    assert.match(render(OperationRequest, { hub, value, onCopy() {} }), /review-artifact/);
    const documents = operationReviewDocuments(value);
    assert.deepEqual(documents.find(({ id }) => id === 'response')?.value, value.response);
    assert.match(render(ReviewData, { documents }), /Response/);
  }
});

test('empty requests and status-only or redacted results do not mount empty sections', () => {
  const value = { ...base, request: {}, response: null, responseHeaders: {}, errorMessage: null };

  assert.doesNotMatch(render(OperationRequest, { hub, value, onCopy() {} }), /Request details/);

  for (const responseStatus of [null, 200, 204, 400])
    assert.deepEqual(operationReviewDocuments({ ...value, responseStatus }), []);
});
