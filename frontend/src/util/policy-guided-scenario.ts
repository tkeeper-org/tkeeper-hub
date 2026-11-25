import { MAX_JSON_NUMBER_LENGTH } from '../constant/json.ts';
import type { EdictType } from '../model/edict.ts';
import type { GuidedScenario, ScenarioFieldType, ScenarioRecord, ScenarioValue, SimulationFields, SimulationSchema } from '../model/policy-simulation.ts';
import { decimalIdentity } from './json-number.ts';
import { edictLabel } from './edict-explain.ts';
import { policyScenarioDefaults } from './policy-scenario-defaults.ts';
import { initialValue, scenarioRecord } from './policy-simulation.ts';

const text = (label: string): ScenarioFieldType => ({ kind: 'Text', label });
const amount = (label: string, minimum = '0'): ScenarioFieldType => ({ kind: 'Integer', label, minimum });
const flag = (label: string): ScenarioFieldType => ({ kind: 'Boolean', label });
const optional = (type: ScenarioFieldType): ScenarioFieldType => ({ kind: 'Optional', element: type, label: type.label, inlineOptional: true });
const select = (label: string, options: Record<string, string>): ScenarioFieldType => ({
  ...text(label),
  choices: Object.entries(options).map(([value, label]) => ({ value, label }))
});
const ZERO_HASH = '0'.repeat(64);
const SOLANA_SYSTEM_PROGRAM = '11111111111111111111111111111111';
const DEFAULT_PAYMENT_MODE = 'PAIRED';
type Defaults = ReturnType<typeof policyScenarioDefaults>;

export function guidedScenario(schema: SimulationSchema, source: string): GuidedScenario | undefined {
  if (schema.methods.length) return undefined;

  switch (schema.intent) {
    case 'bitcoin.transaction': return bitcoin(policyScenarioDefaults(source));
    case 'solana.transaction': return transfer('solana', policyScenarioDefaults(source));
    case 'xlm.transaction': return transfer('stellar', policyScenarioDefaults(source));
    case 'xrp.transaction': return transfer('xrp', policyScenarioDefaults(source));
    case 'x509.tbs-certificate': return certificate(policyScenarioDefaults(source));
    case 'ap2.mandate':
    case 'mcintent.mandate': return purchase(schema.intent, policyScenarioDefaults(source));
  }
}

export function guidedInputs(preset: GuidedScenario, fields: SimulationFields, values: ScenarioRecord): ScenarioRecord {
  for (const section of preset.sections) scenarioRecord(section.fields, values);

  return completeRecord(fields, preset.context(values));
}

function completeRecord(fields: SimulationFields, provided: ScenarioRecord): ScenarioRecord {
  return Object.fromEntries(Object.entries(fields).map(([name, type]) => [name, completeValue(type, provided[name], name)]));
}

function completeValue(type: EdictType, supplied: ScenarioValue, name: string): ScenarioValue {
  if (supplied === undefined) return initialValue(type, true, name);
  if (supplied === null) return null;
  if (type.kind === 'Optional') return completeValue(type.element!, supplied, name);
  if (type.kind === 'Record') return completeRecord(type.fields ?? {}, supplied as ScenarioRecord);
  if (type.kind === 'List') return (supplied as ScenarioValue[]).map((entry) => completeValue(type.element!, entry, name));

  return supplied;
}

function bitcoin(defaults: Defaults): GuidedScenario {
  const address = defaults.suggest('address', 'recipient', 'to') ?? '';
  const recipients = {
    kind: 'List', label: 'Recipients', itemLabel: 'recipient', minimum: '1',
    element: { kind: 'Record', fields: { address: text('Bitcoin address (optional)'), amount: amount('Amount (sats)', '1') } }
  } satisfies ScenarioFieldType;
  const funding = {
    fee: amount('Fee (sats)'),
    signatureScope: select('Sign outputs', { all: 'All outputs', none: 'No outputs', single: 'Matching output' }),
    anyoneCanPay: flag('Allow other inputs')
  };

  return {
    sections: [{ fields: { recipients } }, { title: 'Fee and signing', fields: funding }],
    initial: { recipients: [{ address, amount: '1000' }], fee: '100', signatureScope: 'all', anyoneCanPay: false },
    context: bitcoinFacts
  };
}

