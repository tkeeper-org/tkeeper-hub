export const PAYMENT_CALENDAR_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const PAYMENT_FIELD_LABELS = {
  payeeWebsite: 'Payee website',
  checkoutMerchant: 'Checkout merchant',
  merchantWebsite: 'Merchant website',
  checkoutTotal: 'Checkout total',
  paymentMethod: 'Payment method',
  earliestPayment: 'Earliest payment',
  latestPayment: 'Latest payment',
  allowedMerchants: 'Allowed merchants',
  allowedPayees: 'Allowed payees',
  allowedMethods: 'Allowed payment methods',
  allowedProviders: 'Allowed payment providers',
  allowedItems: 'Allowed items',
  minimumAmount: 'Minimum per payment',
  maximumAmount: 'Maximum per payment',
  minimumBudget: 'Minimum budget',
  maximumBudget: 'Maximum budget',
  maximumPayments: 'Maximum payments',
  validFrom: 'Starts',
  validUntil: 'Ends'
};

export const PAYMENT_FREQUENCIES: Record<string, string> = {
  ON_DEMAND: 'On demand',
  DAILY: 'Daily',
  WEEKLY: 'Weekly',
  BIWEEKLY: 'Every two weeks',
  MONTHLY: 'Monthly',
  QUARTERLY: 'Quarterly',
  ANNUALLY: 'Annually',
  INDA: 'Within a day',
  DAIL: 'Daily',
  WEEK: 'Weekly',
  TOWK: 'Every two weeks',
  TWMN: 'Twice a month',
  MNTH: 'Monthly',
  TOMN: 'Every two months',
  QUTR: 'Quarterly',
  FOMN: 'Every four months',
  SEMI: 'Twice a year',
  YEAR: 'Annually',
  TYEA: 'Every two years'
};
