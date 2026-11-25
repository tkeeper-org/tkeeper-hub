import assert from 'node:assert/strict';
import test from 'node:test';
import { parseJson } from '../src/util/json.ts';
import { PREVIEW_FORMATS } from '../src/constant/transaction-preview.ts';
import { isPaymentPreview } from '../src/util/payment-review.ts';
import { decodedPreview, previewAmount, requiresTransactionReview } from '../src/util/transaction-review.ts';

for (const format of Object.keys(PREVIEW_FORMATS).filter((format) => format !== 'evm.transaction')) {
  test(`${format} binds every artifact field and preserves exact decoded values`, () => {
    const quantity = '18446744073709551615';
    const payment = isPaymentPreview(format);
    const artifact =
      payment
        ? { mode: 'PAYMENTS', signingInput: 'header.payload', disclosures: ['encoded'] }
        : format === 'bitcoin.transaction'
        ? { transaction64: 'AQ==', previousTransactions64: ['Ag=='], input: 0 }
        : format === 'xlm.transaction'
          ? { transaction: 'AQ==', networkPassphrase: 'test network' }
          : format === 'x509.tbs-certificate'
            ? { der64: 'AQ==' }
            : { transaction: 'AQ==' };
    const request = { command: { type: format, artifact } };
    const preview = {
      format,
      artifact: Object.fromEntries(Object.entries(artifact).reverse()),
      authorityRef: 'oci://registry/repo@sha256:abc',
      network: null,
      details: payment
        ? { actions: [{ kind: 'payment', payment: { amount: quantity, currency: 'USD', payee: { id: 'store' } } }] }
        : { fee: '10', effects: [{ amount: quantity, destinationTag: '0' }] }
    };

    assert.ok(requiresTransactionReview(request));
    const decoded = decodedPreview(preview, request).details;

    assert.equal(payment ? decoded.actions[0].payment.amount : decoded.effects[0].amount, quantity);
    assert.throws(() => decodedPreview({ ...preview, artifact: { ...artifact, changed: true } }, request));
    assert.throws(() => decodedPreview({ ...preview, details: { amount: 9007199254740992 } }, request));
    assert.throws(() => decodedPreview({ ...preview, details: {} }, request));
    assert.throws(() => decodedPreview({ ...preview, format: 'unexpected' }, request));
  });
}

test('artifact binding preserves exact numeric values and rejects numeric decoded fields', () => {
  const format = 'bitcoin.transaction';
  const artifact = parseJson('{"input":9007199254740993}');
  const request = { command: { type: format, artifact } };
  const preview = { format, artifact, authorityRef: 'oci://registry/pinned', network: null, details: { fee: '10' } };

  assert.equal(
    decodedPreview({ ...preview, artifact: parseJson('{"input":9007199254740993.0}') }, request).details.fee,
    '10'
  );
  assert.throws(
    () => decodedPreview({ ...preview, artifact: parseJson('{"input":9007199254740995}') }, request),
    /does not match/
  );
  assert.throws(
    () => decodedPreview({ ...preview, details: parseJson('{"nested":[{"amount":9007199254740993}]}') }, request),
    /exact strings/
  );
});

test('preview requirements and exact native fee units are shared by all entry points', () => {
  assert.equal(requiresTransactionReview({ command: { type: 'arbitrary' } }), false);
  assert.equal(requiresTransactionReview(undefined), false);
  assert.equal(previewAmount('bitcoin.transaction', 'fee', '1000'), '0.00001 BTC');
  assert.equal(previewAmount('xlm.transaction', 'fee', '100'), '0.00001 XLM');
  assert.equal(previewAmount('tron.transaction', 'feeLimit', '1000000'), '1 TRX');
  assert.equal(previewAmount('xrp.transaction', 'fee', '10'), '0.00001 XRP');
});

test('native transfer units retain uint64 precision and never infer token decimals', () => {
  assert.equal(
    previewAmount('solana.transaction', 'amount', '18446744073709551615', 'sol'),
    '18446744073.709551615 SOL'
  );
  assert.equal(previewAmount('tron.transaction', 'amount', '21750000', 'trx'), '21.75 TRX');
  assert.equal(previewAmount('tron.transaction', 'amount', '21750000', 'token'), '21750000');
});
