import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { render, visibleText } from './support/render.mjs';

const { DecodedTransactionDetails } = await import('../src/component/operation/DecodedTransactionDetails.tsx');
const { TransactionReview } = await import('../src/component/operation/TransactionReview.tsx');

function preview(format, details) {
  const dom = new JSDOM(render(DecodedTransactionDetails, { value: { format, details, network: null } }));
  return dom.window.document;
}

const payment = (to, amount, asset, destinationTag = null, from = 'sender') => ({
  type: 'native.transfer', asset, from, to, amount, destinationTag
});

test('journal previews leave the operation name to the page heading', () => {
  const cases = [
    ['bitcoin.transaction', 'intent', { outputs: [{ address: 'recipient', amount: '100000' }] }, 'Outputs'],
    ['x509.tbs-certificate', 'intent', { subject: { commonName: 'service' } }, null],
    ['evm.transaction', 'call', {
      to: 'target', data: '0xdeadbeef', chainId: '1', valueWei: '0', maximumFeeWei: '1',
      contractCall: { method: 'setLimit(uint256)', arguments: { amount: '40' } }
    }, 'setLimit'],
    ['solana.transaction', 'call', {
      effects: [{ type: 'program.call', contract: 'program-address', name: 'set_limit' }]
    }, 'set_limit']
  ];

  for (const [format, pageHeading, details, heading] of cases) {
    const { document } = new JSDOM(render(TransactionReview, {
      value: { format, details, network: null }, pageHeading
    })).window;

    assert.equal(document.querySelector('h3')?.textContent ?? null, heading, format);
    if (pageHeading === 'call') {
      assert.equal(document.querySelector('h3.intent-method').textContent, heading);
      assert.ok(document.querySelector('h3').compareDocumentPosition(document.querySelector('dt')) &
        document.defaultView.Node.DOCUMENT_POSITION_FOLLOWING);
    }
  }

  assert.equal(preview('bitcoin.transaction', { outputs: [] }).querySelector('h3').textContent, 'Bitcoin transaction');
});

test('a single native payment highlights the amount once and keeps a zero tag', () => {
  const doc = preview('xrp.transaction', {
    type: 'payment', account: 'sender', fee: '10', effects: [payment('recipient', '1000000', 'xrp', '0')]
  });

  assert.equal(doc.querySelector('h3').textContent, 'Send funds');
  assert.equal(doc.querySelector('.intent-total').textContent, '1 XRP');
  assert.equal(doc.querySelector('.intent-action').textContent.match(/1 XRP/g)?.length, 1);
  assert.match(visibleText(doc.body.innerHTML), /To recipient Destination tag 0 Source sender Fee 0.00001 XRP/);
});

test('Stellar preserves operation order, separate sources and amounts while counting only operations', () => {
  const doc = preview('xlm.transaction', {
    type: 'fee_bump', fee: '300', source: 'sender', feeSource: 'sponsor',
    body: { memo: { discriminant: 'MEMO_NONE' } }, effects: [
      { type: 'xlm.fee_bump' },
      payment('first', '17500000', 'xlm'),
      payment('second', '8500000', 'xlm', null, 'another-sender'),
      { type: 'xlm.change_trust' }
    ]
  });

  const rows = [...doc.querySelectorAll('ol > li')].map((row) => visibleText(row.innerHTML));

  assert.equal(doc.querySelector('.intent-caption').textContent, '3 operations');
  assert.deepEqual(rows.slice(0, 2), ['Send funds 1.75 XLM To first', 'Send funds 0.85 XLM To second From another-sender']);
  assert.match(rows[2], /Additional action.*xlm.change_trust.*Review this action in Data/);
  assert.match(visibleText(doc.body.innerHTML), /Fee source sponsor Fee bump 0.00003 XLM/);
  assert.doesNotMatch(visibleText(doc.body.innerHTML), /Memo|MEMO_NONE/);
});

test('XRP Batch shows each recipient and tag next to its amount in wire order', () => {
  const doc = preview('xrp.transaction', {
    type: 'batch', account: 'sender', fee: '40', flags: '65536', effects: [
      payment('first', '1200000', 'xrp', '0'), payment('second', '2350000', 'xrp', '42')
    ]
  });

  assert.equal(doc.querySelector('h3').textContent, 'Batch payment');
  assert.equal(doc.querySelector('.intent-caption').textContent, '2 payments');
  assert.match(visibleText(doc.body.innerHTML), /Execution All or nothing/);
  assert.deepEqual([...doc.querySelectorAll('ol > li')].map((row) => visibleText(row.innerHTML)), [
    'Send funds 1.2 XRP To first Destination tag 0',
    'Send funds 2.35 XRP To second Destination tag 42'
  ]);
});

