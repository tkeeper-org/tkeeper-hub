import { HUB_PATH_UNSAFE } from '../constant/http.ts';

export function hubPath(path: string): string {
  if (!path.startsWith('/v1/') || HUB_PATH_UNSAFE.test(path)) throw new Error('Invalid Hub path.');

  const url = new URL(path, 'https://hub.invalid');

  if (url.origin !== 'https://hub.invalid' || url.hash) throw new Error('Invalid Hub path.');
  if (!url.pathname.startsWith('/v1/') || url.pathname !== path.split('?')[0]) throw new Error('Invalid Hub path.');

  return url.pathname + url.search;
}
