import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText } from './support/render.mjs';
import { evmUnits } from '../src/util/evm-review.ts';
import { parseJson } from '../src/util/json.ts';
import { decodedPreview } from '../src/util/transaction-review.ts';

const { RequestSummary } = await import('../src/component/operation/RequestSummary.tsx');

const request = { command: { type: 'evm.transaction', artifact: { message64: 'AQ==' } } };
const details = {
  type: '2',
  chainId: '1',
  nonce: '0',
  to: null,
  valueWei: '9007199254740993123456789',
  gasLimit: '21000',
  gasPriceWei: null,
  maxPriorityFeePerGasWei: '1',
  maxFeePerGasWei: '10',
  maximumFeeWei: '210000',
  selector: null,
  data: '0x',
  accessList: [{ address: '0x1234', storageKeys: ['0xabcd'] }]
};
const value = {
  format: 'evm.transaction',
  artifact: { message64: 'AQ==' },
  authorityRef: 'oci://registry/pinned',
  network: '1',
  details
};

test('EVM review retains exact integer strings, creation and access list details', () => {
  const preview = decodedPreview(value, request);

  assert.deepEqual(preview.details, details);
});
test('wrong-source and lossy decoded transactions cannot be reviewed', () => {
  assert.throws(() => decodedPreview({ format: 'evm.transaction', message64: 'AQ==', ...details }, request));
  assert.throws(() => decodedPreview({ ...value, artifact: { message64: 'Ag==' } }, request));
  assert.throws(() => decodedPreview({ ...value, details: { ...details, valueWei: 9007199254740992 } }, request));
  assert.throws(() =>
    decodedPreview({ ...value, details: { ...details, accessList: [{ address: 'x', storageKeys: [1] }] } }, request)
  );
});

test('declared ABI method and nested arguments retain their types and exact amounts', () => {
  const contractCall = {
    name: 'token',
    contract: '0x1234',
    method: 'transfer(address,uint256)',
    arguments: { to: '0xabcd', amount: '9007199254740993123456789', nested: ['1', { value: '2' }] }
  };
  const preview = decodedPreview({ ...value, details: { ...details, contractCall } }, request);

  assert.deepEqual(preview.details.contractCall, contractCall);
});

test('display units preserve every digit without floating point', () => {
  assert.equal(evmUnits('200000000000000', 18), '0.0002');
  assert.equal(evmUnits('2000000000', 9), '2');
  assert.equal(evmUnits('9007199254740993123456789', 18), '9007199.254740993123456789');
  assert.equal(evmUnits('0', 18), '0');
  assert.throws(() => evmUnits('1.2', 9));
});

const sender = '0x' + 'a'.repeat(40);
const recipient = '0x' + 'b'.repeat(40);
const nonce = '0x' + 'ab'.repeat(32);
const domain = { chainId: 11155111, name: 'Ether Mail', verifyingContract: '0x' + 'c'.repeat(40), version: '1' };

function authorizationSummary(type, artifact) {
  return visibleText(render(RequestSummary, { value: { command: { type, artifact } } }));
}

test('ERC-3009 leads with the actual effect, then parties, validity and contract details', () => {
  const value = parseJson('9007199254740993123456789');
  const fields = { domain, from: sender, to: recipient, value, nonce, validAfter: '1795520462', validBefore: 1796125322 };

  for (const [operation, heading] of [
    ['transferWithAuthorization', 'Authorize transfer'], ['receiveWithAuthorization', 'Authorize receipt']
  ]) {
    const text = authorizationSummary('evm.3009', { authorization: { ...fields, operation } });

    assert.ok(text.startsWith(heading + ' Amount in token base units 9,007,199,254,740,993,123,456,789 Recipient ' + recipient));
    assert.match(text, /Validity Valid after Nov 24, 2026.*UTC Valid before Dec 1, 2026.*UTC On-chain details/);
    assert.match(text, /Sepolia · Chain 11155111 Domain name Ether Mail Domain version 1/);
    assert.equal(text.includes('Can submit Recipient only'), operation === 'receiveWithAuthorization');
    assert.doesNotMatch(text, /Authorization ·|transferWithAuthorization|receiveWithAuthorization/);
  }

  const cancelled = authorizationSummary('evm.3009', {
    authorization: { operation: 'cancelAuthorization', domain, authorizer: sender, nonce }
  });

  assert.ok(cancelled.startsWith(`Cancel authorization Authorizer ${sender} Nonce ${nonce}`));
  assert.doesNotMatch(cancelled, /Authorize transfer|Amount|Validity|Recipient/);
});

test('permits show allowances, and zero-address delegation shows revocation and its chain scope', () => {
  const permit = authorizationSummary('evm.2612', {
    permit: { domain, owner: sender, spender: recipient, value: 123, nonce: 7, deadline: '1796125322' }
  });

  assert.ok(permit.startsWith(`Approve spending Allowance in token base units 123 Spender ${recipient}`));
  assert.match(permit, /Validity Valid until Dec 1, 2026.*UTC.*On-chain details/);

  const delegation = authorizationSummary('evm.7702', { authorization: { chainId: 11155111, address: recipient, nonce: 7 } });
  const revocation = authorizationSummary('evm.7702', { authorization: { chainId: 0, address: '0x' + '0'.repeat(40), nonce: 7 } });

  assert.equal(delegation, `Delegate account Delegate contract ${recipient} Network Sepolia · Chain 11155111 Nonce 7`);
  assert.equal(revocation, 'Revoke delegation Network All chains Nonce 7');
});

test('unrecognized authorization shapes retain the underlying fields', () => {
  const text = authorizationSummary('evm.3009', { authorization: { operation: 'futureOperation', other: 'example' } });

  assert.match(text, /Authorization · Operation futureOperation/);
  assert.match(text, /Authorization · Other example/);
  assert.doesNotMatch(text, /Authorize transfer|Cancel authorization/);
});
