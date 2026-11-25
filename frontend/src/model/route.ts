import type { Page } from './hub.ts';

export interface AppRoute {
  page: Page;
  selected: string | null;
  keyId?: string;
}
