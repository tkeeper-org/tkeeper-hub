export const ACTION_DESCRIPTIONS = {
  create: 'Create the first generation of this key.',
  refresh: 'Create the next generation with the same public key.',
  rotate: 'Create a new key in the next generation. The policy will be replaced with the one in this request.',
  destroy: 'Permanently delete the key material for this generation. This cannot be undone.',
  sign: 'Sign a command with this key. Keeper checks its authority and policy.'
};

export const OCI_PREFIX = 'oci://';
export const OCI_DIGEST_PATTERN = /^sha256:[a-fA-F0-9]{64}$/;
export const OCI_WHITESPACE_PATTERN = /\s/;
export const OCI_PLACEHOLDER = 'oci://registry.example/authorities/name@sha256:…';
export const ARBITRARY_AUTHORITY = 'arbitrary';
export const MAX_KEY_GENERATION = 2_147_483_647;

export const KEY_MATERIAL_BASE64 = /^(?:[A-Za-z0-9+/]{4})*(?:[A-Za-z0-9+/]{2}==|[A-Za-z0-9+/]{3}=)?$/;
export const OCI_REFERENCE_DIGEST = /@(?<digest>sha256:[a-f0-9]{64})$/;
