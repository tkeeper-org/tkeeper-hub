import type { PolicyEffectField, PolicyEffectType } from '../model/policy-function-form.ts';
import type { VerdictValueType } from '../model/verdict-catalog.ts';

export const POLICY_NUMERIC_TYPES = new Set<VerdictValueType>(['int', 'uint', 'double', 'bigint', 'decimal']);
export const POLICY_EXACT_NUMERIC_TYPES = new Set<VerdictValueType>(['decimal', 'bigint', 'int']);

const field = (name: string, label: string, type: VerdictValueType = 'string'): PolicyEffectField => ({
  name,
  label,
  type
});
const amount = field('amount', 'Amount', 'bigint');
const asset = field('asset', 'Asset');
const to = field('to', 'Recipient');
const from = field('from', 'Sender');
const token = field('token', 'Token contract');
const spender = field('spender', 'Approved spender');
const bitcoin = [asset, field('assetDecimals', 'Decimal places', 'int')];

export const POLICY_NATIVE_EFFECTS: Record<string, PolicyEffectType[]> = {
  'evm.transaction': [
    { type: 'native.transfer', label: 'Native currency transfer', unit: 'Wei', fields: [asset, to, amount] },
    { type: 'erc20.transfer', label: 'Token transfer', unit: 'Token base units', fields: [token, to, amount] },
    {
      type: 'erc20.approval',
      label: 'Token spending approval',
      unit: 'Token base units',
      fields: [token, spender, amount]
    },
    {
      type: 'erc20.transferFrom',
      label: 'Token transfer from an account',
      unit: 'Token base units',
      fields: [token, from, to, amount]
    }
  ],
  'bitcoin.transaction': [
    {
      type: 'utxo.spend',
      label: 'Spent output',
      unit: 'Satoshis',
      fields: [
        ...bitcoin,
        field('inputIndex', 'Input index', 'int'),
        field('prevTxId', 'Previous transaction ID'),
        field('vout', 'Previous output index', 'int'),
        amount,
        field('address', 'Address'),
        field('scriptType', 'Script type'),
        field('scriptPubKeyHex', 'Locking script in hex')
      ]
    },
    {
      type: 'utxo.output',
      label: 'New output',
      unit: 'Satoshis',
      fields: [
        ...bitcoin,
        field('outputIndex', 'Output index', 'int'),
        amount,
        field('address', 'Recipient address'),
        field('scriptType', 'Script type'),
        field('scriptPubKeyHex', 'Locking script in hex')
      ]
    },
    {
      type: 'utxo.data',
      label: 'Data output',
      fields: [
        ...bitcoin,
        field('outputIndex', 'Output index', 'int'),
        field('dataHex', 'Data in hex'),
        field('dataUtf8', 'Text data')
      ]
    },
    { type: 'utxo.fee', label: 'Transaction fee', unit: 'Satoshis', fields: [...bitcoin, amount] }
  ],
  'tron.transaction': [
    { type: 'native.transfer', label: 'TRX transfer', unit: 'Sun', fields: [asset, from, to, amount] },
    { type: 'trc20.transfer', label: 'Token transfer', unit: 'Token base units', fields: [token, from, to, amount] },
    {
      type: 'trc20.approval',
      label: 'Token spending approval',
      unit: 'Token base units',
      fields: [token, field('owner', 'Owner'), spender, amount]
    },
    {
      type: 'trc20.transferFrom',
      label: 'Token transfer from an account',
      unit: 'Token base units',
      fields: [token, field('caller', 'Caller'), from, to, amount]
    }
  ],
  'solana.transaction': [
    { type: 'native.transfer', label: 'SOL transfer', unit: 'Lamports', fields: [asset, from, to, amount] },
    {
      type: 'spl.transfer',
      label: 'SPL token transfer',
      unit: 'Token base units',
      fields: [
        field('program', 'Token program'),
        field('sourceAccount', 'Source token account'),
        field('mint', 'Token mint'),
        field('destinationAccount', 'Destination token account'),
        field('authority', 'Transfer authority'),
        amount,
        field('decimals', 'Decimal places', 'int')
      ]
    },
    {
      type: 'spl.ata.create',
      label: 'Associated token account creation',
      fields: [
        field('payer', 'Fee payer'),
        field('account', 'Token account'),
        field('owner', 'Account owner'),
        field('mint', 'Token mint')
      ]
    }
  ],
  'xrp.transaction': [
    {
      type: 'native.transfer',
      label: 'XRP transfer',
      unit: 'Drops',
      fields: [asset, from, to, amount, field('destinationTag', 'Destination tag', 'int')]
    }
  ]
};

