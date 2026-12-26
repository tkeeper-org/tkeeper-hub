export const TOKEN_INTENT = 'jwt.claims';
export const TOKEN_CLAIMS_FIELD = 'claims';

export const TOKEN_CLAIM_LABELS: Readonly<Record<string, string>> = {
  sub: 'Subject',
  aud: 'Audience',
  act: 'Actor',
  client_id: 'Client ID',
  iat: 'Issued at',
  nbf: 'Valid from',
  exp: 'Expires',
  iss: 'Issuer',
  jti: 'Token ID'
};

export const TOKEN_HEADER_LABELS: Readonly<Record<string, string>> = { typ: 'Token type' };

/** Claims that hold Unix seconds. */
export const TOKEN_TIME_CLAIMS = new Set(['iat', 'nbf', 'exp']);

/** Who gets access and where comes first, then the claims of the authority, then the token details. */
export const TOKEN_LEADING_CLAIMS = ['sub', 'aud'];
export const TOKEN_TRAILING_CLAIMS = ['iat', 'nbf', 'exp', 'iss', 'jti'];
