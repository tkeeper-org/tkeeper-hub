export const POLICY_PARAMETER_LABELS: Record<string, { label: string; help: string }> = {
  officeRecipient: { label: 'Allowed recipient', help: 'The recipient identifier a request must use.' },
  recipientAddress: {
    label: 'Recipient address',
    help: 'The exact destination checked by the rules. Check the network before entering an address.'
  },
  changeAddress: { label: 'Change address', help: 'Bitcoin change outputs may return to this address.' },
  tokenAddress: {
    label: 'Allowed token address',
    help: 'The token contract checked by the transfer rule. The decoded contract setting is separate below.'
  },
  maxAmount: {
    label: 'Maximum amount',
    help: 'An exact decimal amount. The currency is selected by the existing rules.'
  },
  maxBaseUnits: {
    label: 'Maximum token amount',
    help: 'Use whole token base units. Token decimals are not inferred or converted.'
  },
  recipientSatoshis: { label: 'Amount to the recipient', help: 'Use satoshis. 1 BTC is 100,000,000 satoshis.' },
  maxFeeSatoshis: { label: 'Maximum Bitcoin fee', help: 'Use satoshis. This is the transaction fee limit.' },
  allowedDnsNames: {
    label: 'Allowed server names',
    help: 'One DNS name per line. The certificate rules decide how these names are checked.'
  },
  maxPerPurchase: {
    label: 'Maximum payment amount',
    help: 'An exact amount per payment, in the currency named by the existing rules.'
  },
  maxPerRequest: {
    label: 'Maximum request total',
    help: 'An exact combined amount across the request, in the currency named by the existing rules.'
  },
  maximumValiditySeconds: { label: 'Maximum certificate lifetime', help: 'Use seconds. One day is 86,400 seconds.' }
};
export const POLICY_NETWORK_OPTIONS = [
  { value: 'MAINNET', label: 'Mainnet' },
  { value: 'TESTNET', label: 'Testnet' },
  { value: 'REGTEST', label: 'Regtest' }
];
