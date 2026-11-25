import assert from 'node:assert/strict';
import test from 'node:test';
import { h } from 'preact';
import { renderToString } from 'preact-render-to-string';
import './support/render.mjs';
import { explorerUrl } from '../src/util/explorer.ts';

const { EvmTransactionDetails } = await import('../src/component/operation/EvmTransactionDetails.tsx');
const { DecodedTransactionDetails } = await import('../src/component/operation/DecodedTransactionDetails.tsx');
const { ExplorerValue } = await import('../src/component/operation/ExplorerValue.tsx');

const address = '0x' + '11'.repeat(20);
const explorer = {
  name: 'Configured explorer',
  urls: { [address]: `https://explorer.test/address/${address}?network=test` }
};

test('only configured HTTP(S) explorer URLs become links and cannot inject credentials or scripts', () => {
  assert.equal(explorerUrl(explorer, address), explorer.urls[address]);
  assert.equal(explorerUrl(null, address), null);
  assert.equal(explorerUrl(explorer, 'other address'), null);

  for (const url of [
    'javascript:alert(1)',
    'data:text/html,hello',
    'file:///tmp/file',
    '//evil.test/address',
    'https://user:secret@evil.test/address'
  ]) {
    assert.equal(explorerUrl({ ...explorer, urls: { [address]: url } }, address), null);
  }

  const html = renderToString(h(ExplorerValue, { value: address, explorer }));

  assert.match(html, /target="_blank"/);
  assert.match(html, /rel="noopener noreferrer"/);
  assert.match(html, /Open in Configured explorer/);
  assert.match(html, /no-referrer/);
  assert.doesNotMatch(renderToString(h(ExplorerValue, { value: address })), /<a /);
});

test('EVM contract and ABI recipient use explorer links without changing displayed bytes', () => {
  const value = {
    explorer,
    format: 'evm.transaction',
    to: address,
    chainId: '1',
    type: '2',
    data: '0xa9059cbb',
    nonce: '0',
    valueWei: '0',
    maximumFeeWei: '100',
    gasLimit: '21000',
    gasPriceWei: null,
    maxFeePerGasWei: '1',
    maxPriorityFeePerGasWei: '1',
    accessList: [{ address, storageKeys: ['0x1234'] }],
    contractCall: {
      name: 'token',
      contract: address,
      method: 'transfer(address,uint256)',
      arguments: { to: address, amount: '1000000' }
    }
  };
  const preview = {
    format: 'evm.transaction',
    artifact: { message64: 'AQ==' },
    authorityRef: 'oci://registry/pinned',
    network: '1',
    explorer,
    details: value
  };
  const html = renderToString(h(EvmTransactionDetails, { value: preview }));

  assert.equal((html.match(/class="explorer-link"/g) ?? []).length, 2);
  assert.match(html, /1000000/);
  assert.match(html, new RegExp(address));
});

for (const format of [
  'bitcoin.transaction',
  'xlm.transaction',
  'tron.transaction',
  'solana.transaction',
  'xrp.transaction'
]) {
  test(`${format} recipients link through shared explorer metadata`, () => {
    const hash = 'ab'.repeat(32);
    const nativeExplorer = {
      name: 'Configured explorer',
      urls: { recipient: 'https://explorer.test/#/address/recipient', [hash]: `https://explorer.test/tx/${hash}` }
    };
    const value = {
      format,
      explorer: nativeExplorer,
      network: null,
      authorityRef: 'oci://registry/pinned',
      artifact: {},
      details: {
        effects: [{ type: 'native.transfer', to: 'recipient', amount: '9007199254740993123456789' }],
        outputs: [{ address: 'recipient', amount: '100' }],
        inputs: [{ prevTxId: hash, willSign: true }]
      }
    };
    const html = renderToString(h(DecodedTransactionDetails, { value }));

    assert.match(html, /href="https:\/\/explorer.test\/#\/address\/recipient"/);
    if (format === 'bitcoin.transaction') {
      assert.match(html, new RegExp(`href="https://explorer.test/tx/${hash}"`));
      assert.match(html, /0\.000001 BTC/);
    } else {
      assert.doesNotMatch(html, new RegExp(hash));
    }
  });
}