test('declared contract calls show the method, contract and exact arguments', () => {
  for (const [format, label, method, arguments_, expected] of [
    ['xlm.transaction', 'Soroban contract call', 'set_limit', { period: 'daily', amount: '40' }, /Period daily Amount 40/],
    ['tron.transaction', 'Call contract', 'transfer', { to: 'recipient', amount: '9007199254740993' },
      /Recipient recipient Amount \(raw units\) 9007199254740993/]
  ]) {
    const doc = preview(format, {
      effects: [{ type: 'contract.call', contract: 'target-contract', method, arguments: arguments_ }]
    });

    assert.equal(doc.querySelector('h3.intent-method').textContent, method);
    assert.equal(doc.querySelector('.intent-call-heading .intent-caption').textContent, label);
    const text = visibleText(doc.body.innerHTML);

    assert.match(text, expected);
    assert.ok(text.indexOf('Arguments') < text.indexOf('Contract target-contract'));
  }
});

test('Solana shows ordered SOL transfers with fee settings and keeps program names distinct from discriminators', () => {
  const doc = preview('solana.transaction', {
    feePayer: 'sender', computeUnitLimit: '200000', computeUnitPrice: '1000',
    effects: [payment('first', '250000000', 'sol'), payment('second', '125000000', 'sol')]
  });

  assert.equal(doc.querySelector('.intent-caption').textContent, '2 actions');
  assert.deepEqual([...doc.querySelectorAll('ol > li')].map((row) => visibleText(row.innerHTML)), [
    'Send funds 0.25 SOL To first',
    'Send funds 0.125 SOL To second'
  ]);
  assert.match(visibleText(doc.body.innerHTML), /Fee payer sender.*1000.*200000/);

  const program = preview('solana.transaction', {
    computeUnitPrice: '0',
    effects: [{
      type: 'program.call', contract: 'program-address', method: '0102', name: 'set_limit',
      arguments: { amount: '40' },
      accounts: { authority: { address: 'signer-address', signer: true, writable: true } }
    }]
  });

  assert.equal(program.querySelector('.intent-method').textContent, 'set_limit');
  assert.match(visibleText(program.body.innerHTML), /Arguments Amount 40 Program program-address Accounts.*signer-address/);
  assert.doesNotMatch(visibleText(program.body.innerHTML), /0102|Priority fee rate/);

  const calls = preview('solana.transaction', {
    effects: ['set_limit', 'reset_limit'].map((name) => ({ type: 'program.call', contract: 'program-address', name }))
  });

  assert.deepEqual([...calls.querySelectorAll('ol > li h4.intent-method')].map((heading) => heading.textContent), [
    'set_limit', 'reset_limit'
  ]);
});

test('Bitcoin summarizes five outputs and keeps four inline', () => {
  const outputs = Array.from({ length: 5 }, (_, index) => ({ address: `recipient-${index}`, amount: '25000000' }));
  const small = preview('bitcoin.transaction', { outputs: outputs.slice(0, 4) });
  const large = preview('bitcoin.transaction', { outputs, fee: '1000' });

  assert.equal(small.querySelectorAll('ol > li').length, 4);
  assert.equal(small.querySelector('[aria-haspopup="dialog"]'), null);
  assert.equal(large.querySelector('.intent-total').textContent, '1.25 BTC');
  assert.equal(large.querySelector('.intent-caption').textContent, 'Total outputs');
  assert.match(visibleText(large.body.innerHTML), /Total outputs 1.25 BTC View 5 outputs Fee 0.00001 BTC/);
  assert.doesNotMatch(large.body.textContent, /recipient-/);
});

test('a compact XRP batch preserves quantities beyond the safe integer range', () => {
  const effects = [payment('large', '9007199254740993', 'xrp')];
  effects.push(...Array.from({ length: 4 }, (_, index) => payment(`small-${index}`, '1', 'xrp')));
  const doc = preview('xrp.transaction', { type: 'batch', effects });

  assert.equal(doc.querySelector('.intent-total').textContent, '9007199254.740997 XRP');
  assert.match(visibleText(doc.body.innerHTML), /View 5 transfers/);
});

test('Solana keeps asset totals separate and leaves a non-transfer action in the review', () => {
  const transfers = Array.from({ length: 3 }, (_, index) => payment(`sol-${index}`, '500000000', 'sol'));
  const token = {
    type: 'spl.transfer', mint: 'mint-1', destinationAccount: 'token-account', amount: '250', decimals: '2'
  };
  const doc = preview('solana.transaction', {
    effects: [...transfers, { type: 'spl.ata.create', account: 'new-token-account' }, token, token]
  });

  assert.deepEqual([...doc.querySelectorAll('.intent-totals .intent-action-value')].map((row) => row.textContent), [
    '1.5 SOL', '5 tokens'
  ]);
  assert.match(visibleText(doc.body.innerHTML), /Mint mint-1 View 5 transfers Other actions Create token account Account new-token-account/);
  assert.equal(doc.querySelector('ol > li').value, 4);
});

test('Stellar totals distinguish issued assets with the same code', () => {
  const issued = (issuer) => ({
    type: 'xlm.asset.transfer', to: 'recipient', amount: '10000000',
    asset: { alpha_num4: { asset_code: '55534400', issuer } }
  });
  const doc = preview('xlm.transaction', {
    effects: [issued('issuer-1'), issued('issuer-1'), issued('issuer-2'), issued('issuer-2'), issued('issuer-2')]
  });

  assert.match(visibleText(doc.body.innerHTML), /Totals by asset 2 USD Issuer issuer-1 3 USD Issuer issuer-2 View 5 transfers/);
});
