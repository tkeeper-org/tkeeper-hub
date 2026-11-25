import test from 'node:test';
import assert from 'node:assert/strict';
import { h, Fragment } from 'preact';
import { selectOptions, filterSelectOptions } from '../src/util/select.ts';

test('select options retain native values, grouped labels, descriptions and inherited disabled choices', () => {
  const children = [
    h('option', { value: '' }, 'Choose'),
    h('optgroup', { label: 'Payments' }, [
      h('option', { value: 'amount', title: 'Exact amount in major currency units' }, 'Amount is at most'),
      h('option', { value: 'old', disabled: true }, 'Old check')
    ]),
    h(Fragment, {}, h('optgroup', { label: 'Retired', disabled: true }, h('option', {}, 'Legacy')))
  ];

  assert.deepEqual(selectOptions(children), [
    { value: '', label: 'Choose', group: '', description: '', disabled: false },
    {
      value: 'amount',
      label: 'Amount is at most',
      group: 'Payments',
      description: 'Exact amount in major currency units',
      disabled: false
    },
    { value: 'old', label: 'Old check', group: 'Payments', description: '', disabled: true },
    { value: 'Legacy', label: 'Legacy', group: 'Retired', description: '', disabled: true }
  ]);
});

test('select search matches independent words across labels, groups, descriptions and values', () => {
  const rows = selectOptions(
    h('optgroup', { label: 'Payments' }, [
      h('option', { value: 'payment.amountAtMost', title: 'Limit in USD or another currency' }, 'Amount is at most'),
      h('option', { value: 'payment.payeeIs' }, 'Recipient is')
    ])
  );

  assert.equal(filterSelectOptions(rows, '  usd  amount PAYMENTS ').length, 1);
  assert.equal(filterSelectOptions(rows, 'payment.payeeIs')[0].label, 'Recipient is');
  assert.equal(filterSelectOptions(rows, 'missing').length, 0);
  assert.equal(filterSelectOptions(rows, '').length, 2);
});
