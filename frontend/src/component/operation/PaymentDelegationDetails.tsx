import { PAYMENT_FIELD_LABELS, PAYMENT_FREQUENCIES } from '../../constant/payment-review.ts';
import { INTENT_LIST_THRESHOLD } from '../../constant/transaction-preview.ts';
import type { Json, JsonObject } from '../../model/hub.ts';
import { text } from '../../util/json.ts';
import {
  paymentAmount,
  paymentDate,
  paymentFields,
  paymentMethod,
  paymentParty,
  paymentRecords
} from '../../util/payment-review.ts';
import { IntentFields } from './IntentFields.tsx';
import { IntentListReview } from './IntentListReview.tsx';

export function PaymentDelegationDetails({ value, format }: { value: Json; format: string }) {
  const { checkout, payment } = paymentFields(value);
  const terms = paymentFields(payment);
  const constraints = [...paymentRecords(paymentFields(checkout).constraints), ...paymentRecords(terms.constraints)]
    .map(constraintFacts)
    .filter((entry) => Object.values(entry).some((value) => value != null));
  const limits = {
    maximumAmount: singleLimit(constraints, 'maximumAmount'),
    maximumBudget: singleLimit(constraints, 'maximumBudget')
  };

  return (
    <div class="intent-section">
      <IntentFields format={format} labels={PAYMENT_FIELD_LABELS} fields={{ paymentMethod: paymentMethod(terms.payment_instrument) }} />
      <IntentListReview
        title="Delegation limits"
        count={constraints.length}
        items="limits"
        summary={<IntentFields format={format} labels={PAYMENT_FIELD_LABELS} fields={limits} />}
      >
        {() => constraints.map((fields, index) => (
          <IntentFields key={index} format={format} labels={PAYMENT_FIELD_LABELS} fields={fields} />
        ))}
      </IntentListReview>
    </div>
  );
}

function singleLimit(constraints: JsonObject[], name: string): Json {
  const values = [...new Set(constraints.map((item) => item[name]).filter((value) => typeof value === 'string'))];

  return values.length === 1 ? values[0] : null;
}

function constraintFacts(value: JsonObject): JsonObject {
  const { allowed, currency, min, max } = value;
  const type = text(value.type, '').replace(/^mandate\./, '');

  switch (type) {
    case 'checkout.allowed_merchants':
      return { allowedMerchants: paymentRecords(allowed).flatMap(partyLabel) };
    case 'payment.allowed_payees':
      return { allowedPayees: paymentRecords(allowed).flatMap(partyLabel) };
    case 'payment.allowed_payment_instruments':
      return { allowedMethods: paymentRecords(allowed).map(paymentMethod) };
    case 'payment.allowed_pisps':
      return { allowedProviders: paymentRecords(allowed).flatMap(partyLabel) };
    case 'checkout.line_items':
      return { allowedItems: paymentRecords(value.items).map(allowedLine) };
    case 'payment.amount_range':
      return { minimumAmount: paymentAmount(min, currency), maximumAmount: paymentAmount(max, currency) };
    case 'payment.budget':
      return {
        minimumBudget: paymentAmount(min, currency),
        maximumBudget: paymentAmount(max, currency) ?? `${text(max)} ${text(currency)} minor units`
      };
    case 'payment.recurrence':
    case 'payment.agent_recurrence': {
      const frequency = text(value.frequency, '');

      return {
        frequency: Object.hasOwn(PAYMENT_FREQUENCIES, frequency) ? PAYMENT_FREQUENCIES[frequency] : frequency,
        maximumPayments: value.max_occurrences ?? value.number,
        validFrom: paymentDate(value.start_date),
        validUntil: paymentDate(value.end_date)
      };
    }
    case 'payment.execution_date':
      return { earliestPayment: paymentDate(value.not_before), latestPayment: paymentDate(value.not_after) };
    default:
      return {};
  }
}

function partyLabel(party: JsonObject): string[] {
  const name = paymentParty(party);
  const website = text(party.website, '');

  return name && website ? [`${name} (${website})`] : name || website ? [name || website] : [];
}

function allowedLine(line: JsonObject): Json {
  const titles = paymentRecords(line.acceptable_items).map((item) => text(item.title, text(item.id)));

  if (titles.length >= INTENT_LIST_THRESHOLD) return { quantity: line.quantity, acceptableItems: titles };

  return `${text(line.quantity)} × ${titles.length ? titles.join(' or ') : 'any item'}`;
}
