export const EDICT_FUNCTION_MODULES = {
  core: { label: 'Built-in', feature: '', intents: [] as string[] },
  commons: { label: 'Common', feature: '', intents: [] as string[] },
  evm: {
    label: 'EVM',
    feature: 'digital-assets:evm',
    intents: ['evm.transaction', 'evm.7702', 'evm.2612', 'evm.3009']
  },
  bitcoin: { label: 'Bitcoin', feature: 'digital-assets:bitcoin', intents: ['bitcoin.transaction'] },
  tron: { label: 'TRON', feature: 'digital-assets:tron', intents: ['tron.transaction'] },
  payment: { label: 'Payments', feature: 'agentic-payments', intents: ['ap2.mandate', 'mcintent.mandate'] }
};

export const EDICT_FUNCTION_HELP: Record<string, [string, string]> = {
  'Bytes.fromHex': ['Bytes.fromHex("deadbeef")', 'Decode hexadecimal pairs without a 0x prefix.'],
  'Bytes.fromBase64': ['Bytes.fromBase64("3q2+7w==")', 'Decode standard Base64 with canonical padding.'],
  'Bytes.fromUtf8': ['Bytes.fromUtf8("hello")', 'Encode text as UTF-8 bytes.'],
  'crypto.sha256': ['crypto.sha256(payload)', 'Hash bytes with SHA-256; returns Bytes.'],
  'Time.parse': ['Time.parse("2026-11-01T10:00:00Z")', 'Read an ISO timestamp with an explicit UTC offset.'],
  'Time.seconds': ['Time.seconds(0)', 'Create a time from Unix seconds. Exact fractions are accepted.'],
  'Time.millis': ['Time.millis(1500)', 'Create a time from Unix milliseconds. Exact fractions are accepted.'],
  'Time.now': ['Time.now()', 'Evaluation time, fixed for the entire request. Unavailable in constants and defaults.'],
  'Duration.seconds': ['Duration.seconds(30)', 'Create an elapsed duration in seconds.'],
  'Duration.millis': ['Duration.millis(500)', 'Create an elapsed duration in milliseconds.'],
  'Duration.minutes': ['Duration.minutes(5)', 'Create an elapsed duration in minutes.'],
  'Duration.hours': ['Duration.hours(1)', 'Create an elapsed duration in hours.'],
  'Duration.days': ['Duration.days(1)', 'Create an elapsed duration; one day is exactly 86,400 seconds.'],
  'Bytes.count': ['payload.count()', 'Count bytes.'],
  'Bytes.slice': [
    'payload.slice(0, 4)',
    'Take bytes from the start index, inclusive, to the end index, exclusive. Invalid bounds fail.'
  ],
  'Bytes.contains': ['payload.contains(b"deadbeef")', 'Find a contiguous byte sequence. An empty sequence matches.'],
  'Bytes.startsWith': ['payload.startsWith(b"deadbeef")', 'Check a byte prefix.'],
  'Bytes.endsWith': ['payload.endsWith(b"deadbeef")', 'Check a byte suffix.'],
  'Bytes.toHex': ['payload.toHex()', 'Encode as lowercase hexadecimal without a prefix.'],
  'Bytes.toBase64': ['payload.toBase64()', 'Encode as standard Base64 with padding.'],
  'Bytes.toUtf8': ['payload.toUtf8()', 'Decode UTF-8. Malformed UTF-8 fails.'],
  'Text.count': ['text.count()', 'Count Unicode code points. Combining marks count separately.'],
  'Text.slice': ['text.slice(0, 4)', 'Take Unicode code points between the given bounds. Invalid bounds fail.'],
  'Text.contains': ['text.contains("invoice")', 'Find literal text, preserving case and Unicode spelling.'],
  'Text.startsWith': ['text.startsWith("invoice-")', 'Check a literal text prefix.'],
  'Text.endsWith': ['text.endsWith(".pdf")', 'Check a literal text suffix.'],
  'Time.toSeconds': ['time.toSeconds()', 'Unix seconds as an exact Number.'],
  'Time.toMillis': ['time.toMillis()', 'Unix milliseconds as an exact Number.'],
  'Time.toText': ['time.toText()', 'Format as a UTC ISO timestamp.'],
  'Time.hour': ['time.hour("Asia/Dubai")', 'Local hour, from 0 through 23, in the given time zone.'],
  'Time.dayOfWeek': ['time.dayOfWeek("UTC")', 'Local weekday as uppercase text, such as MONDAY.'],
  'Time.startOfDay': [
    'time.startOfDay("America/New_York")',
    'First valid time of the local date, following daylight saving rules.'
  ],
  'Duration.toSeconds': ['duration.toSeconds()', 'Elapsed seconds as an exact Number.'],
  'Duration.toMillis': ['duration.toMillis()', 'Elapsed milliseconds as an exact Number.'],
  'evm.validAddress': ['evm.validAddress(address)', 'Check EVM address syntax and mixed-case checksum.'],
  'evm.addressEquals': [
    'evm.addressEquals(left, right)',
    'Validate both EVM addresses, then compare them without letter case. Invalid addresses fail.'
  ],
  'crypto.keccak256': ['crypto.keccak256(payload)', 'Hash bytes with Keccak-256; returns Bytes.'],
  'bitcoin.validAddress': [
    'bitcoin.validAddress(address, "mainnet")',
    'Check the Bitcoin address checksum and network: mainnet, testnet or regtest.'
  ],
  'tron.validAddress': [
    'tron.validAddress(address)',
    'Check a TRON Base58Check or 21-byte hex address with prefix 41. A 20-byte EVM address is invalid.'
  ],
  'tron.addressEquals': [
    'tron.addressEquals(left, right)',
    'Validate both TRON addresses, then compare their bytes across Base58Check and hex representations. Invalid addresses fail.'
  ],
  'payment.minorUnits': [
    'payment.minorUnits("50.00", "USD")',
    'Convert quoted decimal text to integer minor units. Excess fractional digits and unknown currencies fail.'
  ],
  'payment.currencyScale': [
    'payment.currencyScale("USD")',
    'Get the currency’s decimal scale. Unknown currencies fail.'
  ],
  'payment.matchesIdentity': [
    'payment.matchesIdentity(actual, expected)',
    'Compare every configured identity field: id and website, or instrument id and type.'
  ]
};
