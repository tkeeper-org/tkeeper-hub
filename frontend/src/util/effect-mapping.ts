import {
  NUMBER_SIGN,
  NUMBER_LEADING_ZEROES,
  NUMBER_TRAILING_ZEROES,
  EFFECT_NUMBER_LITERAL
} from '../constant/effect-mapping.ts';

export function effectFieldNameError(input: string, current: string, names: string[]): string | null {
  if (!input.trim()) return 'Enter an action field name.';

  return input !== current && names.includes(input) ? 'Another action field uses this name.' : null;
}

export function effectNumberValue(input: string): { value: number | null; error: string | null } {
  if (!input.trim() || !EFFECT_NUMBER_LITERAL.test(input.trim())) return { value: null, error: 'Enter a number.' };

  const value = Number(input);

  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER)
    return { value: null, error: 'Use fixed text to preserve this exact amount.' };
  if (canonicalNumber(input.trim()) !== canonicalNumber(String(value)))
    return { value: null, error: 'Use fixed text to preserve this exact amount.' };

  return { value, error: null };
}

function canonicalNumber(input: string): string {
  const negative = input.startsWith('-');
  const [mantissa, exponent = '0'] = input.replace(NUMBER_SIGN, '').toLowerCase().split('e');
  const [whole, fraction = ''] = mantissa.split('.');
  let digits = (whole + fraction).replace(NUMBER_LEADING_ZEROES, '');

  if (!digits) return '0';

  const trailing = digits.length - digits.replace(NUMBER_TRAILING_ZEROES, '').length;

  digits = digits.slice(0, digits.length - trailing);

  return `${negative ? '-' : ''}${digits}e${BigInt(exponent) - BigInt(fraction.length) + BigInt(trailing)}`;
}
