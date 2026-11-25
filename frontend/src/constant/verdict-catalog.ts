import type {
  ArgumentTuple,
  FieldTuple,
  VerdictAuthorityType,
  VerdictField,
  VerdictFunction,
  VerdictValueType
} from '../model/verdict-catalog.ts';

const CORE_SOURCE = 'Verdict docs/cel-functions.md · VerdictCelExtensions.java';
export const VERDICT_YAML_AUTHORITY_TYPE = /^type:\s*["']?([a-z][\w.-]*)["']?\s*(?:#.*)?$/m;
export const VERDICT_JSON_AUTHORITY_TYPE = /"type"\s*:\s*"([^"\\]+)"/g;

function fn(
  name: string,
  label: string,
  args: ArgumentTuple[],
  returns: VerdictValueType,
  description: string,
  options: Partial<VerdictFunction> = {}
): VerdictFunction {
  return {
    id: options.id ?? name,
    name,
    label,
    description,
    category: options.category ?? 'Conditions',
    arguments: args.map(([argument, type, example, items]) => ({
      name: argument,
      type,
      example,
      ...(items ? { items } : {})
    })),
    returns,
    example: `${name}(${args.map((argument) => argument[2]).join(', ')})`,
    source: CORE_SOURCE,
    ...options
  };
}

export const VERDICT_TYPED_FIELD_TYPES: Array<{ value: VerdictValueType; label: string; help: string }> = [
  { value: 'string', label: 'Text', help: 'Text, such as a recipient name or currency code.' },
  { value: 'bool', label: 'Yes or no', help: 'A true or false value.' },
  { value: 'int', label: 'Whole number', help: 'Signed 64-bit integer for counts and quantities.' },
  {
    value: 'bigint',
    label: 'Large whole number',
    help: 'Exact integers of any size, including blockchain base units.'
  },
  { value: 'decimal', label: 'Exact amount', help: 'Decimal values for prices and other amounts.' },
  { value: 'time', label: 'Date and time', help: 'An instant, such as an expiry date.' },
  { value: 'bytes', label: 'Binary data', help: 'Bytes supplied as Base64.' },
  { value: 'object', label: 'Group of fields', help: 'Nested fields with their own names and types.' },
  { value: 'list', label: 'List of values', help: 'All items use the type selected below.' }
];

export const VERDICT_AUTHORITY_TYPES: VerdictAuthorityType[] = [
  {
    id: 'custom',
    label: 'Custom',
    description: 'Set the fields and rules for your own request.',
    source: 'docs/intents/typed.md',
    starter: { fields: {} }
  },
  {
    id: 'evm.transaction',
    label: 'EVM Transaction',
    description: 'Ethereum-compatible transactions and configured contract calls.',
    source: 'docs/intents/evm.md',
    starter: { chainId: 1, contracts: [] }
  },
  {
    id: 'bitcoin.transaction',
    label: 'Bitcoin Transaction',
    description: 'Bitcoin transactions, with inputs, outputs and fees in satoshis.',
    source: 'docs/intents/bitcoin.md',
    starter: { network: 'MAINNET' }
  },
  {
    id: 'solana.transaction',
    label: 'Solana Transaction',
    description: 'SOL and SPL token transactions, with instructions and transfer effects.',
    source: 'docs/intents/solana.md',
    starter: {}
  },
  {
    id: 'tron.transaction',
    label: 'TRON Transaction',
    description: 'TRX transfers and configured TRC20 token contracts.',
    source: 'docs/intents/tron.md',
    starter: { contracts: [] }
  },
  {
    id: 'xrp.transaction',
    label: 'XRP Transaction',
    description: 'XRP payments, including payment batches.',
    source: 'docs/intents/xrp.md',
    starter: {}
  },
  {
    id: 'xlm.transaction',
    label: 'XLM transaction',
    description: 'Stellar operations and declared Soroban contract calls.',
    source: 'docs/digital-assets/xlm.md',
    starter: { networkPassphrase: 'Public Global Stellar Network ; September 2015' }
  },
  {
    id: 'x509.tbs-certificate',
    label: 'X.509 Certificate',
    description: 'Certificates, including their names, validity, public key and extensions.',
    source: 'docs/intents/x509.md',
    starter: {}
  },
  {
    id: 'ap2.mandate',
    label: 'Google AP2 Mandate',
    description: 'Payments, checkouts and permissions for future purchases through Google AP2.',
    source: 'docs/intents/ap2.md',
    starter: { merchants: {}, methods: {} }
  },
  {
    id: 'mcintent.mandate',
    label: 'Mastercard Verifiable Intent',
    description: 'Payments, checkouts and permissions for future purchases through Mastercard.',
    source: 'docs/intents/mcintent.md',
    starter: { merchants: {}, methods: {} }
  }
];