function bitcoinFacts(values: ScenarioRecord): ScenarioRecord {
  const outputs = (values.recipients as ScenarioRecord[]).map((recipient, index) => {
    const address = recipient.address || null;
    const script = { address, spendable: true };

    return { index: String(index), address, amount: recipient.amount, spendable: true, script };
  });
  const totalOutput = outputs.reduce((sum, entry) => sum + satoshis(entry.amount), 0n);
  const totalInput = totalOutput + satoshis(values.fee);
  const base = String(values.signatureScope);
  const scope = base === 'single' ? 3 : base === 'none' ? 2 : 1;
  const sighash = {
    base: base.toUpperCase(), all: base === 'all', none: base === 'none', single: base === 'single',
    anyoneCanPay: values.anyoneCanPay, value: String(scope + (values.anyoneCanPay ? 128 : 0))
  };
  const input = {
    index: '0', prevTxId: ZERO_HASH, vout: '0', sequence: '4294967295', finalSequence: true, willSign: true,
    prevout: { txId: ZERO_HASH, vout: '0', amount: String(totalInput), script: { spendable: true } }
  };
  const effects = [
    { type: 'utxo.spend', asset: 'BTC', amount: String(totalInput) },
    ...outputs.map((output) => ({ type: 'utxo.output', asset: 'BTC', amount: output.amount })),
    { type: 'utxo.fee', asset: 'BTC', amount: values.fee }
  ];

  return {
    protocol: 'BTC', asset: 'BTC', assetDecimals: '8', version: '2', lockTimeType: 'none',
    totalInput: String(totalInput), totalOutput: String(totalOutput), fee: values.fee,
    inputCount: '1', outputCount: String(outputs.length), inputs: [input], outputs, effects, sighash,
    signing: { single: true, inputIndex: '0', inputIndexes: ['0'], allInputs: true }
  };
}

function satoshis(value: ScenarioValue): bigint {
  const identity = decimalIdentity(String(value).trim());
  const [digits, exponent] = identity?.split('e') ?? [];
  const places = Number(exponent);

  if (!Number.isSafeInteger(places) || places < 0 || places > MAX_JSON_NUMBER_LENGTH - digits.length)
    throw new Error('Enter a whole amount in sats.');

  return BigInt(digits) * 10n ** BigInt(places);
}

function transfer(chain: 'solana' | 'stellar' | 'xrp', defaults: Defaults): GuidedScenario {
  const unit = { solana: 'lamports', stellar: 'stroops', xrp: 'drops' }[chain];
  const recipient = defaults.suggest('destination', 'transfer.to', 'arguments.to', 'recipient', 'effects.to') ?? '';
  const fields: Record<string, ScenarioFieldType> = { recipient: text('Recipient'), amount: amount(`Amount (${unit})`, '1') };
  const details: Record<string, ScenarioFieldType> = { sender: text('Sender') };

  if (chain !== 'solana') {
    details.fee = amount(`Fee (${unit})`);
    details.sequence = amount('Sequence number', '1');
  }
  if (chain === 'xrp') {
    fields.tag = optional(amount('Destination tag'));
    details.lastLedger = optional(amount('Last valid ledger'));
  }

  return {
    sections: [{ fields }, { title: 'Payment details', fields: details }],
    initial: { recipient, amount: '100', sender: '', fee: chain === 'xrp' ? '12' : '100', sequence: '1', tag: '0', lastLedger: '1' },
    context: chain === 'solana' ? solanaFacts : chain === 'stellar' ? stellarFacts : xrpFacts
  };
}

function solanaFacts(values: ScenarioRecord): ScenarioRecord {
  const arguments_ = { from: values.sender, to: values.recipient, amount: values.amount };
  const method = {
    kind: 'contract.method', protocol: 'solana', address: SOLANA_SYSTEM_PROGRAM, name: 'transfer',
    signature: 'transfer', argumentNames: ['from', 'to', 'amount'], argumentTypes: ['address', 'address', 'u64']
  };
  const instruction = {
    type: 'system.transfer', programId: SOLANA_SYSTEM_PROGRAM,
    accounts: [
      { address: values.sender, signer: true, writable: true },
      { address: values.recipient, signer: false, writable: true }
    ],
    call: { kind: 'contract.call', method, arguments: arguments_ }
  };

  return {
    version: 'legacy', feePayer: values.sender, requiredSignatures: '1', instructions: [instruction],
    effects: [{ type: 'native.transfer', asset: 'sol', ...arguments_ }]
  };
}

