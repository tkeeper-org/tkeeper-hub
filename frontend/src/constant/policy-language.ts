export const POLICY_VALUE_PATH = /^[A-Za-z_][\w]*(?:\.[A-Za-z_][\w]*)*$/;
export const POLICY_NUMBER_LITERAL = /^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/;
export const POLICY_DECIMAL_PARTS = /^(-?)(\d*)(?:\.(\d*))?(?:e([+-]?\d+))?$/i;
export const POLICY_COMPARISON = /^(.*?)\s*(==|!=|<=|>=|<|>)\s*(.*?)$/;
export const POLICY_CALL = /^([A-Za-z_][\w.]*)\(([\s\S]*)\)$/;
export const POLICY_COMPARE_WORDS: Record<string, string> = {
  '==': 'is',
  '!=': 'is not',
  '<': 'is less than',
  '<=': 'is at most',
  '>': 'is greater than',
  '>=': 'is at least',
  eq: 'is',
  ne: 'is not',
  lt: 'is less than',
  lte: 'is at most',
  gt: 'is greater than',
  gte: 'is at least'
};
export const POLICY_INPUT_LABELS: Record<string, string> = {
  chainId: 'Network chain ID',
  recipient: 'Recipient',
  currency: 'Currency',
  amount: 'Amount',
  urgent: 'Urgent',
  network: 'Network',
  fee: 'Transaction fee',
  gasLimit: 'Gas limit',
  gasPrice: 'Gas price in base units',
  maxFeePerGas: 'Maximum gas fee in base units',
  maxPriorityFeePerGas: 'Maximum priority fee in base units',
  value: 'Value',
  to: 'Destination',
  nonce: 'Transaction nonce',
  'signing.single': 'Signing one input',
  'sighash.all': 'Signature covers all outputs',
  'sighash.anyoneCanPay': 'Signature allows other inputs to be added',
  'extensions.basicConstraints.cA': 'Certificate is a certificate authority',
  'extensions.extKeyUsage.serverAuth': 'Certificate permits server authentication',
  'extensions.subjectAltName.present': 'Alternative server names are present',
  'extensions.subjectAltName.dnsNames': 'Alternative DNS names',
  'extensions.subjectAltName.ipAddresses': 'Alternative IP addresses',
  'validity.notBefore': 'Certificate validity start',
  'validity.notAfter': 'Certificate validity end',
  'action.kind': 'Action kind'
};
export const POLICY_BOOLEAN_PATHS = new Set([
  'signing.single',
  'sighash.all',
  'sighash.anyoneCanPay',
  'extensions.basicConstraints.cA',
  'extensions.extKeyUsage.serverAuth',
  'extensions.subjectAltName.present'
]);
export const POLICY_FIELD_TYPE_LABELS: Record<string, string> = {
  string: 'Text',
  bool: 'Yes or no',
  int: 'Whole number',
  bigint: 'Exact large integer',
  decimal: 'Exact decimal',
  time: 'Date and time',
  bytes: 'Encoded bytes',
  object: 'Object',
  list: 'List'
};
