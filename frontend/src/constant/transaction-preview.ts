export const PAYMENT_PREVIEW_FORMATS = {
  'ap2.mandate': 'AP2',
  'mcintent.mandate': 'Mastercard Verifiable Intent'
};

export const PAYMENT_ACTION_LABELS = {
  purchase: 'Authorize purchase',
  payment: 'Authorize payment',
  checkout: 'Authorize checkout',
  delegation: 'Delegate purchasing'
};

export const PREVIEW_FORMATS: Record<string, string> = {
  'evm.transaction': 'EVM transaction',
  'bitcoin.transaction': 'Bitcoin transaction',
  'xlm.transaction': 'Stellar transaction',
  'tron.transaction': 'TRON transaction',
  'solana.transaction': 'Solana transaction',
  'xrp.transaction': 'XRP transaction',
  'x509.tbs-certificate': 'Certificate to sign',
  ...PAYMENT_PREVIEW_FORMATS
};

export const UNSIGNED_QUANTITY = /^\d+$/;
export const INTENT_LIST_THRESHOLD = 5;
export const INLINE_INTENT_TOTALS = 2;
export const RECIPIENT_TRANSFER_TYPES = new Set([
  'native.transfer',
  'xlm.asset.transfer',
  'xlm.create_account',
  'spl.transfer',
  'trc20.transfer',
  'trc20.transferFrom'
]);
export const STELLAR_ASSET_CODE_HEX = /^(?:[0-9a-f]{2}){1,12}$/i;
export const STELLAR_ASSET_CODE = /^[A-Za-z0-9]{1,12}$/;
export const STELLAR_ASSET_CODE_PADDING = /\0+$/;
export const XRP_BATCH_ALL_OR_NOTHING = '65536';
export const EVM_REQUIRED_QUANTITIES = ['type', 'nonce', 'valueWei', 'gasLimit', 'maximumFeeWei'];
export const EVM_OPTIONAL_QUANTITIES = ['chainId', 'gasPriceWei', 'maxPriorityFeePerGasWei', 'maxFeePerGasWei'];
export const EVM_OPTIONAL_TEXT_FIELDS = ['to', 'selector'];
export const EVM_ARGUMENT_LABELS = { to: 'Recipient', amount: 'Amount (raw units)' };
export const EVM_AUTHORIZATION_NONCE = /^0x[0-9a-fA-F]{64}$/;
export const EVM_ZERO_ADDRESS = '0x' + '0'.repeat(40);
export const MAX_EVM_INTEGER_DIGITS = 78;

export const PREVIEW_LABELS: Record<string, string> = {
  amount: 'Amount',
  fee: 'Fee',
  feeBump: 'Fee bump',
  feeSource: 'Fee source',
  memoId: 'Memo ID',
  memoHash: 'Memo hash',
  memoReturnHash: 'Return hash',
  feeLimit: 'Maximum fee',
  computeUnitPrice: 'Compute unit price · micro-lamports',
  computeUnitLimit: 'Compute unit limit',
  txId: 'Transaction ID',
  wtxId: 'Witness transaction ID',
  networkId: 'Network ID',
  der: 'DER',
  encodedDerHex: 'DER bytes',
  rfc2253: 'Distinguished name',
  subjectPublicKeyInfo: 'Subject public key',
  destinationTag: 'Destination tag',
  sourceTag: 'Source tag',
  from: 'From',
  to: 'To',
  nativeValue: 'Native amount',
  maximumFee: 'Maximum fee',
  amountInBaseUnits: 'Amount in token units',
  attachedTrx: 'TRX sent to contract',
  priorityFeeRate: 'Priority fee rate (micro-lamports per unit)',
  feePayer: 'Fee payer',
  mint: 'Token mint',
  signingInput: 'Input to sign',
  spendingFrom: 'Spending from',
  prevTxId: 'Previous transaction',
  subjectAltName: 'Alternative names',
  extKeyUsage: 'Extended key usage',
  rbf: 'Replace by fee',
  willSign: 'This input is being signed',
  assetDecimals: 'Asset decimals',
  signature: 'Signature algorithm'
};

export const PREVIEW_ACTIONS: Record<string, string> = {
  'native.transfer': 'Send funds',
  'xlm.asset.transfer': 'Send asset',
  'xlm.create_account': 'Create account',
  'xlm.fee_bump': 'Pay a higher fee',
  'spl.transfer': 'Send tokens',
  'spl.ata.create': 'Create token account',
  'trc20.transfer': 'Send tokens',
  'trc20.transferFrom': 'Send tokens from another account',
  'trc20.approval': 'Grant spending permission',
  'contract.call': 'Call contract',
  'program.call': 'Call program'
};

export const PREVIEW_NATIVE_UNITS: Record<string, [number, string]> = {
  'bitcoin.transaction': [8, 'BTC'],
  'xlm.transaction': [7, 'XLM'],
  'tron.transaction': [6, 'TRX'],
  'xrp.transaction': [6, 'XRP']
};

export const PREVIEW_ASSET_UNITS: Record<string, [number, string]> = {
  sol: [9, 'SOL'],
  trx: [6, 'TRX'],
  xlm: [7, 'XLM']
};

export const QUANTITY_LEADING_ZEROES = /^0+(?=\d)/;
