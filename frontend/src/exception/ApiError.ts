import type { Json } from '../model/hub.ts';

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly unknownOutcome: boolean;
  readonly details: Json;

  constructor(message: string, status: number, code: string, unknownOutcome = false, details: Json = null) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.unknownOutcome = unknownOutcome;
    this.details = details;
  }
}
