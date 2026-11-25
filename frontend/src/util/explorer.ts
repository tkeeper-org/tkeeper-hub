import type { Json } from '../model/hub.ts';

export function explorerUrl(explorer: Json | undefined, value: string): string | null {
  if (!explorer || typeof explorer !== 'object') return null;
  if (Array.isArray(explorer)) return null;

  const urls = explorer.urls;

  if (!urls || typeof urls !== 'object') return null;
  if (Array.isArray(urls) || !Object.hasOwn(urls, value)) return null;
  if (typeof urls[value] !== 'string') return null;

  try {
    const url = new URL(urls[value]);

    if (!['https:', 'http:'].includes(url.protocol) || !url.hostname) return null;
    if (url.username || url.password) return null;

    return url.href;
  } catch {
    return null;
  }
}
