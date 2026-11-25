import { ApiError } from './ApiError.ts';

export class SessionRequired extends ApiError {
  constructor() {
    super('Sign in again to continue.', 401, 'HUB_SESSION_REQUIRED');
  }
}
