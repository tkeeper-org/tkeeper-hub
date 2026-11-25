import type { Json } from './hub.ts';

export interface TaskRequest {
  path: string;
  body?: Json;
  method?: string;
  idempotent?: boolean;
}
