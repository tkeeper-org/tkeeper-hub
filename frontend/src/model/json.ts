import type { JsonObject } from './hub.ts';

export interface ExactJsonApi {
  rawJSON?: (source: string) => JsonObject & { rawJSON: string };
  isRawJSON?: (value: unknown) => boolean;
}

export interface JsonParseContext {
  source?: string;
}
