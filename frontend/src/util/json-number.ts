import { NUMBER_LEADING_ZEROES, NUMBER_TRAILING_ZEROES } from '../constant/effect-mapping.ts';
import { JSON_NUMBER_LITERAL, MAX_JSON_NUMBER_LENGTH } from '../constant/json.ts';
import { POLICY_DECIMAL_PARTS } from '../constant/policy-language.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type { ExactJsonApi } from '../model/json.ts';

const exactJson = JSON as typeof JSON & ExactJsonApi;

export function decimalIdentity(input: string): string | null {
  const parts = POLICY_DECIMAL_PARTS.exec(input);

  if (!parts) return null;

  const fraction = parts[3] ?? '';
  const significant = `${parts[2]}${fraction}`.replace(NUMBER_LEADING_ZEROES, '');
  const digits = significant.replace(NUMBER_TRAILING_ZEROES, '');

  if (!digits) return '0e0';

  const exponent = BigInt(parts[4] ?? '0') - BigInt(fraction.length) + BigInt(significant.length - digits.length);

  return `${parts[1]}${digits}e${exponent}`;
}

export function isRawNumber(value: unknown): value is JsonObject & { rawJSON: string } {
  return exactJson.isRawJSON?.(value) === true;
}

export function isJsonNumber(value: unknown): boolean {
  return (typeof value === 'number' && Number.isFinite(value)) || isRawNumber(value);
}

export function jsonNumberSource(value: Json): string {
  if (isRawNumber(value)) return value.rawJSON;
  if (typeof value === 'number' && Number.isFinite(value)) return String(value);

  throw new Error('Expected a number.');
}

export function exactNumber(source: string, value = Number(source)): Json {
  if (source.length > MAX_JSON_NUMBER_LENGTH || !JSON_NUMBER_LITERAL.test(source))
    throw new Error('Enter a number of up to 128 characters.');
  if (Number.isFinite(value) && decimalIdentity(source) === decimalIdentity(String(value))) return value;
  if (!exactJson.rawJSON) throw new Error('Update your browser to use numbers with this precision.');

  return exactJson.rawJSON(source);
}

export function isJsonInteger(value: Json): boolean {
  if (!isJsonNumber(value)) return false;

  const identity = decimalIdentity(jsonNumberSource(value))!;

  return BigInt(identity.split('e')[1]) >= 0n;
}

export function compareJsonNumbers(left: Json, right: Json): number {
  const [a, aScale] = decimalIdentity(jsonNumberSource(left))!.split('e');
  const [b, bScale] = decimalIdentity(jsonNumberSource(right))!.split('e');

  if (a === '0' || b === '0')
    return a === b ? 0 : a === '0' ? (b.startsWith('-') ? 1 : -1) : a.startsWith('-') ? -1 : 1;

  const negative = a.startsWith('-');

  if (negative !== b.startsWith('-')) return negative ? -1 : 1;

  const aDigits = negative ? a.slice(1) : a;
  const bDigits = negative ? b.slice(1) : b;
  const aOrder = BigInt(aDigits.length) + BigInt(aScale);
  const bOrder = BigInt(bDigits.length) + BigInt(bScale);
  const length = Math.max(aDigits.length, bDigits.length);
  const aPadded = aDigits.padEnd(length, '0');
  const bPadded = bDigits.padEnd(length, '0');
  const magnitude = aOrder < bOrder ? -1 : aOrder > bOrder ? 1 : aPadded < bPadded ? -1 : aPadded > bPadded ? 1 : 0;

  return magnitude === 0 ? 0 : negative ? -magnitude : magnitude;
}
