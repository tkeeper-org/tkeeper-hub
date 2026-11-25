import type { Actor } from './hub.ts';

export type BrowserSession =
  | { state: 'loading' }
  | { state: 'authenticated'; actor: Actor }
  | { state: 'signed-out' }
  | { state: 'unavailable'; error: Error };

export interface SignInActivation {
  commit(): void;
  cancel(): void;
}

export interface BrowserAuthConfig {
  issuer: string;
  clientId: string;
  audience: string;
  scopes: string[];
  authorizationEndpoint: string;
  tokenEndpoint: string;
  jwksUri: string;
  endSessionEndpoint?: string | null;
  revocationEndpoint?: string | null;
}
