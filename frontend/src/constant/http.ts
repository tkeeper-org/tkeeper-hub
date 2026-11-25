export const HTTP_ERROR_MESSAGES: Record<number, string> = {
  401: 'Keeper could not verify this account.',
  403: 'Keeper denied this action for your account.',
  404: 'This record was not found or is unavailable.',
  409: 'The state has changed. Refresh to continue.',
  412: 'This record has changed. Refresh to continue.',
  503: 'Keeper is unavailable.'
};

export const HUB_PATH_UNSAFE = /[\u0000-\u0020\u007f\\]/;
