import { PAYMENT_CALENDAR_DATE } from '../constant/payment-review.ts';
import { PAYMENT_ACTION_LABELS, PAYMENT_PREVIEW_FORMATS, UNSIGNED_QUANTITY } from '../constant/transaction-preview.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { PaymentPreviewAction } from '../model/transaction-preview.ts';
import { evmUnits } from './evm-review.ts';
import { object, text } from './json.ts';
import { timestamp } from './time.ts';

export function isPaymentPreview(format: string): format is keyof typeof PAYMENT_PREVIEW_FORMATS {
  return Object.hasOwn(PAYMENT_PREVIEW_FORMATS, format);
}

export function paymentActions(details: JsonObject): PaymentPreviewAction[] {
  if (!Array.isArray(details.actions) || !details.actions.length) throw new Error('Missing payment actions.');

  return details.actions.map((value) => {
    const action = object(value);
    const kind = action.kind;

    if (typeof kind !== 'string' || !Object.hasOwn(PAYMENT_ACTION_LABELS, kind)) throw new Error('Invalid payment action.');

    if (kind === 'purchase' || kind === 'payment') {
      const payment = object(action.payment);

      if (!paymentAmount(payment.amount, payment.currency) || !Object.keys(object(payment.payee)).length) {
        throw new Error('Invalid payment amount or payee.');
      }
    }

    if (kind === 'purchase' || kind === 'checkout') object(action.checkout);

    if (kind === 'delegation') {
      const delegation = object(action.delegation);

      object(delegation.checkout);
      object(delegation.payment);
    }

    return action as PaymentPreviewAction;
  });
}

export function paymentAmount(amount: Json, currency: Json): string | null {
  if (typeof currency !== 'string' || typeof amount !== 'string') return null;

  if (!UNSIGNED_QUANTITY.test(amount) || !/^[A-Z]{3}$/.test(currency)) return null;

  if (!Intl.supportedValuesOf('currency').includes(currency)) return `${amount} ${currency} minor units`;

  const digits = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits;

  return `${evmUnits(amount, digits ?? 2)} ${currency}`;
}

export function paymentFields(value: Json): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

export function paymentRecords(value: Json): JsonObject[] {
  return Array.isArray(value) ? value.map(paymentFields) : [];
}

export function paymentParty(value: Json): string | null {
  const party = paymentFields(value);

  return text(party.name, '') || text(party.id, '') || null;
}

export function paymentMethod(value: Json): string | null {
  const { name, id, type } = paymentFields(value);
  const title = text(name, '') || text(id, '') || text(type, '');

  return type && title !== type ? `${title} (${text(type)})` : title || null;
}

export function paymentDate(value: Json): string | null {
  if (typeof value !== 'string') return null;

  if (!PAYMENT_CALENDAR_DATE.test(value)) return timestamp(value);

  const date = new Date(value);

  return Number.isFinite(date.getTime())
    ? new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeZone: 'UTC' }).format(date)
    : '—';
}
