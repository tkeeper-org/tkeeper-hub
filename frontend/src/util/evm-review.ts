import {
  QUANTITY_LEADING_ZEROES,
  EVM_REQUIRED_QUANTITIES,
  EVM_OPTIONAL_QUANTITIES,
  EVM_OPTIONAL_TEXT_FIELDS,
  UNSIGNED_QUANTITY
} from '../constant/transaction-preview.ts';
import { NUMBER_TRAILING_ZEROES } from '../constant/effect-mapping.ts';
import type { JsonObject } from '../model/hub.ts';
import { object } from './json.ts';

export function evmNetworkName(chainId: string | null): string | null {
  if (chainId === '1') return 'Ethereum';
  if (chainId === '11155111') return 'Sepolia';

  return null;
}

export function validateEvmDetails(details: JsonObject): void {
  for (const field of EVM_REQUIRED_QUANTITIES) {
    requireQuantity(details[field]);
  }

  for (const field of EVM_OPTIONAL_QUANTITIES) {
    if (details[field] !== null) requireQuantity(details[field]);
  }

  for (const field of EVM_OPTIONAL_TEXT_FIELDS) {
    if (details[field] !== null) requireText(details[field]);
  }

  requireText(details.data);

  if (!Array.isArray(details.accessList)) throw new Error('Invalid EVM access list.');

  for (const item of details.accessList) {
    const entry = object(item);

    requireText(entry.address);

    if (!Array.isArray(entry.storageKeys)) throw new Error('Invalid EVM access entry.');

    entry.storageKeys.forEach(requireText);
  }

  if (details.contractCall != null) {
    const call = object(details.contractCall);

    requireText(call.contract);
    requireText(call.name);
    requireText(call.method);

    object(call.arguments);
  }
}

function requireText(value: unknown): void {
  if (typeof value !== 'string') throw new Error('Invalid decoded EVM field.');
}

function requireQuantity(value: unknown): void {
  if (typeof value !== 'string' || !UNSIGNED_QUANTITY.test(value)) throw new Error('Invalid EVM quantity.');
}

export function evmUnits(value: string, decimals: number): string {
  requireQuantity(value);

  if (!Number.isInteger(decimals) || decimals < 0) throw new Error('Invalid EVM quantity.');

  if (decimals > 255) throw new Error('Invalid quantity precision.');

  const digits = value.replace(QUANTITY_LEADING_ZEROES, '').padStart(decimals + 1, '0');

  if (!decimals) return digits;

  const fraction = digits.slice(-decimals).replace(NUMBER_TRAILING_ZEROES, '');

  return digits.slice(0, -decimals) + (fraction ? '.' + fraction : '');
}