export const POLICY_DIGEST_ALGORITHMS = [
  { value: 'sha-256', label: 'SHA-256' },
  { value: 'sha-384', label: 'SHA-384' },
  { value: 'sha-512', label: 'SHA-512' },
  { value: 'sha3-256', label: 'SHA3-256' },
  { value: 'sha3-512', label: 'SHA3-512' },
  { value: 'sha-1', label: 'SHA-1' },
  { value: 'md5', label: 'MD5' }
];
export const POLICY_COMMON_CURRENCIES = [
  'USD',
  'EUR',
  'GBP',
  'AED',
  'JPY',
  'CHF',
  'CAD',
  'AUD',
  'CNY',
  'INR',
  'KRW',
  'SGD',
  'HKD',
  'BRL',
  'MXN',
  'RUB',
  'SEK',
  'NOK',
  'DKK',
  'NZD',
  'ZAR',
  'SAR',
  'KWD',
  'BHD',
  'OMR',
  'QAR'
];
export const POLICY_COMMON_TIMEZONES = [
  'UTC',
  'America/New_York',
  'America/Los_Angeles',
  'America/Chicago',
  'Europe/London',
  'Europe/Paris',
  'Europe/Berlin',
  'Asia/Dubai',
  'Asia/Singapore',
  'Asia/Tokyo',
  'Asia/Hong_Kong',
  'Australia/Sydney'
];
export const POLICY_DELEGATION_CONSTRAINTS = [
  { value: 'checkout.allowed_merchants', label: 'Checkout merchants' },
  { value: 'checkout.line_items', label: 'Checkout items' },
  { value: 'payment.reference', label: 'Payment reference' },
  { value: 'payment.allowed_payees', label: 'Payment recipients' },
  { value: 'payment.allowed_payment_instruments', label: 'Payment methods' },
  { value: 'payment.allowed_pisps', label: 'Payment initiation providers' },
  { value: 'payment.amount_range', label: 'Payment amount range' },
  { value: 'payment.budget', label: 'Spending budget' },
  { value: 'payment.execution_date', label: 'Execution date' },
  { value: 'payment.recurrence', label: 'Payment recurrence' },
  { value: 'payment.agent_recurrence', label: 'Agent recurrence' }
];
export const POLICY_LITERAL_TYPES: Array<{ value: VerdictValueType; label: string }> = [
  { value: 'string', label: 'Text' },
  { value: 'int', label: 'Whole number' },
  { value: 'decimal', label: 'Exact amount' },
  { value: 'bigint', label: 'Large whole number' },
  { value: 'bool', label: 'Yes or no' },
  { value: 'time', label: 'Date and time' },
  { value: 'bytes', label: 'Binary data' },
  { value: 'list', label: 'List' },
  { value: 'object', label: 'Group of fields' },
  { value: 'double', label: 'Floating-point number' },
  { value: 'uint', label: 'Unsigned whole number' },
  { value: 'duration', label: 'Duration' },
  { value: 'type', label: 'Value type' }
];

export const PAYMENT_AMOUNT = /^\d+(?:\.\d+)?$/;
export const POLICY_NETWORK_FIELD = /(?:^|\.)(?:ip|ipAddress|requestIp)$/;
export const POLICY_VERSION_FIELD = /version/i;
export const POLICY_PAYLOAD_FIELD = /(?:^|\.)(?:data|payload|message|email)$/;
export const POLICY_SIGNED_INTEGER = /^-?\d+$/;
export const POLICY_ZERO_DIVISOR = /^-?0+(?:\.0+)?$/;
export const POLICY_NEGATIVE_INTEGER = /^-\d+$/;
export const POLICY_BINDING_NAME = /^[A-Za-z_][A-Za-z_\d]*$/;
export const POLICY_BINDING_TOKEN = /^[A-Za-z_][A-Za-z_\d]*/;
export const POLICY_ABI_INTEGER = /^u?int\d*$/;