export const VERDICT_FUNCTIONS: VerdictFunction[] = [
  fn(
    'effect.types',
    'Types of effects',
    [['effects', 'list', 'effects']],
    'list',
    'Lists the effect types in transaction order.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.has',
    'Has an effect of this type',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"]
    ],
    'bool',
    'Requires at least one effect of the selected type.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.none',
    'No effect of this type',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"]
    ],
    'bool',
    'Requires no effects of the selected type.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.one',
    'Exactly one effect of this type',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"]
    ],
    'bool',
    'Requires exactly one effect of the selected type.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.count',
    'Number of effects of this type',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"]
    ],
    'int',
    'Counts effects of the selected type.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.of',
    'Effects of this type',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"]
    ],
    'list',
    'Returns the effects of the selected type.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.onlyTypes',
    'Only these effect types',
    [
      ['effects', 'list', 'effects'],
      ['allowedTypes', 'list', "['native.transfer']"]
    ],
    'bool',
    'Every effect must have one of the selected types. An empty effect list passes.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.any',
    'Any matching effect',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"],
      ['criteria', 'object', "{'to': recipient}"]
    ],
    'bool',
    'At least one effect must match every selected field.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.all',
    'Every effect of this type matches',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"],
      ['criteria', 'object', "{'to': recipient}"]
    ],
    'bool',
    'Every effect of this type must match every selected field. At least one matching type is required.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.values',
    'Field values from effects',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"],
      ['field', 'string', "'amount'"]
    ],
    'list',
    'Collects a field from effects of this type. Effects without the field are skipped.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.amount',
    'Total amount of this effect',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"]
    ],
    'bigint',
    'Adds the amounts for this effect type in integer base units. Every matching effect needs a whole-number amount.',
    { category: 'Transaction effects' }
  ),
  fn(
    'effect.sum',
    'Total of an effect field',
    [
      ['effects', 'list', 'effects'],
      ['type', 'string', "'native.transfer'"],
      ['field', 'string', "'amount'"]
    ],
    'bigint',
    'Adds a field for this effect type in integer base units. Every matching effect needs a whole-number value.',
    { category: 'Transaction effects' }
  ),
  fn(
    'decimal.from',
    'Convert to exact amount',
    [['value', 'any', 'amount']],
    'decimal',
    'Converts a number or numeric text to an exact decimal amount.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.compare',
    'Compare exact amounts',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'int',
    'Returns −1 for a lower amount, 0 for equal amounts and 1 for a higher amount.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.eq',
    'Amounts are equal',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'bool',
    'The amounts must be equal. Trailing decimal zeros have no effect.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.ne',
    'Amounts differ',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'bool',
    'The amounts must differ.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.gt',
    'Amount is greater than',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'bool',
    'True when the first amount exceeds the second.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.gte',
    'Amount is at least',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'bool',
    'True when the first amount meets or exceeds the second.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.lt',
    'Amount is less than',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'bool',
    'True when the first amount is below the second.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.lte',
    'Amount is at most',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'bool',
    'True when the first amount is at or below the second.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.between',
    'Amount is in range',
    [
      ['value', 'decimal', 'amount'],
      ['min', 'decimal', "'0'"],
      ['max', 'decimal', "'100'"]
    ],
    'bool',
    'True when the amount is within the range, including both limits.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.add',
    'Add amounts',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'decimal',
    'Adds two amounts with up to 34 significant digits in the result.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.sub',
    'Subtract amounts',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'decimal',
    'Subtracts the second amount from the first, with up to 34 significant digits in the result.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.mul',
    'Multiply amounts',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'decimal',
    'Multiplies two amounts with up to 34 significant digits in the result.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.div',
    'Divide amounts',
    [
      ['left', 'decimal', 'amount'],
      ['right', 'decimal', "'100.00'"]
    ],
    'decimal',
    'Divides the first amount by the second with 34-digit precision. The divisor must be nonzero.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.round',
    'Round an amount',
    [
      ['value', 'decimal', 'amount'],
      ['scale', 'int', '2']
    ],
    'decimal',
    'Rounds to the selected number of decimal places. Ties round away from zero.',
    { category: 'Exact amounts' }
  ),
  fn(
    'decimal.abs',
    'Amount without a minus sign',
    [['value', 'decimal', 'amount']],
    'decimal',
    'Returns the amount without its minus sign, with up to 34 significant digits.',
    { category: 'Exact amounts' }
  ),
  fn(
    'bigint.from',
    'Convert to large whole number',
    [['value', 'any', 'fee']],
    'bigint',
    'Converts a whole number or integer text to a large whole number. Fractional values cause an error.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.compare',
    'Compare large whole numbers',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'int',
    'Returns −1 for a lower number, 0 for equal numbers and 1 for a higher number.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.eq',
    'Large whole numbers are equal',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bool',
    'The whole numbers must be equal.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.ne',
    'Large whole numbers differ',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bool',
    'The whole numbers must differ.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.gt',
    'Large whole number is greater than',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bool',
    'The first whole number must be greater than the second.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.gte',
    'Large whole number is at least',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bool',
    'The first whole number must be greater than or equal to the second.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.lt',
    'Large whole number is less than',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bool',
    'The first whole number must be less than the second.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.lte',
    'Large whole number is at most',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bool',
    'The first whole number must be less than or equal to the second.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.between',
    'Large whole number is in range',
    [
      ['value', 'bigint', 'fee'],
      ['min', 'bigint', "'0'"],
      ['max', 'bigint', "'100'"]
    ],
    'bool',
    'The whole number must fall between the minimum and maximum, including both limits.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.add',
    'Add large whole numbers',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bigint',
    'Adds two whole numbers without a size limit.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.sub',
    'Subtract large whole numbers',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bigint',
    'Subtracts the second whole number from the first.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.mul',
    'Multiply large whole numbers',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bigint',
    'Multiplies two whole numbers without a size limit.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.mod',
    'Remainder after division',
    [
      ['left', 'bigint', 'amount'],
      ['right', 'bigint', "'1000'"]
    ],
    'bigint',
    'Returns the remainder after division. The divisor must be nonzero.',
    { category: 'Large whole numbers' }
  ),
  fn(
    'bigint.abs',
    'Whole number without a minus sign',
    [['value', 'bigint', 'fee']],
    'bigint',
    'Returns the whole number without its minus sign.',
    { category: 'Large whole numbers' }
  ),
  fn('lists.isEmpty', 'List is empty', [['value', 'list', 'items']], 'bool', 'The list must have no entries.', {
    category: 'Lists'
  }),
  fn(
    'lists.nonEmpty',
    'List has entries',
    [['value', 'list', 'items']],
    'bool',
    'The list must have at least one entry.',
    { category: 'Lists' }
  ),
  fn('lists.size', 'Number of entries', [['value', 'list', 'items']], 'int', 'Counts the entries in the list.', {
    category: 'Lists'
  }),
  fn(
    'lists.first',
    'First entry',
    [['value', 'list', 'items']],
    'any',
    'Returns the first entry. The list must contain at least one entry.',
    { category: 'Lists' }
  ),
  fn(
    'lists.last',
    'Last entry',
    [['value', 'list', 'items']],
    'any',
    'Returns the last entry. The list must contain at least one entry.',
    { category: 'Lists' }
  ),
  fn(
    'lists.contains',
    'List contains a value',
    [
      ['values', 'list', 'items'],
      ['candidate', 'any', "'paper'"]
    ],
    'bool',
    'The list must include the selected value.',
    { category: 'Lists' }
  ),
  fn(
    'lists.containsAny',
    'List contains any of these',
    [
      ['values', 'list', 'items'],
      ['candidates', 'list', "['paper', 'pens']"]
    ],
    'bool',
    'The list must include at least one of the selected values.',
    { category: 'Lists' }
  ),
  fn(
    'lists.containsAll',
    'List contains all of these',
    [
      ['values', 'list', 'items'],
      ['candidates', 'list', "['paper', 'pens']"]
    ],
    'bool',
    'The list must include every selected value. Selecting no values passes this check.',
    { category: 'Lists' }
  ),
  fn(
    'lists.containsNone',
    'List contains none of these',
    [
      ['values', 'list', 'items'],
      ['candidates', 'list', "['paper', 'pens']"]
    ],
    'bool',
    'The list must exclude every selected value.',
    { category: 'Lists' }
  ),
  fn(
    'lists.hasOnly',
    'List contains only allowed values',
    [
      ['values', 'list', 'items'],
      ['allowed', 'list', "['paper', 'pens']"]
    ],
    'bool',
    'Every entry must be in the allowed list. An empty input list passes.',
    { category: 'Lists' }
  ),
  fn(
    'lists.concat',
    'Combine lists',
    [
      ['left', 'list', 'items'],
      ['right', 'list', "['paper', 'pens']"]
    ],
    'list',
    'Joins two lists in their original order.',
    { category: 'Lists' }
  ),
  fn(
    'lists.without',
    'Remove excluded values',
    [
      ['values', 'list', 'items'],
      ['excluded', 'list', "['paper', 'pens']"]
    ],
    'list',
    'Returns the list with all excluded values removed.',
    { category: 'Lists' }
  ),
  fn(
    'lists.distinct',
    'Remove duplicate values',
    [['values', 'list', 'items']],
    'list',
    'Removes repeated values and keeps their first occurrence.',
    { category: 'Lists' }
  ),
  fn(
    'ip.isValid',
    'Valid IP address',
    [['value', 'string', 'requestIp']],
    'bool',
    'The value must be a valid IPv4 or IPv6 address.',
    { category: 'Network addresses' }
  ),
  fn('ip.isV4', 'IPv4 address', [['value', 'string', 'requestIp']], 'bool', 'The value must be a valid IPv4 address.', {
    category: 'Network addresses'
  }),
  fn('ip.isV6', 'IPv6 address', [['value', 'string', 'requestIp']], 'bool', 'The value must be a valid IPv6 address.', {
    category: 'Network addresses'
  }),
  fn(
    'ip.isPrivate',
    'Private IP address',
    [['value', 'string', 'requestIp']],
    'bool',
    'The address must belong to a private IPv4 or unique-local IPv6 range.',
    { category: 'Network addresses' }
  ),
  fn(
    'ip.isPublic',
    'Public IP address',
    [['value', 'string', 'requestIp']],
    'bool',
    'The address must be publicly routable. Private, local, reserved, multicast and documentation addresses fail.',
    { category: 'Network addresses' }
  ),
  fn(
    'ip.isLoopback',
    'Loopback address',
    [['value', 'string', 'requestIp']],
    'bool',
    'The address must refer to the local machine, such as 127.0.0.1 or ::1.',
    { category: 'Network addresses' }
  ),
  fn(
    'ip.isLinkLocal',
    'Link-local address',
    [['value', 'string', 'requestIp']],
    'bool',
    'The address must belong to 169.254.0.0/16 or fe80::/10.',
    { category: 'Network addresses' }
  ),
  fn(
    'cidr.matches',
    'IP belongs to network',
    [
      ['ip', 'string', 'requestIp'],
      ['cidr', 'string', "'10.0.0.0/8'"]
    ],
    'bool',
    'The IP address must fall within the selected network. Invalid addresses or networks fail.',
    { category: 'Network addresses' }
  ),
  fn(
    'cidr.matchesAny',
    'IP belongs to any allowed network',
    [
      ['ip', 'string', 'requestIp'],
      ['cidrs', 'list', "['10.0.0.0/8']"]
    ],
    'bool',
    'The IP address must fall within at least one selected network.',
    { category: 'Network addresses' }
  ),
  fn(
    'cidr.contains',
    'Network contains address or subnet',
    [
      ['cidr', 'string', "'10.0.0.0/8'"],
      ['ipOrCidr', 'string', 'requestIp']
    ],
    'bool',
    'The first network must contain the entire address or subnet being checked.',
    { category: 'Network addresses' }
  ),
  fn(
    'semver.isValid',
    'Valid version string',
    [['value', 'string', 'appVersion']],
    'bool',
    'Checks a software version number. A v prefix is accepted; missing minor and patch numbers are treated as zero.',
    { category: 'Software versions' }
  ),
  fn(
    'semver.compare',
    'Compare software versions',
    [
      ['left', 'string', 'amount'],
      ['right', 'string', "'2.0.0'"]
    ],
    'int',
    'Returns −1 for an earlier version, 0 for equal versions and 1 for a later version. Build metadata is ignored.',
    { category: 'Software versions' }
  ),
  fn(
    'semver.eq',
    'Software versions are equal',
    [
      ['left', 'string', 'amount'],
      ['right', 'string', "'2.0.0'"]
    ],
    'bool',
    'The versions must have the same precedence. Build metadata is ignored.',
    { category: 'Software versions' }
  ),
  fn(
    'semver.ne',
    'Software versions differ',
    [
      ['left', 'string', 'amount'],
      ['right', 'string', "'2.0.0'"]
    ],
    'bool',
    'The versions must have different precedence. Build metadata is ignored.',
    { category: 'Software versions' }
  ),
  fn(
    'semver.gt',
    'Software version is later than',
    [
      ['left', 'string', 'amount'],
      ['right', 'string', "'2.0.0'"]
    ],
    'bool',
    'The first version must be later than the second.',
    { category: 'Software versions' }
  ),
  fn(
    'semver.gte',
    'Software version is at least',
    [
      ['left', 'string', 'amount'],
      ['right', 'string', "'2.0.0'"]
    ],
    'bool',
    'The first version must be the same as or later than the second.',
    { category: 'Software versions' }
  ),
  fn(
    'semver.lt',
    'Software version is earlier than',
    [
      ['left', 'string', 'amount'],
      ['right', 'string', "'2.0.0'"]
    ],
    'bool',
    'The first version must be earlier than the second.',
    { category: 'Software versions' }
  ),
  fn(
    'semver.lte',
    'Software version is at most',
    [
      ['left', 'string', 'amount'],
      ['right', 'string', "'2.0.0'"]
    ],
    'bool',
    'The first version must be the same as or earlier than the second.',
    { category: 'Software versions' }
  ),
  fn(
    'semver.between',
    'Software version is in range',
    [
      ['value', 'string', 'appVersion'],
      ['min', 'string', "'0'"],
      ['max', 'string', "'100'"]
    ],
    'bool',
    'The version must fall between the earliest and latest versions, including both limits.',
    { category: 'Software versions' }
  ),
  fn(
    'crypto.digest',
    'Compute a digest',
    [
      ['value', 'any', 'payload'],
      ['algorithm', 'string', "'sha-256'"]
    ],
    'string',
    'Calculates a digest with the selected algorithm and returns hexadecimal text.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'crypto.sha256',
    'SHA-256 digest',
    [['value', 'any', 'payload']],
    'string',
    'Calculates a SHA-256 digest and returns hexadecimal text.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'crypto.sha512',
    'SHA-512 digest',
    [['value', 'any', 'payload']],
    'string',
    'Calculates a SHA-512 digest and returns hexadecimal text.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'crypto.md5',
    'MD5 digest',
    [['value', 'any', 'payload']],
    'string',
    'Calculates an MD5 digest and returns hexadecimal text.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'crypto.hex',
    'Hexadecimal encoding',
    [['value', 'any', 'payload']],
    'string',
    'Encodes bytes as lowercase hexadecimal text. Existing hexadecimal text is normalized.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'crypto.isHex',
    'Valid hexadecimal text',
    [['value', 'string', 'payload']],
    'bool',
    'Checks for complete hexadecimal byte pairs. Spaces, colons, dashes and a 0x prefix are accepted.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'crypto.uuid',
    'Normalize UUID',
    [['value', 'string', 'payload']],
    'string',
    'Converts a UUID to its lowercase form with dashes.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'crypto.isUuid',
    'Valid UUID',
    [['value', 'string', 'payload']],
    'bool',
    'Checks whether the value can be read as a UUID.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'crypto.uuidEq',
    'Same UUID',
    [
      ['left', 'string', 'payload'],
      ['right', 'string', 'expectedId']
    ],
    'bool',
    'The UUIDs must identify the same value. Differences in text formatting are ignored.',
    { category: 'Digests and identifiers' }
  ),
  fn(
    'time.now',
    'Current time',
    [],
    'time',
    'Reads the clock on the evaluating Keeper. Different times of evaluation can produce different decisions.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.parse',
    'Read a timestamp',
    [['value', 'any', 'createdAt']],
    'time',
    'Reads a date and time from timestamp text or a numeric epoch.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.before',
    'Time is before',
    [
      ['left', 'time', 'createdAt'],
      ['right', 'time', 'evaluationTime']
    ],
    'bool',
    'The first time must be earlier than the second.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.after',
    'Time is after',
    [
      ['left', 'time', 'createdAt'],
      ['right', 'time', 'evaluationTime']
    ],
    'bool',
    'The first time must be later than the second.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.between',
    'Time is in range',
    [
      ['value', 'time', 'createdAt'],
      ['start', 'time', 'evaluationTime'],
      ['end', 'time', 'expiresAt']
    ],
    'bool',
    'The time must fall between the start and end, including both limits.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.durationSeconds',
    'Duration in seconds',
    [
      ['start', 'time', 'createdAt'],
      ['end', 'time', 'expiresAt']
    ],
    'int',
    'Counts whole seconds from the start to the end. An earlier end gives a negative result.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.ageSeconds',
    'Age in seconds',
    [
      ['timestamp', 'time', 'createdAt'],
      ['now', 'time', 'evaluationTime']
    ],
    'int',
    'Counts whole seconds between the timestamp and the reference time.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.ageMinutes',
    'Age in minutes',
    [
      ['timestamp', 'time', 'createdAt'],
      ['now', 'time', 'evaluationTime']
    ],
    'int',
    'Counts whole minutes between the timestamp and the reference time.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.ageHours',
    'Age in hours',
    [
      ['timestamp', 'time', 'createdAt'],
      ['now', 'time', 'evaluationTime']
    ],
    'int',
    'Counts whole hours between the timestamp and the reference time.',
    { category: 'Dates and durations' }
  ),
  fn(
    'time.ageDays',
    'Age in days',
    [
      ['timestamp', 'time', 'createdAt'],
      ['now', 'time', 'evaluationTime']
    ],
    'int',
    'Counts whole days between the timestamp and the reference time.',
    { category: 'Dates and durations' }
  ),
  fn(
    'int',
    'Convert to whole number',
    [['value', 'any', 'value']],
    'int',
    'Converts a supported value to a signed 64-bit whole number. Values outside its range cause an error.',
    { category: 'Value conversions', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'uint',
    'Convert to unsigned number',
    [['value', 'any', 'value']],
    'uint',
    'Converts a supported value to an unsigned 64-bit whole number. Negative or oversized values cause an error.',
    { category: 'Value conversions', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'double',
    'Convert to floating point',
    [['value', 'any', 'value']],
    'double',
    'Converts a supported value to a floating-point number. Precision can be lost for large or exact amounts.',
    { category: 'Value conversions', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn('string', 'Convert to text', [['value', 'any', 'value']], 'string', 'Converts a supported value to text.', {
    category: 'Value conversions',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn('bytes', 'Convert text to bytes', [['value', 'any', 'value']], 'bytes', 'Encodes text as UTF-8 bytes.', {
    category: 'Value conversions',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn('bool', 'Convert to yes or no', [['value', 'any', 'value']], 'bool', 'Converts a supported value to yes or no.', {
    category: 'Value conversions',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn(
    'timestamp',
    'Convert to timestamp',
    [['value', 'any', 'value']],
    'time',
    'Reads a timestamp from RFC 3339 text or whole seconds since 1970.',
    { category: 'Value conversions', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'duration',
    'Read a duration',
    [['value', 'any', 'value']],
    'duration',
    'Reads a duration in seconds, such as 90s or 1.5s.',
    { category: 'Value conversions', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'dyn',
    'Use dynamic value',
    [['value', 'any', 'value']],
    'any',
    'Keeps the value and lets its type be resolved during evaluation.',
    { category: 'Value conversions', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'type',
    'Kind of value',
    [['value', 'any', 'value']],
    'type',
    'Returns the type of the value for a type comparison.',
    { category: 'Value conversions', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'size',
    'Length or number of entries',
    [['value', 'any', 'items']],
    'int',
    'Counts characters, bytes or entries in a list or group of fields.',
    { category: 'Lengths and counts', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'has',
    'Field is present',
    [['field', 'expression', 'customer.country']],
    'bool',
    'Checks whether a field is present. A field containing null is still present.',
    { category: 'Field checks', source: 'docs/policy-language.md' }
  ),
  fn(
    'value.contains',
    'Text contains',
    [['text', 'string', "'office'"]],
    'bool',
    'The text must contain the selected text with the same capitalization.',
    { receiver: 'value', receiverType: 'string', category: 'Text', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'value.startsWith',
    'Text starts with',
    [['text', 'string', "'https://'"]],
    'bool',
    'The text must start with the selected text with the same capitalization.',
    { receiver: 'value', receiverType: 'string', category: 'Text', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'value.endsWith',
    'Text ends with',
    [['text', 'string', "'.example'"]],
    'bool',
    'The text must end with the selected text with the same capitalization.',
    { receiver: 'value', receiverType: 'string', category: 'Text', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'value.matches',
    'Text matches a regular expression',
    [['pattern', 'string', "'^[A-Z]{3}$'"]],
    'bool',
    'Checks text against an RE2 regular expression. An invalid pattern causes an error.',
    { receiver: 'value', receiverType: 'string', category: 'Text', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'matches',
    'Match text against regular expression',
    [
      ['text', 'string', 'currency'],
      ['pattern', 'string', "'^[A-Z]{3}$'"]
    ],
    'bool',
    'Checks text against an RE2 regular expression. An invalid pattern causes an error.',
    { category: 'Text', source: 'CEL 0.14.0 · CelStandardDeclarations.java' }
  ),
  fn(
    'value.size',
    'Length or number of entries',
    [],
    'int',
    'Counts characters, bytes or entries in a list or group of fields.',
    {
      receiver: 'value',
      receiverType: 'any',
      category: 'Lengths and counts',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.all',
    'Every entry satisfies a condition',
    [
      ['item', 'expression', 'item'],
      ['condition', 'expression', 'item.amount > 0']
    ],
    'bool',
    'Every entry must satisfy the condition. An empty collection passes.',
    {
      receiver: 'value',
      receiverType: 'list',
      category: 'List conditions',
      source: 'CEL 0.14.0 · CelStandardMacro.java'
    }
  ),
  fn(
    'value.exists',
    'At least one entry satisfies a condition',
    [
      ['item', 'expression', 'item'],
      ['condition', 'expression', 'item.amount > 0']
    ],
    'bool',
    'At least one entry must satisfy the condition. An empty collection fails.',
    {
      receiver: 'value',
      receiverType: 'list',
      category: 'List conditions',
      source: 'CEL 0.14.0 · CelStandardMacro.java'
    }
  ),
  fn(
    'value.exists_one',
    'Exactly one entry satisfies a condition',
    [
      ['item', 'expression', 'item'],
      ['condition', 'expression', 'item.amount > 0']
    ],
    'bool',
    'Exactly one entry must satisfy the condition.',
    {
      receiver: 'value',
      receiverType: 'list',
      category: 'List conditions',
      source: 'CEL 0.14.0 · CelStandardMacro.java'
    }
  ),
  fn(
    'value.filter',
    'Keep entries satisfying a condition',
    [
      ['item', 'expression', 'item'],
      ['condition', 'expression', 'item.amount > 0']
    ],
    'list',
    'Keeps only the entries that satisfy the condition.',
    {
      receiver: 'value',
      receiverType: 'list',
      category: 'List conditions',
      source: 'CEL 0.14.0 · CelStandardMacro.java'
    }
  ),
  fn(
    'value.map',
    'Transform every entry',
    [
      ['item', 'expression', 'item'],
      ['transformation', 'expression', 'item.amount']
    ],
    'list',
    'Calculates a new value for each entry and returns the results in a list.',
    {
      receiver: 'value',
      receiverType: 'list',
      category: 'List conditions',
      source: 'CEL 0.14.0 · CelStandardMacro.java'
    }
  ),
  fn(
    'value.map',
    'Filter and transform entries',
    [
      ['item', 'expression', 'item'],
      ['condition', 'expression', 'item.amount > 0'],
      ['transformation', 'expression', 'item.amount']
    ],
    'list',
    'Calculates new values for the entries that satisfy the condition.',
    {
      id: 'value.map.filtered',
      receiver: 'value',
      receiverType: 'list',
      category: 'List conditions',
      source: 'CEL 0.14.0 · CelStandardMacro.java'
    }
  ),
  fn(
    'value.slice',
    'Part of a list',
    [
      ['start', 'int', '0'],
      ['end', 'int', '2']
    ],
    'list',
    'Returns entries from the start position up to the end position. The start is included and the end is excluded.',
    { receiver: 'value', receiverType: 'list', category: 'Lists', source: 'CEL 0.14.0 · CelListsExtensions.java' }
  ),
  fn('value.flatten', 'Flatten nested lists', [], 'list', 'Removes one level of nesting from the list.', {
    receiver: 'value',
    receiverType: 'list',
    category: 'Lists',
    source: 'CEL 0.14.0 · CelListsExtensions.java'
  }),
  fn('value.reverse', 'Reverse a list', [], 'list', 'Returns the list in reverse order.', {
    receiver: 'value',
    receiverType: 'list',
    category: 'Lists',
    source: 'CEL 0.14.0 · CelListsExtensions.java'
  }),
  fn('value.distinct', 'Unique list entries', [], 'list', 'Removes repeated entries.', {
    receiver: 'value',
    receiverType: 'list',
    category: 'Lists',
    source: 'CEL 0.14.0 · CelListsExtensions.java'
  }),
  fn('value.sort', 'Sort a list', [], 'list', 'Sorts comparable entries in ascending order.', {
    receiver: 'value',
    receiverType: 'list',
    category: 'Lists',
    source: 'CEL 0.14.0 · CelListsExtensions.java'
  }),
  fn(
    'value.sortBy',
    'Sort a list by a value',
    [
      ['item', 'expression', 'item'],
      ['key', 'expression', 'item.amount']
    ],
    'list',
    'Sorts entries in ascending order using the selected value from each entry.',
    { receiver: 'value', receiverType: 'list', category: 'Lists', source: 'CEL 0.14.0 · CelListsExtensions.java' }
  ),
  fn(
    'value.flatten',
    'Flatten to a depth',
    [['depth', 'int', '2']],
    'list',
    'Removes the selected number of nesting levels. A depth of zero keeps the original list.',
    {
      id: 'value.flatten.depth',
      receiver: 'value',
      receiverType: 'list',
      category: 'Lists',
      source: 'CEL 0.14.0 · CelListsExtensions.java'
    }
  ),
  fn(
    'lists.range',
    'Whole numbers from zero',
    [['end', 'int', '5']],
    'list',
    'Creates a list from zero up to the selected end, excluding the end.',
    { category: 'Lists', source: 'CEL 0.14.0 · CelListsExtensions.java' }
  ),
  fn('value.getFullYear', 'Year', [], 'int', 'Returns the four-digit year. Uses UTC.', {
    receiver: 'value',
    receiverType: 'time',
    category: 'Calendar',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn(
    'value.getFullYear',
    'Year in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the four-digit year. Uses the selected timezone.',
    {
      id: 'value.getFullYear.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn('value.getMonth', 'Month', [], 'int', 'Returns the month from 0 for January to 11 for December. Uses UTC.', {
    receiver: 'value',
    receiverType: 'time',
    category: 'Calendar',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn(
    'value.getMonth',
    'Month in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the month from 0 for January to 11 for December. Uses the selected timezone.',
    {
      id: 'value.getMonth.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.getDayOfYear',
    'Day of year',
    [],
    'int',
    'Returns the day of the year, starting at 0 for January 1. Uses UTC.',
    {
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.getDayOfYear',
    'Day of year in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the day of the year, starting at 0 for January 1. Uses the selected timezone.',
    {
      id: 'value.getDayOfYear.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.getDayOfMonth',
    'Day of month from zero',
    [],
    'int',
    'Returns the day of the month, starting at 0 for the first day. Uses UTC.',
    {
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.getDayOfMonth',
    'Day of month from zero in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the day of the month, starting at 0 for the first day. Uses the selected timezone.',
    {
      id: 'value.getDayOfMonth.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn('value.getDate', 'Day of month', [], 'int', 'Returns the day of the month from 1 to 31. Uses UTC.', {
    receiver: 'value',
    receiverType: 'time',
    category: 'Calendar',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn(
    'value.getDate',
    'Day of month in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the day of the month from 1 to 31. Uses the selected timezone.',
    {
      id: 'value.getDate.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.getDayOfWeek',
    'Day of week',
    [],
    'int',
    'Returns the weekday from 0 for Sunday to 6 for Saturday. Uses UTC.',
    {
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.getDayOfWeek',
    'Day of week in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the weekday from 0 for Sunday to 6 for Saturday. Uses the selected timezone.',
    {
      id: 'value.getDayOfWeek.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn('value.getHours', 'Hour', [], 'int', 'Returns the hour from 0 to 23. Uses UTC.', {
    receiver: 'value',
    receiverType: 'time',
    category: 'Calendar',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn(
    'value.getHours',
    'Hour in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the hour from 0 to 23. Uses the selected timezone.',
    {
      id: 'value.getHours.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn('value.getMinutes', 'Minute', [], 'int', 'Returns the minute from 0 to 59. Uses UTC.', {
    receiver: 'value',
    receiverType: 'time',
    category: 'Calendar',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn(
    'value.getMinutes',
    'Minute in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the minute from 0 to 59. Uses the selected timezone.',
    {
      id: 'value.getMinutes.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn('value.getSeconds', 'Second', [], 'int', 'Returns the second from 0 to 59. Uses UTC.', {
    receiver: 'value',
    receiverType: 'time',
    category: 'Calendar',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn(
    'value.getSeconds',
    'Second in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the second from 0 to 59. Uses the selected timezone.',
    {
      id: 'value.getSeconds.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.getMilliseconds',
    'Millisecond',
    [],
    'int',
    'Returns the milliseconds within the second, from 0 to 999. Uses UTC.',
    {
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'value.getMilliseconds',
    'Millisecond in a timezone',
    [['timezone', 'string', "'UTC'"]],
    'int',
    'Returns the milliseconds within the second, from 0 to 999. Uses the selected timezone.',
    {
      id: 'value.getMilliseconds.timezone',
      receiver: 'value',
      receiverType: 'time',
      category: 'Calendar',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn('value.getHours', 'Duration in hours', [], 'int', 'Returns the total duration in whole hours.', {
    id: 'duration.getHours',
    receiver: 'value',
    receiverType: 'duration',
    category: 'Durations',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn('value.getMinutes', 'Duration in minutes', [], 'int', 'Returns the total duration in whole minutes.', {
    id: 'duration.getMinutes',
    receiver: 'value',
    receiverType: 'duration',
    category: 'Durations',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn('value.getSeconds', 'Duration in seconds', [], 'int', 'Returns the total duration in whole seconds.', {
    id: 'duration.getSeconds',
    receiver: 'value',
    receiverType: 'duration',
    category: 'Durations',
    source: 'CEL 0.14.0 · CelStandardDeclarations.java'
  }),
  fn(
    'value.getMilliseconds',
    'Duration in milliseconds',
    [],
    'int',
    'Returns the total duration in whole milliseconds.',
    {
      id: 'duration.getMilliseconds',
      receiver: 'value',
      receiverType: 'duration',
      category: 'Durations',
      source: 'CEL 0.14.0 · CelStandardDeclarations.java'
    }
  ),
  fn(
    'payment.payeeIs',
    'Payment recipient matches',
    [['merchant', 'object', 'merchants.officeShop']],
    'bool',
    'The payment recipient must match every configured identity field of the selected merchant.',
    {
      category: 'Payments',
      receiver: 'payment',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'payment.methodIs',
    'Payment method matches',
    [['method', 'object', 'methods.companyCard']],
    'bool',
    'The payment method must match the selected method ID and its type, when specified.',
    {
      category: 'Payments',
      receiver: 'payment',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'checkout.merchantIs',
    'Checkout merchant matches',
    [['merchant', 'object', 'merchants.officeShop']],
    'bool',
    'The seller in the checkout must match the selected merchant identity.',
    {
      category: 'Payments',
      receiver: 'checkout',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'payment.amountAtMost',
    'Payment amount is at most',
    [
      ['limit', 'string', "'100.00'"],
      ['currency', 'string', "'USD'"]
    ],
    'bool',
    'The payment must use this currency and stay within this limit. Enter dollars or other major currency units.',
    {
      category: 'Payments',
      receiver: 'payment',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'payment.amountAtLeast',
    'Payment amount is at least',
    [
      ['limit', 'string', "'1.00'"],
      ['currency', 'string', "'USD'"]
    ],
    'bool',
    'The payment must use this currency and meet this minimum. Enter dollars or other major currency units.',
    {
      category: 'Payments',
      receiver: 'payment',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'payment.amountEquals',
    'Payment amount is exactly',
    [
      ['amount', 'string', "'49.99'"],
      ['currency', 'string', "'USD'"]
    ],
    'bool',
    'The payment must use exactly this amount and currency. Enter dollars or other major currency units.',
    {
      category: 'Payments',
      receiver: 'payment',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'request.totalAtMost',
    'Complete request total is at most',
    [
      ['limit', 'string', "'150.00'"],
      ['currency', 'string', "'USD'"]
    ],
    'bool',
    'All actions in this request must have known amounts in this currency, with a combined total within the limit.',
    {
      category: 'Payments',
      receiver: 'request',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'delegation.merchantsLimitedTo',
    'Future merchants are limited to',
    [['merchants', 'list', '[merchants.officeShop]', 'object']],
    'bool',
    'Future spending must explicitly restrict merchants to these identities. A missing or empty restriction fails.',
    {
      category: 'Future payment permissions',
      receiver: 'delegation',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'delegation.payeesLimitedTo',
    'Future recipients are limited to',
    [['merchants', 'list', '[merchants.officeShop]', 'object']],
    'bool',
    'Future spending must explicitly restrict payment recipients to these identities. A missing or empty restriction fails.',
    {
      category: 'Future payment permissions',
      receiver: 'delegation',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'delegation.methodsLimitedTo',
    'Future payment methods are limited to',
    [['methods', 'list', '[methods.companyCard]', 'object']],
    'bool',
    'Future spending must explicitly restrict payment methods to this list. A missing or empty restriction fails.',
    {
      category: 'Future payment permissions',
      receiver: 'delegation',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'delegation.maxAmountAtMost',
    'Future payment maximum is at most',
    [
      ['limit', 'string', "'100.00'"],
      ['currency', 'string', "'USD'"]
    ],
    'bool',
    'Future payments must have a fixed amount or maximum within this currency limit, in major units.',
    {
      category: 'Future payment permissions',
      receiver: 'delegation',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  ),
  fn(
    'delegation.hasOnlyConstraints',
    'Only these future constraints',
    [
      [
        'constraints',
        'list',
        "['checkout.allowed_merchants', 'payment.allowed_payees', 'payment.amount_range']",
        'string'
      ]
    ],
    'bool',
    'Every future-spending constraint must have a selected type. Add separate checks to require merchant, method or amount limits.',
    {
      category: 'Future payment permissions',
      receiver: 'delegation',
      receiverType: 'object',
      authorityTypes: ['ap2.mandate', 'mcintent.mandate'],
      source: 'docs/intents/payments.md · PaymentFunctions.java'
    }
  )
];

function nativeFields(source: string, rows: FieldTuple[]): VerdictField[] {
  return rows.map(([path, type, label, description, optional, items]) => ({
    path,
    type,
    label,
    description,
    source,
    ...(optional ? { optional } : {}),
    ...(items ? { items } : {})
  }));
}

export const VERDICT_FIELDS: Record<string, VerdictField[]> = {
  custom: nativeFields('docs/intents/typed.md', [
    [
      'effects',
      'list',
      'Mapped effects',
      'Effects mapped from request fields, in their configured units.',
      false,
      'object'
    ]
  ]),
  'evm.transaction': nativeFields('docs/intents/evm.md', [
    ['type', 'string', 'Transaction type', 'Encoded numeric type: "0", "1" or "2".'],
    ['chainId', 'int', 'Chain ID', 'Identifies the EVM network. May be empty for legacy transactions.', true],
    ['nonce', 'bigint', 'Nonce', 'Number that orders transactions from the sending account.'],
    ['gasPrice', 'bigint', 'Gas price', 'Price per gas unit in wei. Empty for EIP-1559 transactions.', true],
    ['gasLimit', 'bigint', 'Gas limit', 'Maximum gas the transaction may consume.'],
    [
      'maxPriorityFeePerGas',
      'bigint',
      'Maximum priority fee per gas',
      'Maximum tip per gas unit in wei. Used by EIP-1559 transactions.',
      true
    ],
    [
      'maxFeePerGas',
      'bigint',
      'Maximum fee per gas',
      'Maximum total price per gas unit in wei. Used by EIP-1559 transactions.',
      true
    ],
    [
      'to',
      'string',
      'Destination contract or account',
      'Lowercase EVM address; can be null for contract creation.',
      true
    ],
    ['value', 'bigint', 'Native value', 'Amount in wei.'],
    ['data', 'string', 'Call data', 'Encoded call data as hex.'],
    ['selector', 'string', 'Function selector', 'First four call-data bytes; absent for native transfers.', true],
    ['transaction', 'object', 'Complete transaction', 'The transaction fields grouped under one name.'],
    ['transaction.type', 'string', 'Transaction · Transaction type', 'Encoded numeric type: "0", "1" or "2".'],
    [
      'transaction.chainId',
      'int',
      'Transaction · Chain ID',
      'Identifies the EVM network. May be empty for legacy transactions.',
      true
    ],
    ['transaction.nonce', 'bigint', 'Transaction · Nonce', 'Number that orders transactions from the sending account.'],
    [
      'transaction.gasPrice',
      'bigint',
      'Transaction · Gas price',
      'Price per gas unit in wei. Empty for EIP-1559 transactions.',
      true
    ],
    ['transaction.gasLimit', 'bigint', 'Transaction · Gas limit', 'Maximum gas the transaction may consume.'],
    [
      'transaction.maxPriorityFeePerGas',
      'bigint',
      'Transaction · Maximum priority fee per gas',
      'Maximum tip per gas unit in wei. Used by EIP-1559 transactions.',
      true
    ],
    [
      'transaction.maxFeePerGas',
      'bigint',
      'Transaction · Maximum fee per gas',
      'Maximum total price per gas unit in wei. Used by EIP-1559 transactions.',
      true
    ],
    [
      'transaction.to',
      'string',
      'Transaction · Destination contract or account',
      'Lowercase EVM address; can be null for contract creation.',
      true
    ],
    ['transaction.value', 'bigint', 'Transaction · Native value', 'Amount in wei.'],
    ['transaction.data', 'string', 'Transaction · Call data', 'Encoded call data as hex.'],
    [
      'transaction.selector',
      'string',
      'Transaction · Function selector',
      'First four call-data bytes; absent for native transfers.',
      true
    ],
    [
      'effects',
      'list',
      'Described effects',
      'Transfers, approvals and other effects of the transaction.',
      false,
      'object'
    ],
    [
      'call',
      'object',
      'Decoded contract call',
      'Decoded call for a configured contract; can be absent for native transfers.',
      true
    ],
    ['call.contract', 'string', 'Decoded contract', 'Lowercase contract address.', true],
    ['call.function', 'string', 'Called function', 'Decoded ABI function name.', true],
    ['call.signature', 'string', 'Function signature', 'Complete ABI function signature.', true],
    ['call.selector', 'string', 'Decoded function selector', 'Encoded ABI selector.', true],
    [
      'call.arguments',
      'object',
      'Decoded arguments',
      'Names and numeric positions from configured ABI arguments.',
      true
    ]
  ]),
  'bitcoin.transaction': nativeFields('docs/intents/bitcoin.md', [
    ['protocol', 'string', 'Protocol', 'Always BTC.'],
    [
      'network',
      'string',
      'Bitcoin network',
      'Network selected for decoding Bitcoin addresses: MAINNET, TESTNET, SIGNET or REGTEST.'
    ],
    ['asset', 'string', 'Asset', 'Always BTC.'],
    ['assetDecimals', 'int', 'Asset decimal places', 'Always 8.'],
    ['txId', 'string', 'Transaction ID', 'Transaction identifier calculated without witness data.'],
    ['wtxId', 'string', 'Witness transaction ID', 'Transaction identifier calculated with witness data.'],
    ['version', 'int', 'Transaction version', 'Version of the Bitcoin transaction format.'],
    ['lockTime', 'int', 'Lock time', 'Block height or epoch seconds, according to lockTimeType.'],
    ['lockTimeType', 'string', 'Lock time kind', 'Whether the lock time represents a block height or a timestamp.'],
    ['segwit', 'bool', 'Uses SegWit', 'Whether the transaction uses SegWit.'],
    ['weight', 'int', 'Transaction weight', 'Transaction weight in weight units.'],
    ['vsize', 'int', 'Virtual size', 'Size in virtual bytes, calculated from transaction weight.'],
    ['inputCount', 'int', 'Number of inputs', 'Number of previous outputs spent by this transaction.'],
    ['outputCount', 'int', 'Number of outputs', 'Number of outputs created by this transaction.'],
    ['rbf', 'bool', 'Signals replace-by-fee', 'Whether an input sequence signals replace-by-fee.'],
    ['transaction', 'object', 'Complete transaction', 'The transaction fields grouped under one name.'],
    ['transaction.protocol', 'string', 'Transaction · Protocol', 'Always BTC.'],
    [
      'transaction.network',
      'string',
      'Transaction · Bitcoin network',
      'Network selected for decoding Bitcoin addresses: MAINNET, TESTNET, SIGNET or REGTEST.'
    ],
    ['transaction.asset', 'string', 'Transaction · Asset', 'Always BTC.'],
    ['transaction.assetDecimals', 'int', 'Transaction · Asset decimal places', 'Always 8.'],
    [
      'transaction.txId',
      'string',
      'Transaction · Transaction ID',
      'Transaction identifier calculated without witness data.'
    ],
    [
      'transaction.wtxId',
      'string',
      'Transaction · Witness transaction ID',
      'Transaction identifier calculated with witness data.'
    ],
    ['transaction.version', 'int', 'Transaction · Transaction version', 'Version of the Bitcoin transaction format.'],
    [
      'transaction.lockTime',
      'int',
      'Transaction · Lock time',
      'Block height or epoch seconds, according to lockTimeType.'
    ],
    [
      'transaction.lockTimeType',
      'string',
      'Transaction · Lock time kind',
      'Whether the lock time represents a block height or a timestamp.'
    ],
    ['transaction.segwit', 'bool', 'Transaction · Uses SegWit', 'Whether the transaction uses SegWit.'],
    ['transaction.weight', 'int', 'Transaction · Transaction weight', 'Transaction weight in weight units.'],
    [
      'transaction.vsize',
      'int',
      'Transaction · Virtual size',
      'Size in virtual bytes, calculated from transaction weight.'
    ],
    [
      'transaction.inputCount',
      'int',
      'Transaction · Number of inputs',
      'Number of previous outputs spent by this transaction.'
    ],
    [
      'transaction.outputCount',
      'int',
      'Transaction · Number of outputs',
      'Number of outputs created by this transaction.'
    ],
    [
      'transaction.rbf',
      'bool',
      'Transaction · Signals replace-by-fee',
      'Whether an input sequence signals replace-by-fee.'
    ],
    [
      'effects',
      'list',
      'Described effects',
      'Transfers, approvals and other effects of the transaction.',
      false,
      'object'
    ],
    ['sighash', 'object', 'Signature scope', 'Which inputs and outputs each signature commits to.'],
    ['sighash.all', 'bool', 'Signs all outputs', 'True when the signature commits to every output.'],
    ['sighash.anyoneCanPay', 'bool', 'Anyone-can-pay flag', 'True when the signature commits only to its own input.'],
    ['signing', 'object', 'Selected inputs to sign', 'The input indexes selected for signing.'],
    ['signing.single', 'bool', 'Signs exactly one input', 'True when exactly one input is selected for signing.'],
    ['signing.allInputs', 'bool', 'Signs every input', 'True when every input is selected for signing.'],
    ['signing.inputIndex', 'int', 'Selected input index', 'Null when more than one input is selected.', true],
    [
      'signing.inputIndexes',
      'list',
      'Selected input indices',
      'Indices of every input selected for signing.',
      false,
      'int'
    ],
    [
      'inputs',
      'list',
      'Transaction inputs',
      'Every spent output resolved from complete previous transactions.',
      false,
      'object'
    ],
    [
      'outputs',
      'list',
      'Transaction outputs',
      'Every recipient, change and data output. Amounts are satoshis.',
      false,
      'object'
    ],
    [
      'previousTransactions',
      'list',
      'Previous transactions',
      'Full transactions resolving the spent outputs.',
      false,
      'object'
    ],
    ['totalInput', 'bigint', 'Total input amount', 'Satoshis.'],
    ['totalOutput', 'bigint', 'Total output amount', 'Satoshis.'],
    ['fee', 'bigint', 'Transaction fee', 'Total input minus total output, in satoshis.']
  ]),
  'tron.transaction': nativeFields('docs/intents/tron.md', [
    ['hash', 'string', 'Transaction hash', 'Identifier calculated from the encoded transaction.'],
    ['timestamp', 'int', 'Transaction timestamp', 'Epoch milliseconds.'],
    ['expiration', 'int', 'Transaction expiration', 'Epoch milliseconds.'],
    ['feeLimit', 'int', 'Fee limit', 'Integer fee limit in Sun.'],
    ['refBlockBytes', 'string', 'Reference block bytes', 'Bytes identifying the referenced TRON block.'],
    ['refBlockHash', 'string', 'Reference block hash', 'Hash bytes of the referenced TRON block.'],
    ['memoHex', 'string', 'Memo', 'Memo encoded as hex.'],
    ['contracts', 'list', 'Transaction contracts', 'All decoded TRX/TRC20 contracts.', false, 'object'],
    ['transaction', 'object', 'Complete transaction', 'The transaction fields grouped under one name.'],
    [
      'transaction.hash',
      'string',
      'Transaction · Transaction hash',
      'Identifier calculated from the encoded transaction.'
    ],
    ['transaction.timestamp', 'int', 'Transaction · Transaction timestamp', 'Epoch milliseconds.'],
    ['transaction.expiration', 'int', 'Transaction · Transaction expiration', 'Epoch milliseconds.'],
    ['transaction.feeLimit', 'int', 'Transaction · Fee limit', 'Integer fee limit in Sun.'],
    [
      'transaction.refBlockBytes',
      'string',
      'Transaction · Reference block bytes',
      'Bytes identifying the referenced TRON block.'
    ],
    [
      'transaction.refBlockHash',
      'string',
      'Transaction · Reference block hash',
      'Hash bytes of the referenced TRON block.'
    ],
    ['transaction.memoHex', 'string', 'Transaction · Memo', 'Memo encoded as hex.'],
    [
      'transaction.contracts',
      'list',
      'Transaction · Transaction contracts',
      'All decoded TRX/TRC20 contracts.',
      false,
      'object'
    ],
    [
      'effects',
      'list',
      'Described effects',
      'Transfers, approvals and other effects of the transaction.',
      false,
      'object'
    ]
  ]),
  'solana.transaction': nativeFields('docs/intents/solana.md', [
    ['version', 'string', 'Message version', 'Version of the Bitcoin transaction format.'],
    ['feePayer', 'string', 'Fee payer', 'Account that pays the transaction fee.'],
    ['recentBlockhash', 'string', 'Recent block hash', 'Recent block identifier used to limit transaction lifetime.'],
    ['requiredSignatures', 'int', 'Required signatures', 'Number of signatures required by the transaction message.'],
    ['computeUnitLimit', 'int', 'Compute unit limit', 'Null when not specified.', true],
    ['computeUnitPrice', 'bigint', 'Compute unit price', 'Micro-lamports per compute unit; zero when not specified.'],
    [
      'instructions',
      'list',
      'Decoded instructions',
      'Program, accounts, signer/writable flags and instruction data.',
      false,
      'object'
    ],
    ['transaction', 'object', 'Complete transaction', 'The transaction fields grouped under one name.'],
    ['transaction.version', 'string', 'Transaction · Message version', 'legacy or v0.'],
    ['transaction.feePayer', 'string', 'Transaction · Fee payer', 'Account that pays the transaction fee.'],
    [
      'transaction.recentBlockhash',
      'string',
      'Transaction · Recent block hash',
      'Recent block identifier used to limit transaction lifetime.'
    ],
    [
      'transaction.requiredSignatures',
      'int',
      'Transaction · Required signatures',
      'Number of signatures required by the transaction message.'
    ],
    ['transaction.computeUnitLimit', 'int', 'Transaction · Compute unit limit', 'Null when not specified.', true],
    [
      'transaction.computeUnitPrice',
      'bigint',
      'Transaction · Compute unit price',
      'Micro-lamports per compute unit; zero when not specified.'
    ],
    [
      'transaction.instructions',
      'list',
      'Transaction · Decoded instructions',
      'Program, accounts, signer/writable flags and instruction data.',
      false,
      'object'
    ],
    [
      'effects',
      'list',
      'Described effects',
      'Transfers, approvals and other effects of the transaction.',
      false,
      'object'
    ]
  ]),
  'xrp.transaction': nativeFields('docs/intents/xrp.md', [
    ['type', 'string', 'Transaction kind', 'payment or batch.'],
    ['account', 'string', 'Sending account', 'Account that submits the XRP transaction.'],
    ['fee', 'bigint', 'Transaction fee', 'Drops; the outer fee for a batch.'],
    ['sequence', 'int', 'Account sequence', 'Sequence number of the sending XRP account.'],
    ['lastLedgerSequence', 'int', 'Last ledger sequence', 'Optional submission bound.', true],
    ['sourceTag', 'int', 'Source tag', 'Optional source tag.', true],
    ['flags', 'int', 'Transaction flags', 'Optional flags.', true],
    ['signingPublicKey', 'string', 'Signing public key', 'Public key declared for signing this XRP transaction.'],
    ['destination', 'string', 'Payment destination', 'Null for a batch.', true],
    ['amount', 'bigint', 'Payment amount', 'Drops; null for a batch.', true],
    [
      'destinationTag',
      'int',
      'Destination tag',
      'May be required to distinguish recipients at shared addresses. Null for a batch.',
      true
    ],
    ['payments', 'list', 'Inner batch payments', 'Every inner payment; empty for a direct payment.', false, 'object'],
    ['transaction', 'object', 'Complete transaction', 'The transaction fields grouped under one name.'],
    ['transaction.type', 'string', 'Transaction · Transaction kind', 'payment or batch.'],
    ['transaction.account', 'string', 'Transaction · Sending account', 'Account that submits the XRP transaction.'],
    ['transaction.fee', 'bigint', 'Transaction · Transaction fee', 'Drops; the outer fee for a batch.'],
    ['transaction.sequence', 'int', 'Transaction · Account sequence', 'Sequence number of the sending XRP account.'],
    ['transaction.lastLedgerSequence', 'int', 'Transaction · Last ledger sequence', 'Optional submission bound.', true],
    ['transaction.sourceTag', 'int', 'Transaction · Source tag', 'Optional source tag.', true],
    ['transaction.flags', 'int', 'Transaction · Transaction flags', 'Optional flags.', true],
    [
      'transaction.signingPublicKey',
      'string',
      'Transaction · Signing public key',
      'Public key declared for signing this XRP transaction.'
    ],
    ['transaction.destination', 'string', 'Transaction · Payment destination', 'Null for a batch.', true],
    ['transaction.amount', 'bigint', 'Transaction · Payment amount', 'Drops; null for a batch.', true],
    [
      'transaction.destinationTag',
      'int',
      'Transaction · Destination tag',
      'May be required to distinguish recipients at shared addresses. Null for a batch.',
      true
    ],
    [
      'transaction.payments',
      'list',
      'Transaction · Inner batch payments',
      'Every inner payment; empty for a direct payment.',
      false,
      'object'
    ],
    [
      'effects',
      'list',
      'Described effects',
      'Transfers, approvals and other effects of the transaction.',
      false,
      'object'
    ]
  ]),
  'x509.tbs-certificate': nativeFields('docs/intents/x509.md', [
    ['encodedDerHex', 'string', 'Certificate body in hex', 'DER-encoded certificate body as hexadecimal text.'],
    ['encodedSha256', 'string', 'Certificate body SHA-256', 'SHA-256 digest of the DER-encoded certificate body.'],
    ['version', 'int', 'Certificate version', 'Certificate version: 1, 2 or 3.'],
    ['serialNumber', 'object', 'Serial number', 'Certificate serial number in numeric, decimal and hexadecimal forms.'],
    ['serialNumber.value', 'bigint', 'Numeric serial number', 'Serial number as a whole number.'],
    ['serialNumber.decimal', 'string', 'Serial number in decimal', 'Serial number as decimal text.'],
    ['serialNumber.hex', 'string', 'Serial number in hex', 'Serial number as hexadecimal text.'],
    ['signature', 'object', 'Signature algorithm', 'Algorithm declared for the certificate signature.'],
    [
      'signature.algorithm',
      'string',
      'Signature algorithm name',
      'Name of the declared certificate signature algorithm.'
    ],
    [
      'signature.oid',
      'string',
      'Signature algorithm OID',
      'Object identifier of the declared certificate signature algorithm.'
    ],
    ['signature.parametersHex', 'string', 'Signature parameters', 'Algorithm parameters in hex; optional.', true],
    ['issuer', 'object', 'Issuer identity', 'Distinguished name of the certificate issuer.'],
    ['subject', 'object', 'Subject identity', 'Distinguished name of the entity receiving the certificate.'],
    ['validity', 'object', 'Validity window', 'Start and end of the certificate validity period.'],
    ['validity.notBefore', 'time', 'Valid from', 'Start of the certificate validity period.'],
    ['validity.notAfter', 'time', 'Valid until', 'End of the certificate validity period.'],
    [
      'subjectPublicKeyInfo',
      'object',
      'Subject public key',
      'Public key being certified, including its algorithm and encoding.'
    ],
    [
      'subjectPublicKeyInfo.algorithm',
      'string',
      'Public key algorithm',
      'Algorithm of the public key being certified.'
    ],
    [
      'subjectPublicKeyInfo.algorithmOid',
      'string',
      'Public key algorithm OID',
      'Object identifier of the public-key algorithm.'
    ],
    ['subjectPublicKeyInfo.format', 'string', 'Public key format', 'Encoding format of the public key.'],
    [
      'subjectPublicKeyInfo.encodedDerHex',
      'string',
      'Public key in hex',
      'DER-encoded public-key information as hexadecimal text.'
    ],
    [
      'subjectPublicKeyInfo.encodedSha1',
      'string',
      'Public key SHA-1',
      'SHA-1 digest of the encoded public-key information.'
    ],
    [
      'subjectPublicKeyInfo.encodedSha256',
      'string',
      'Public key SHA-256',
      'SHA-256 digest of the encoded public-key information.'
    ],
    ['issuerUniqueID', 'list', 'Issuer unique ID bits', 'Optional issuer ID.', true, 'bool'],
    ['subjectUniqueID', 'list', 'Subject unique ID bits', 'Optional subject ID.', true, 'bool'],
    ['extensions', 'object', 'Certificate extensions', 'Additional certificate constraints and permitted uses.'],
    [
      'extensions.criticalOids',
      'list',
      'Critical extension OIDs',
      'Every critical extension identifier.',
      false,
      'string'
    ],
    [
      'extensions.nonCriticalOids',
      'list',
      'Noncritical extension OIDs',
      'Every noncritical extension identifier.',
      false,
      'string'
    ],
    ['extensions.byOid', 'object', 'Extensions by OID', 'Certificate extensions indexed by their object identifiers.'],
    [
      'issuer.rfc2253',
      'string',
      'Issuer distinguished name',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'issuer.canonical',
      'string',
      'Issuer canonical name',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'issuer.attributes',
      'object',
      'Issuer name attributes',
      'Missing optional name attributes are null or empty lists.'
    ],
    [
      'issuer.commonName',
      'string',
      'Issuer common name',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'issuer.organization',
      'string',
      'Issuer organization',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'issuer.organizationalUnits',
      'list',
      'Issuer organizational units',
      'Missing optional name attributes are null or empty lists.',
      false,
      'string'
    ],
    ['issuer.country', 'string', 'Issuer country', 'Missing optional name attributes are null or empty lists.', true],
    [
      'issuer.stateOrProvince',
      'string',
      'Issuer state or province',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    ['issuer.locality', 'string', 'Issuer locality', 'Missing optional name attributes are null or empty lists.', true],
    [
      'issuer.emailAddress',
      'string',
      'Issuer email address',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'subject.rfc2253',
      'string',
      'Subject distinguished name',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'subject.canonical',
      'string',
      'Subject canonical name',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'subject.attributes',
      'object',
      'Subject name attributes',
      'Missing optional name attributes are null or empty lists.'
    ],
    [
      'subject.commonName',
      'string',
      'Subject common name',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'subject.organization',
      'string',
      'Subject organization',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'subject.organizationalUnits',
      'list',
      'Subject organizational units',
      'Missing optional name attributes are null or empty lists.',
      false,
      'string'
    ],
    ['subject.country', 'string', 'Subject country', 'Missing optional name attributes are null or empty lists.', true],
    [
      'subject.stateOrProvince',
      'string',
      'Subject state or province',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'subject.locality',
      'string',
      'Subject locality',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'subject.emailAddress',
      'string',
      'Subject email address',
      'Missing optional name attributes are null or empty lists.',
      true
    ],
    [
      'extensions.subjectAltName',
      'object',
      'Subject alternative names',
      'Additional names of the entity receiving the certificate.'
    ],
    [
      'extensions.subjectAltName.all',
      'list',
      'Subject all names',
      'Empty when no names of this kind are present.',
      false,
      'object'
    ],
    [
      'extensions.subjectAltName.otherNames',
      'list',
      'Subject other names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.subjectAltName.rfc822Names',
      'list',
      'Subject email names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.subjectAltName.dnsNames',
      'list',
      'Subject DNS names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.subjectAltName.x400Addresses',
      'list',
      'Subject X.400 addresses',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.subjectAltName.directoryNames',
      'list',
      'Subject directory names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.subjectAltName.ediPartyNames',
      'list',
      'Subject EDI party names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.subjectAltName.uniformResourceIdentifiers',
      'list',
      'Subject URI names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.subjectAltName.ipAddresses',
      'list',
      'Subject IP addresses',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.subjectAltName.registeredIds',
      'list',
      'Subject registered IDs',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    ['extensions.issuerAltName', 'object', 'Issuer alternative names', 'Additional names of the certificate issuer.'],
    [
      'extensions.issuerAltName.all',
      'list',
      'Issuer all names',
      'Empty when no names of this kind are present.',
      false,
      'object'
    ],
    [
      'extensions.issuerAltName.otherNames',
      'list',
      'Issuer other names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.issuerAltName.rfc822Names',
      'list',
      'Issuer email names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.issuerAltName.dnsNames',
      'list',
      'Issuer DNS names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.issuerAltName.x400Addresses',
      'list',
      'Issuer X.400 addresses',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.issuerAltName.directoryNames',
      'list',
      'Issuer directory names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.issuerAltName.ediPartyNames',
      'list',
      'Issuer EDI party names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.issuerAltName.uniformResourceIdentifiers',
      'list',
      'Issuer URI names',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.issuerAltName.ipAddresses',
      'list',
      'Issuer IP addresses',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.issuerAltName.registeredIds',
      'list',
      'Issuer registered IDs',
      'Empty when no names of this kind are present.',
      false,
      'string'
    ],
    [
      'extensions.basicConstraints',
      'object',
      'Basic constraints',
      'Whether the certificate may issue other certificates and its CA path limit.'
    ],
    [
      'extensions.basicConstraints.present',
      'bool',
      'Has basic constraints',
      'True when the basic-constraints extension is present.'
    ],
    [
      'extensions.basicConstraints.critical',
      'bool',
      'Basic constraints are critical',
      'True when certificate users must understand the basic constraints.'
    ],
    [
      'extensions.basicConstraints.cA',
      'bool',
      'Can act as certificate authority',
      'True when the certificate permits issuing other certificates.'
    ],
    ['extensions.basicConstraints.pathLenConstraint', 'int', 'Maximum CA path length', 'Null if absent.', true],
    ['extensions.keyUsage', 'object', 'Key usage', 'Operations the certificate permits for its public key.'],
    ['extensions.keyUsage.names', 'list', 'Permitted key usages', 'Names of key usages.', false, 'string'],
    [
      'extensions.extKeyUsage',
      'object',
      'Extended key usage',
      'Applications the certificate permits for its public key.'
    ],
    [
      'extensions.extKeyUsage.names',
      'list',
      'Extended usage names',
      'Known names of extended usages.',
      false,
      'string'
    ],
    [
      'extensions.extKeyUsage.keyPurposeIds',
      'list',
      'Extended usage OIDs',
      'All key purpose identifiers.',
      false,
      'string'
    ],
    [
      'extensions.keyUsage.digitalSignature',
      'bool',
      'Key usage · digital signature',
      'Permits verifying digital signatures.'
    ],
    [
      'extensions.keyUsage.nonRepudiation',
      'bool',
      'Key usage · non repudiation',
      'Permits verifying signatures that commit the signer to content.'
    ],
    [
      'extensions.keyUsage.keyEncipherment',
      'bool',
      'Key usage · key encipherment',
      'Permits encrypting cryptographic keys.'
    ],
    [
      'extensions.keyUsage.dataEncipherment',
      'bool',
      'Key usage · data encipherment',
      'Permits encrypting application data.'
    ],
    [
      'extensions.keyUsage.keyAgreement',
      'bool',
      'Key usage · key agreement',
      'Permits establishing shared cryptographic keys.'
    ],
    ['extensions.keyUsage.keyCertSign', 'bool', 'Certificate signing', 'Permits verifying signatures on certificates.'],
    [
      'extensions.keyUsage.cRLSign',
      'bool',
      'CRL signing',
      'Permits verifying signatures on certificate revocation lists.'
    ],
    ['extensions.keyUsage.encipherOnly', 'bool', 'Key usage · encipher only', 'Restricts key agreement to encryption.'],
    ['extensions.keyUsage.decipherOnly', 'bool', 'Key usage · decipher only', 'Restricts key agreement to decryption.'],
    ['extensions.extKeyUsage.serverAuth', 'bool', 'TLS server authentication', 'Permits TLS server authentication.'],
    ['extensions.extKeyUsage.clientAuth', 'bool', 'TLS client authentication', 'Permits TLS client authentication.'],
    [
      'extensions.extKeyUsage.codeSigning',
      'bool',
      'Extended usage · code signing',
      'Permits verifying software signatures.'
    ],
    [
      'extensions.extKeyUsage.emailProtection',
      'bool',
      'Extended usage · email protection',
      'Permits protecting email with S/MIME.'
    ],
    [
      'extensions.extKeyUsage.timeStamping',
      'bool',
      'Extended usage · time stamping',
      'Permits signing trusted timestamps.'
    ],
    [
      'extensions.extKeyUsage.ocspSigning',
      'bool',
      'OCSP signing',
      'Permits signing OCSP certificate-status responses.'
    ],
    [
      'extensions.extKeyUsage.anyExtendedKeyUsage',
      'bool',
      'Extended usage · any extended key usage',
      'Declares unrestricted extended key usage.'
    ],
    [
      'extensions.authorityKeyIdentifier',
      'object',
      'Extension · authority key identifier',
      'Identifies the issuer’s signing key.'
    ],
    [
      'extensions.subjectKeyIdentifier',
      'object',
      'Extension · subject key identifier',
      'Identifies the public key being certified.'
    ],
    [
      'extensions.certificatePolicies',
      'object',
      'Extension · certificate policies',
      'Policy identifiers and qualifiers declared by the issuer.'
    ],
    [
      'extensions.policyMappings',
      'object',
      'Extension · policy mappings',
      'Mappings between issuer and subject certificate policies.'
    ],
    [
      'extensions.subjectDirectoryAttributes',
      'object',
      'Extension · subject directory attributes',
      'Additional directory attributes of the subject.'
    ],
    [
      'extensions.nameConstraints',
      'object',
      'Extension · name constraints',
      'Permitted and excluded names for certificates issued by this CA.'
    ],
    [
      'extensions.policyConstraints',
      'object',
      'Extension · policy constraints',
      'Limits on certificate-policy processing.'
    ],
    [
      'extensions.cRLDistributionPoints',
      'object',
      'CRL distribution points',
      'Locations for downloading certificate revocation lists.'
    ],
    [
      'extensions.inhibitAnyPolicy',
      'object',
      'Extension · inhibit any policy',
      'Limits on accepting the anyPolicy identifier.'
    ],
    ['extensions.freshestCRL', 'object', 'Delta CRL locations', 'Locations for downloading delta revocation lists.'],
    [
      'extensions.authorityInfoAccess',
      'object',
      'Extension · authority info access',
      'Locations for issuer certificates and OCSP services.'
    ],
    [
      'extensions.subjectInfoAccess',
      'object',
      'Extension · subject info access',
      'Locations for information and services provided by the subject.'
    ]
  ]),
  'ap2.mandate': nativeFields('docs/intents/payments.md', [
    [
      'action',
      'object',
      'Current action',
      'The policy is evaluated for every action; one denied action denies the request.'
    ],
    ['action.kind', 'string', 'Action kind', 'purchase, payment, checkout or delegation.'],
    ['action.index', 'int', 'Action index', 'Position of this action in the request, starting at zero.'],
    [
      'action.mandateIndices',
      'list',
      'Original mandate indices',
      'Original inputs belonging to this action.',
      false,
      'int'
    ],
    ['payment', 'object', 'Current payment', 'Empty for an action without a concrete payment.'],
    ['payment.vct', 'string', 'Payment mandate type', 'mandate.payment.1 for a concrete payment.', true],
    ['payment.payee', 'object', 'Payment recipient', 'Supplied recipient identity.', true],
    ['payment.payment_instrument', 'object', 'Payment instrument', 'Supplied method ID and type.', true],
    [
      'payment.payment_instrument.id',
      'string',
      'Payment method ID',
      'Use methodIs with a configured identity for complete checks.',
      true
    ],
    ['payment.payment_instrument.type', 'string', 'Payment method type', 'Optional in some protocols.', true],
    [
      'payment.payment_amount',
      'object',
      'Payment amount and currency',
      'Protocol amount is in integer ISO-4217 minor units.',
      true
    ],
    [
      'payment.payment_amount.amount',
      'bigint',
      'Payment amount in minor units',
      '7500 USD means 75 dollars. Payment functions take major units instead.',
      true
    ],
    ['payment.payment_amount.currency', 'string', 'Payment currency', 'ISO-4217 currency code.', true],
    ['checkout', 'object', 'Current checkout', 'Empty for an action without a concrete checkout.'],
    ['checkout.vct', 'string', 'Checkout mandate type', 'mandate.checkout.1 for a concrete checkout.', true],
    [
      'checkout.content',
      'object',
      'Decoded checkout content',
      'AP2 uses the UCP checkout shape; Mastercard content is integration-defined.',
      true
    ],
    ['delegation', 'object', 'Future spending permission', 'Populated only for delegation actions.'],
    ['delegation.checkout', 'object', 'Proposed checkout bounds', 'Constraints for future checkout actions.', true],
    ['delegation.payment', 'object', 'Proposed payment bounds', 'Constraints for future payment actions.', true],
    ['request', 'object', 'Complete signing request', 'Totals and actions for the complete request.'],
    ['request.protocol', 'string', 'Payment protocol', 'Protocol used by the payment request.'],
    ['request.mode', 'string', 'Request mode', 'PAIRED, PAYMENTS or CHECKOUTS.'],
    ['request.actionCount', 'int', 'Total actions', 'Number of actions in the complete request.'],
    ['request.mandateCount', 'int', 'Total mandates', 'Number of mandates in the complete request.'],
    [
      'request.allAmountsKnown',
      'bool',
      'Every action has an amount',
      'False for unpriced actions such as delegations.'
    ],
    ['request.totals', 'object', 'Totals by currency', 'Integer minor units keyed by currency.'],
    [
      'mandates',
      'list',
      'Mandates in current action',
      'Every original mandate belonging to this action.',
      false,
      'object'
    ],
    ['context', 'object', 'Trusted application context', 'Additional trusted values supplied by the integration.'],
    ['merchants', 'object', 'Configured merchants', 'Merchant identities available to this policy.'],
    ['methods', 'object', 'Configured methods', 'Payment methods available to this policy.'],
    ['payment.payee.id', 'string', 'Recipient id', 'Use payeeIs to check all configured identity criteria.', true],
    [
      'payment.payee.website',
      'string',
      'Recipient website',
      'Use payeeIs to check all configured identity criteria.',
      true
    ],
    ['payment.payee.name', 'string', 'Recipient name', 'Use payeeIs to check all configured identity criteria.', true],
    ['checkout.content.merchant', 'object', 'Checkout merchant', 'UCP merchant identity.', true],
    [
      'checkout.content.line_items',
      'list',
      'Checkout items',
      'Every cart line; require a nonempty list separately.',
      true,
      'object'
    ],
    ['checkout.content.status', 'string', 'Checkout status', 'UCP checkout status.', true],
    ['checkout.content.currency', 'string', 'Checkout currency', 'ISO-4217 currency code.', true],
    [
      'checkout.content.totals',
      'list',
      'Checkout totals',
      'Exactly one subtotal and one total category.',
      true,
      'object'
    ]
  ]),
  'mcintent.mandate': nativeFields('docs/intents/payments.md', [
    [
      'action',
      'object',
      'Current action',
      'The policy is evaluated for every action; one denied action denies the request.'
    ],
    ['action.kind', 'string', 'Action kind', 'purchase, payment, checkout or delegation.'],
    ['action.index', 'int', 'Action index', 'Position of this action in the request, starting at zero.'],
    [
      'action.mandateIndices',
      'list',
      'Original mandate indices',
      'Original inputs belonging to this action.',
      false,
      'int'
    ],
    ['payment', 'object', 'Current payment', 'Empty for an action without a concrete payment.'],
    ['payment.vct', 'string', 'Payment mandate type', 'mandate.payment.1 for a concrete payment.', true],
    ['payment.payee', 'object', 'Payment recipient', 'Supplied recipient identity.', true],
    ['payment.payment_instrument', 'object', 'Payment instrument', 'Supplied method ID and type.', true],
    [
      'payment.payment_instrument.id',
      'string',
      'Payment method ID',
      'Use methodIs with a configured identity for complete checks.',
      true
    ],
    ['payment.payment_instrument.type', 'string', 'Payment method type', 'Optional in some protocols.', true],
    [
      'payment.payment_amount',
      'object',
      'Payment amount and currency',
      'Protocol amount is in integer ISO-4217 minor units.',
      true
    ],
    [
      'payment.payment_amount.amount',
      'bigint',
      'Payment amount in minor units',
      '7500 USD means 75 dollars. Payment functions take major units instead.',
      true
    ],
    ['payment.payment_amount.currency', 'string', 'Payment currency', 'ISO-4217 currency code.', true],
    ['checkout', 'object', 'Current checkout', 'Empty for an action without a concrete checkout.'],
    ['checkout.vct', 'string', 'Checkout mandate type', 'mandate.checkout.1 for a concrete checkout.', true],
    [
      'checkout.content',
      'object',
      'Decoded checkout content',
      'AP2 uses the UCP checkout shape; Mastercard content is integration-defined.',
      true
    ],
    ['delegation', 'object', 'Future spending permission', 'Populated only for delegation actions.'],
    ['delegation.checkout', 'object', 'Proposed checkout bounds', 'Constraints for future checkout actions.', true],
    ['delegation.payment', 'object', 'Proposed payment bounds', 'Constraints for future payment actions.', true],
    ['request', 'object', 'Complete signing request', 'Totals and actions for the complete request.'],
    ['request.protocol', 'string', 'Payment protocol', 'Protocol used by the payment request.'],
    ['request.mode', 'string', 'Request mode', 'PAIRED, PAYMENTS or CHECKOUTS.'],
    ['request.actionCount', 'int', 'Total actions', 'Number of actions in the complete request.'],
    ['request.mandateCount', 'int', 'Total mandates', 'Number of mandates in the complete request.'],
    [
      'request.allAmountsKnown',
      'bool',
      'Every action has an amount',
      'False for unpriced actions such as delegations.'
    ],
    ['request.totals', 'object', 'Totals by currency', 'Integer minor units keyed by currency.'],
    [
      'mandates',
      'list',
      'Mandates in current action',
      'Every original mandate belonging to this action.',
      false,
      'object'
    ],
    ['context', 'object', 'Trusted application context', 'Additional trusted values supplied by the integration.'],
    ['merchants', 'object', 'Configured merchants', 'Merchant identities available to this policy.'],
    ['methods', 'object', 'Configured methods', 'Payment methods available to this policy.'],
    ['payment.payee.id', 'string', 'Recipient id', 'Use payeeIs to check all configured identity criteria.', true],
    [
      'payment.payee.website',
      'string',
      'Recipient website',
      'Use payeeIs to check all configured identity criteria.',
      true
    ],
    ['payment.payee.name', 'string', 'Recipient name', 'Use payeeIs to check all configured identity criteria.', true]
  ])
};
