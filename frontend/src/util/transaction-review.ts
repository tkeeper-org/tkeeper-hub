import { CAMEL_CASE_PATTERN } from '../constant/schema.ts';
import { FIRST_CHARACTER } from '../constant/text.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { TransactionPreview } from '../model/transaction-preview.ts';
import {
  PREVIEW_FORMATS,
  PREVIEW_LABELS,
  PREVIEW_NATIVE_UNITS,
  PREVIEW_ASSET_UNITS,
  UNSIGNED_QUANTITY
} from '../constant/transaction-preview.ts';
import { object } from './json.ts';
import { decimalIdentity, isJsonNumber, jsonNumberSource } from './json-number.ts';
import { evmUnits, validateEvmDetails } from './evm-review.ts';
import { isPaymentPreview, paymentActions } from './payment-review.ts';

export function requiresTransactionReview(value: Json | undefined): value is JsonObject {
  if (!value || typeof value !== 'object') return false;

  if (Array.isArray(value)) return false;

  const command = value.command;

  return Boolean(
    command &&
      typeof command === 'object' &&
      !Array.isArray(command) &&
      typeof command.type === 'string' &&
      Object.hasOwn(PREVIEW_FORMATS, command.type)
  );
}

function canonical(value: Json): string {
  if (isJsonNumber(value)) return decimalIdentity(jsonNumberSource(value))!;

  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';

  if (value !== null && typeof value === 'object') {
    const fields = Object.keys(value).sort()
      .map((key) => JSON.stringify(key) + ':' + canonical(value[key]));

    return '{' + fields.join(',') + '}';
  }

  return JSON.stringify(value);
}

export function decodedPreview(value: Json, request: JsonObject): TransactionPreview {
  const preview = object(value);
  const command = object(request.command);

  if (preview.format !== command.type || !Object.hasOwn(PREVIEW_FORMATS, String(preview.format))) {
    throw new Error('Unexpected intent preview format.');
  }

  if (canonical(object(preview.artifact)) !== canonical(object(command.artifact))) {
    throw new Error('Decoded artifact does not match the request.');
  }

  if (typeof preview.authorityRef !== 'string' || !preview.authorityRef) throw new Error('Invalid authority preview.');

  if (preview.network !== null && typeof preview.network !== 'string') throw new Error('Invalid authority preview.');

  const details = object(preview.details);

  function exact(item: Json): boolean {
    if (isJsonNumber(item)) return false;

    const scalar = typeof item === 'string' || typeof item === 'boolean';

    if (item === null || scalar) return true;

    if (Array.isArray(item)) return item.every(exact);

    return typeof item === 'object' && Object.values(item).every(exact);
  }

  if (!Object.keys(details).length || !exact(details)) throw new Error('Decoded quantities must be exact strings.');

  if (preview.format === 'evm.transaction') validateEvmDetails(details);
  if (typeof preview.format === 'string' && isPaymentPreview(preview.format)) paymentActions(details);

  return preview as TransactionPreview;
}

export function previewLabel(name: string): string {
  if (Object.hasOwn(PREVIEW_LABELS, name)) return PREVIEW_LABELS[name];

  return name.replace(CAMEL_CASE_PATTERN, '$1 $2').replace(FIRST_CHARACTER, (letter) => letter.toUpperCase());
}

export function previewAmount(format: string, field: string, value: string, asset?: Json, decimals?: Json): string {
  if (format === 'solana.transaction' && field === 'amount' && typeof decimals === 'string') {
    const precision = Number(decimals);

    if (UNSIGNED_QUANTITY.test(value) && UNSIGNED_QUANTITY.test(decimals) && precision <= 255) {
      return evmUnits(value, precision) + ' tokens';
    }
  }

  const amount =
    field === 'amount'
      ? ['bitcoin.transaction', 'xrp.transaction'].includes(format)
        ? PREVIEW_NATIVE_UNITS[format]
        : typeof asset === 'string' && Object.hasOwn(PREVIEW_ASSET_UNITS, asset) ? PREVIEW_ASSET_UNITS[asset] : undefined
      : ['fee', 'feeBump', 'feeLimit', 'totalInput', 'totalOutput', 'attachedTrx'].includes(field)
        ? PREVIEW_NATIVE_UNITS[format]
        : undefined;

  if (amount && UNSIGNED_QUANTITY.test(value)) {
    const [precision, unit] = amount;

    return evmUnits(value, precision) + ' ' + unit;
  }

  if (format === 'xlm.transaction' && field === 'amount' && asset && typeof asset === 'object') {
    if (UNSIGNED_QUANTITY.test(value)) return evmUnits(value, 7);
  }

  return value;
}
