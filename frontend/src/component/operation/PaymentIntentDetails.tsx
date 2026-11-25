import { PAYMENT_FIELD_LABELS } from '../../constant/payment-review.ts';
import { INLINE_INTENT_TOTALS, INTENT_LIST_THRESHOLD, PAYMENT_ACTION_LABELS } from '../../constant/transaction-preview.ts';
import type { JsonObject } from '../../model/hub.ts';
import type { PaymentPreviewAction, TransactionPreview } from '../../model/transaction-preview.ts';
import { text } from '../../util/json.ts';
import {
  paymentActions,
  paymentAmount,
  paymentDate,
  paymentFields,
  paymentMethod,
  paymentParty,
  paymentRecords
} from '../../util/payment-review.ts';
import { IntentFields } from './IntentFields.tsx';
import { IntentListReview } from './IntentListReview.tsx';
import { PaymentDelegationDetails } from './PaymentDelegationDetails.tsx';

export function PaymentIntentDetails({ value }: { value: TransactionPreview }) {
  const { format, details } = value;
  const actions = paymentActions(details);
  const [first] = actions;
  const single = actions.length === 1;
  const compact = actions.length >= INTENT_LIST_THRESHOLD;
  const summary = paymentFields(details.request);
  const totals = summary.allAmountsKnown === true
    ? Object.entries(paymentFields(summary.totals)).sort().flatMap(([currency, amount]) => paymentAmount(amount, currency) ?? [])
    : [];
  const visibleTotals = compact ? totals.slice(0, INLINE_INTENT_TOTALS) : totals;
  const remaining = totals.length - visibleTotals.length;

  return (
    <>
      {single ? <PaymentAction action={first} format={format} single /> : (
        <>
          <header class="intent-heading">
            <h3>{compact ? 'Payment actions' : `${actions.length} payment actions`}</h3>
            {visibleTotals.length > 0 && (
              <p class="intent-caption">{totals.length === 1 ? 'Payment total' : 'Totals by currency'}</p>
            )}
            {visibleTotals.length === 1 && <p class="intent-total"><bdi>{visibleTotals[0]}</bdi></p>}
            {visibleTotals.length > 1 && (
              <ul class="intent-values intent-totals" role="list">
                {visibleTotals.map((amount) => (
                  <li class="intent-action-value" key={amount}><bdi>{amount}</bdi></li>
                ))}
              </ul>
            )}
            {remaining > 0 && <p class="intent-caption">+{remaining} {remaining === 1 ? 'currency' : 'currencies'}</p>}
          </header>
          <IntentListReview title="Payment actions" count={actions.length}>
            {() => (
              <>
                <ol class="intent-actions intent-actions-ordered">
                  {actions.map((action, index) => (
                    <li key={index}><PaymentAction action={action} format={format} /></li>
                  ))}
                </ol>
                {remaining > 0 && (
                  <div class="intent-section">
                    <h4>Totals by currency</h4>
                    <ul class="intent-values" role="list">
                      {totals.map((amount) => <li key={amount}><bdi>{amount}</bdi></li>)}
                    </ul>
                  </div>
                )}
              </>
            )}
          </IntentListReview>
        </>
      )}
      <IntentFields format={format} fields={{ expires: paymentDate(details.expiresAt) }} />
    </>
  );
}

function PaymentAction({ action, format, single = false }: { action: PaymentPreviewAction; format: string; single?: boolean }) {
  const label = PAYMENT_ACTION_LABELS[action.kind];
  const payment = paymentFields(action.payment);
  const checkout = paymentFields(action.checkout);
  const payee = paymentFields(payment.payee);
  const merchant = paymentFields(checkout.merchant);
  const samePayee = !!payee.id && merchant.id === payee.id && merchant.website === payee.website && merchant.name === payee.name;
  const ap2 = format === 'ap2.mandate';

  const amount = paymentAmount(payment.amount, payment.currency);
  const total = ap2 ? paymentRecords(checkout.totals).find((entry) => entry.type === 'total') : undefined;
  const checkoutTotal = total ? paymentAmount(total.amount, checkout.currency) : null;
  const headline = amount ?? checkoutTotal;
  const lines = paymentRecords(checkout.line_items).filter((line) => typeof paymentFields(line.item).title === 'string');

  const facts: JsonObject = {
    payee: paymentParty(payee),
    payeeWebsite: payee.website,
    [action.kind === 'checkout' ? 'merchant' : 'checkoutMerchant']: samePayee ? null : paymentParty(merchant),
    merchantWebsite: samePayee ? null : merchant.website,
    checkoutTotal: checkoutTotal && amount && checkoutTotal !== amount ? checkoutTotal : null,
    paymentMethod: paymentMethod(payment.instrument),
    scheduledFor: paymentDate(payment.execution_date)
  };

  return (
    <div class="intent-action">
      <header class="intent-heading">
        {single ? <h3>{label}</h3> : <h4>{label}</h4>}
        {headline && <p class={single ? 'intent-total' : 'intent-action-value'}><bdi>{headline}</bdi></p>}
      </header>
      {action.kind === 'delegation' ? <PaymentDelegationDetails value={action.delegation} format={format} /> : (
        <div class="intent-section">
          <IntentFields format={format} labels={PAYMENT_FIELD_LABELS} fields={facts} />
          {!!lines.length && (
            <div>
              <h5>Items</h5>
              <IntentListReview title="Items" count={lines.length}>
                {() => (
                  <ul class="intent-values" role="list">
                    {lines.map((line, index) => (
                      <li key={index}><bdi>{text(line.quantity)} × {text(paymentFields(line.item).title)}</bdi></li>
                    ))}
                  </ul>
                )}
              </IntentListReview>
            </div>
          )}
          {action.kind === 'checkout' && !ap2 && <p class="muted">See the checkout in Data.</p>}
        </div>
      )}
    </div>
  );
}
