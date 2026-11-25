import type { Json } from '../model/hub.ts';

export function timestamp(value: Json | undefined): string {
  const date =
    typeof value === 'number'
      ? new Date(value < 100_000_000_000 ? value * 1000 : value)
      : typeof value === 'string'
        ? new Date(value)
        : null;

  return date && Number.isFinite(date.getTime())
    ? date.toLocaleString(undefined, { dateStyle: 'medium', timeStyle: 'short' })
    : '—';
}
