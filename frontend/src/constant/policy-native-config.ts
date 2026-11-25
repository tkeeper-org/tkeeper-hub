export const NATIVE_EVM_ADDRESS = /^0x[a-fA-F0-9]{40}$/;
export const NATIVE_TRON_ADDRESS = /^T[1-9A-HJ-NP-Za-km-z]{33}$/;
export const NATIVE_CONTRACT_FIELDS = ['name', 'address', 'standard', 'type', 'builtin'];
export const NATIVE_MERCHANT_FIELDS = ['id', 'website'];
export const NATIVE_METHOD_FIELDS = ['id', 'type'];
export const NATIVE_SUPPORTED_TYPES = ['evm.transaction', 'tron.transaction', 'ap2.mandate', 'mcintent.mandate'];