function stellarFacts(values: ScenarioRecord): ScenarioRecord {
  const transfer = {
    type: 'native.transfer', operationIndex: '0', amount: values.amount,
    from: values.sender || null, to: values.recipient || null,
    fromAccount: values.sender || null, toAccount: values.recipient || null
  };
  const operation = {
    index: '0', type: 'payment', source: values.sender, sourceAccount: values.sender, explicitSource: false, transfer
  };

  return {
    type: 'v1', source: values.sender, sourceAccount: values.sender, feeSource: values.sender,
    feeSourceAccount: values.sender, fee: values.fee, sequence: values.sequence,
    operations: [operation], effects: [transfer]
  };
}

function xrpFacts(values: ScenarioRecord): ScenarioRecord {
  return {
    type: 'payment', account: values.sender, destination: values.recipient, amount: values.amount,
    fee: values.fee, sequence: values.sequence, destinationTag: values.tag, lastLedgerSequence: values.lastLedger,
    effects: [{ type: 'native.transfer', asset: 'xrp', from: values.sender, to: values.recipient, amount: values.amount, destinationTag: values.tag }]
  };
}

function certificate(defaults: Defaults): GuidedScenario {
  return {
    sections: [
      { fields: { subject: text('Common name'), issuer: text('Issuer'), organization: text('Organization') } },
      { title: 'Validity', fields: { validFrom: optional({ kind: 'Time', label: 'Valid from' }), validUntil: optional({ kind: 'Time', label: 'Valid until' }) } },
      { title: 'Usage', fields: { tls: flag('TLS server'), digitalSignature: flag('Digital signatures'), ca: flag('Certificate authority') } }
    ],
    initial: {
      subject: defaults.suggest('subject.commonName') ?? '', issuer: defaults.suggest('issuer.commonName') ?? '',
      organization: defaults.suggest('subject.organization') ?? '', tls: true, digitalSignature: true, ca: false
    },
    context: (values) => ({
      version: '3', subject: { commonName: values.subject, organization: values.organization }, issuer: { commonName: values.issuer },
      validity: { notBefore: values.validFrom, notAfter: values.validUntil },
      extensions: { basicConstraints: { present: true, cA: values.ca }, keyUsage: { digitalSignature: values.digitalSignature }, extKeyUsage: { serverAuth: values.tls } }
    })
  };
}

function purchase(intent: string, defaults: Defaults): GuidedScenario {
  const merchants = defaults.catalog('merchants');
  const methods = defaults.catalog('methods');
  const merchant = identityInput('Merchant', merchants);
  const method = identityInput('Payment method', methods);
  const mode = defaults.config('mode') ?? DEFAULT_PAYMENT_MODE;
  const selling = mode !== 'CHECKOUTS';

  return {
    sections: [{ fields: { merchant: merchant.field, ...(selling ? { method: method.field, amount: amount('Amount (minor units)') } : {}), currency: text('Currency') } }],
    initial: { merchant: merchant.initial, method: method.initial, amount: '100', currency: defaults.suggest('payment.currency', 'checkout.content.currency') ?? 'USD' },
    context: (values) => {
      const seller = merchant.identity(values.merchant);
      const payment = selling ? { payee: seller, instrument: method.identity(values.method), amount: values.amount, currency: values.currency } : {};
      const checkout = mode === 'PAYMENTS' ? {} : { content: { merchant: seller, currency: values.currency } };
      const kind = mode === 'PAIRED' ? 'purchase' : selling ? 'payment' : 'checkout';

      return {
        action: { kind, index: '0' }, checkout, payment,
        purchases: kind === 'purchase' ? [{ kind, checkout, payment }] : [],
        request: { mode, protocol: intent.split('.')[0], actionCount: '1', allAmountsKnown: selling }
      };
    }
  };
}

function identityInput(label: string, identities: Record<string, Record<string, string>>) {
  const options = Object.fromEntries(Object.entries(identities).map(([key, identity]) => [key, identity.name || edictLabel(key)]));
  const initial = Object.keys(options)[0] ?? '';

  if (!initial) {
    return {
      field: text(label), initial,
      identity: (value: ScenarioValue) => label === 'Merchant' ? { website: value } : { id: value }
    };
  }

  return {
    field: select(label, options), initial,
    identity: (value: ScenarioValue) => identities[String(value)] ?? {}
  };
}
