import assert from 'node:assert/strict';
import test from 'node:test';
import { JSDOM } from 'jsdom';
import { render, visibleText } from './support/render.mjs';

const { TransactionReview } = await import('../src/component/operation/TransactionReview.tsx');

function preview(format, details) {
  const dom = new JSDOM(render(TransactionReview, { value: { format, details, network: null } }));

  return dom.window.document;
}

test('AP2 gives each purchase its own amount and payee, with the total prominently displayed', () => {
  const doc = preview('ap2.mandate', {
    request: { allAmountsKnown: true, totals: { USD: '5500' } },
    actions: [
      {
        kind: 'purchase',
        payment: { amount: '3500', currency: 'USD', payee: { id: 'office', name: 'Office shop' } },
        checkout: {
          merchant: { id: 'office', name: 'Office shop' }, currency: 'USD',
          totals: [{ type: 'total', amount: '3500' }],
          line_items: [{ quantity: '2', item: { title: 'Paper' } }]
        }
      },
      {
        kind: 'purchase',
        payment: { amount: '2000', currency: 'USD', payee: { id: 'parts', name: 'Parts store' } },
        checkout: {
          merchant: { id: 'marketplace', name: 'Marketplace' }, currency: 'USD',
          totals: [{ type: 'total', amount: '1900' }]
        }
      }
    ]
  });

  assert.equal(doc.querySelector('.intent-total').textContent, '55 USD');
  const [first, second] = [...doc.querySelectorAll('ol > li')].map((li) => visibleText(li.innerHTML));

  assert.match(first, /Authorize purchase 35 USD Payee Office shop Items 2 × Paper/);
  assert.match(second, /Authorize purchase 20 USD Payee Parts store Checkout merchant Marketplace Checkout total 19 USD/);
});

test('Mastercard delegation shows recipients and limits without displaying a payable total', () => {
  const doc = preview('mcintent.mandate', {
    actions: [{
      kind: 'delegation',
      delegation: {
        checkout: { constraints: [] },
        payment: { constraints: [
          { type: 'mandate.payment.allowed_payees', allowed: [{ name: 'Office shop' }] },
          { type: 'mandate.payment.amount_range', currency: 'JPY', min: '100', max: '2000' },
          { type: 'mandate.payment.budget', currency: 'JPY', max: '6000' },
          { type: 'mandate.payment.agent_recurrence', frequency: 'ON_DEMAND', start_date: '2026-11-23', end_date: '2026-11-30' },
          { type: 'mandate.payment.reference', conditional_transaction_id: 'linked-checkout' }
        ] }
      }
    }]
  });

  assert.equal(doc.querySelector('h3').textContent, 'Delegate purchasing');
  assert.equal(doc.querySelector('.intent-total'), null);
  assert.match(visibleText(doc.body.innerHTML), /Allowed payees Office shop/);
  assert.match(visibleText(doc.body.innerHTML), /Minimum per payment 100 JPY Maximum per payment 2000 JPY Maximum budget 6000 JPY/);
  const dates = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' });

  assert.ok(visibleText(doc.body.innerHTML).includes(
    `Frequency On demand Starts ${dates.format(new Date('2026-11-23'))} Ends ${dates.format(new Date('2026-11-30'))}`
  ));
  assert.doesNotMatch(doc.body.textContent, /linked-checkout/);
});

test('compact delegation keeps the financial limits in the summary', () => {
  const doc = preview('mcintent.mandate', {
    actions: [{
      kind: 'delegation',
      delegation: {
        checkout: { constraints: [
          { type: 'mandate.checkout.line_items', items: [{ quantity: '3', acceptable_items: [] }] },
          { type: 'mandate.checkout.allowed_merchants', allowed: [{ name: 'Office shop' }] }
        ] },
        payment: { constraints: [
          { type: 'mandate.payment.allowed_payees', allowed: [{ name: 'Office shop' }] },
          { type: 'mandate.payment.amount_range', currency: 'USD', max: '8000' },
          { type: 'mandate.payment.budget', currency: 'USD', max: '24000' }
        ] }
      }
    }]
  });

  assert.match(visibleText(doc.body.innerHTML), /Maximum per payment 80 USD Maximum budget 240 USD View 5 limits/);
});

test('five payment actions fit alongside the request total', () => {
  const doc = preview('ap2.mandate', {
    request: { allAmountsKnown: true, totals: { USD: '5500' } },
    actions: Array.from({ length: 5 }, (_, index) => ({
      kind: 'payment',
      payment: { amount: '1100', currency: 'USD', payee: { name: `Payee ${index + 1}` } }
    }))
  });

  assert.equal(doc.querySelector('.intent-total').textContent, '55 USD');
  assert.equal(doc.querySelector('[aria-haspopup="dialog"]').textContent.trim(), 'View 5 payment actions');
  assert.doesNotMatch(doc.body.textContent, /Payee 1/);
});

test('a checkout with a long item list stays compact', () => {
  const doc = preview('ap2.mandate', {
    actions: [{
      kind: 'checkout',
      checkout: {
        merchant: { name: 'Office shop' },
        line_items: Array.from({ length: 5 }, (_, index) => ({
          quantity: '1', item: { title: `Product ${index + 1}` }
        }))
      }
    }]
  });

  assert.match(visibleText(doc.body.innerHTML), /Office shop Items View 5 items/);
  assert.doesNotMatch(doc.body.textContent, /Product 1/);
});
