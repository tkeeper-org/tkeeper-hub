export interface JwtDecodeOptions { header?: boolean }
export class InvalidTokenError extends Error {}
export function jwtDecode<T = Record<string, unknown>>(token: string, options?: JwtDecodeOptions): T;
