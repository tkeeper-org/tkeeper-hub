import type { Json, JsonObject } from '../../model/hub.ts';
import type { TransactionPreview } from '../../model/transaction-preview.ts';
import {
  EVM_ARGUMENT_LABELS,
  PREVIEW_ACTIONS,
  PREVIEW_FORMATS,
  INTENT_LIST_THRESHOLD,
  UNSIGNED_QUANTITY,
  XRP_BATCH_ALL_OR_NOTHING
} from '../../constant/transaction-preview.ts';
import { previewAmount } from '../../util/transaction-review.ts';
import { isRecipientTransfer } from '../../util/transaction-recipients.ts';
import { dateTime } from '../../util/operation.ts';
import { Notice } from '../common/Feedback.tsx';
import { IntentFields } from './IntentFields.tsx';
import { CallHeading } from './CallHeading.tsx';
import { IntentListReview } from './IntentListReview.tsx';
import { RecipientReview } from './RecipientReview.tsx';

interface IndexedEffect {
  value: JsonObject;
  position: number;
}

export function DecodedTransactionDetails({ value, showFormatHeading = true, showCallHeading = true }: {
  value: TransactionPreview;
  showFormatHeading?: boolean;
  showCallHeading?: boolean;
}) {
  const { format, details, explorer, network } = value;
  const facts = { format, explorer };

  const bitcoin = format === 'bitcoin.transaction';
  const certificate = format === 'x509.tbs-certificate';
  const batch = format === 'xrp.transaction' && details.type === 'batch';

  const effects = records(details.effects).filter((effect) => effect.type !== 'xlm.fee_bump')
    .map((value, index) => ({ value, position: index + 1 }));
  const recipients = effects.filter(({ value }) => isRecipientTransfer(value));
  const compact = recipients.length >= INTENT_LIST_THRESHOLD;
  const single = effects.length === 1 ? effects[0].value : null;
  const outputs = bitcoin ? records(details.outputs) : [];

  const source = details.source ?? (format === 'xrp.transaction' ? details.account : null);
  const sender = source ?? details.owner ?? details.feePayer;

  const singleLabel = !bitcoin && !certificate && single ? actionLabel(single, format) : '';
  const title = batch ? 'Batch payment' : showFormatHeading && PREVIEW_FORMATS[format];

  const showCount = !bitcoin && !certificate && effects.length > 1 && effects.length < INTENT_LIST_THRESHOLD;
  const entryLabel = batch ? 'payments' : format === 'xlm.transaction' ? 'operations' : 'actions';
  const listTitle = batch ? 'Payments' : format === 'xlm.transaction' ? 'Operations' : 'Actions';
  const subtitle = showCount ? `${effects.length} ${entryLabel}` : null;

  const signing = fields(details.signing).inputIndex;
  const selected = bitcoin ? records(details.inputs).find((input) => input.willSign === true) : undefined;

  const memo = fields(details.body).memo;
  const signingInput = typeof signing === 'string' && UNSIGNED_QUANTITY.test(signing) ? (BigInt(signing) + 1n).toString() : null;

  const summary = {
    network,
    source,
    execution: batch && details.flags === XRP_BATCH_ALL_OR_NOTHING ? 'All or nothing' : null,
    feePayer: details.feePayer,
    feeSource: details.feeSource === source && details.type !== 'fee_bump' ? null : details.feeSource,
    [details.type === 'fee_bump' ? 'feeBump' : 'fee']: details.fee,
    feeLimit: details.feeLimit,
    owner: details.owner,
    attachedTrx: details.callValue === '0' ? null : details.callValue,
    attachedTokenAmount: details.callTokenValue === '0' ? null : details.callTokenValue,
    tokenId: details.tokenId === '0' ? null : details.tokenId,
    sourceTag: details.sourceTag,
    priorityFeeRate: details.computeUnitPrice === '0' ? null : details.computeUnitPrice,
    computeUnitLimit: details.computeUnitLimit,
    ...(format === 'xlm.transaction' ? stellarMemo(memo) : { memo }),
    expires: format === 'tron.transaction' ? milliseconds(details.expiration) : null,
    signingInput
  };

  return (
    <>
      {!singleLabel && (title || subtitle) && (
        <header class="intent-heading">
          {title && <h3>{title}</h3>}
          {subtitle && <p class="intent-caption">{subtitle}</p>}
        </header>
      )}
      {certificate && <CertificateDetails value={value} />}
      {!certificate && (
        <div class="intent-section">
          {bitcoin ? (
            <BitcoinOutputs outputs={outputs} {...facts} nested={Boolean(title)} />
          ) : compact ? (
            <RecipientEffects recipients={recipients} effects={effects} {...facts} sender={sender} />
          ) : single ? (
            <Effect value={single} {...facts} sender={sender} single showCallHeading={showCallHeading} />
          ) : effects.length ? (
            <IntentListReview title={listTitle} count={effects.length}>
              {() => <EffectList rows={effects} {...facts} sender={sender} />}
            </IntentListReview>
          ) : (
            <Notice tone="warning">Review the transaction’s instructions in Data.</Notice>
          )}
        </div>
      )}
      <IntentFields {...facts} fields={summary} />
      {selected && (
        <IntentFields {...facts} fields={{ spendingFrom: fields(selected.prevout).address, prevTxId: selected.prevTxId }} />
      )}
    </>
  );
}

function BitcoinOutputs({ outputs, format, explorer, nested }: {
  outputs: JsonObject[];
  format: string;
  explorer?: Json;
  nested: boolean;
}) {
  const renderOutputs = () => (
    <ol class="intent-actions" role="list">
      {outputs.map((row, index) => (
        <li key={index}>
          <IntentFields format={format} explorer={explorer} fields={{
            recipient: row.address ?? (row.spendable === false ? 'Unspendable output' : 'Custom output script'),
            amount: row.amount,
            note: row.dataUtf8
          }} />
        </li>
      ))}
    </ol>
  );

  if (outputs.length >= INTENT_LIST_THRESHOLD) {
    return <RecipientReview format={format} explorer={explorer} rows={outputs}>{renderOutputs}</RecipientReview>;
  }

  const Heading = nested ? 'h4' : 'h3';

  return (
    <>
      <Heading>Outputs</Heading>
      {renderOutputs()}
    </>
  );
}

function RecipientEffects({
  recipients,
  effects,
  format,
  explorer,
  sender
}: {
  recipients: IndexedEffect[];
  effects: IndexedEffect[];
  format: string;
  explorer?: Json;
  sender?: Json;
}) {
  const other = effects.filter(({ value }) => !isRecipientTransfer(value));

  return (
    <>
      <RecipientReview format={format} explorer={explorer} rows={recipients.map(({ value }) => value)}>
        {() => <EffectList rows={recipients} format={format} explorer={explorer} sender={sender} />}
      </RecipientReview>
      {other.length > 0 && (
        <div class="intent-section">
          <h4>Other actions</h4>
          <IntentListReview title="Other actions" count={other.length}>
            {() => <EffectList rows={other} format={format} explorer={explorer} sender={sender} />}
          </IntentListReview>
        </div>
      )}
    </>
  );
}

function EffectList({
  rows,
  format,
  explorer,
  sender
}: {
  rows: IndexedEffect[];
  format: string;
  explorer?: Json;
  sender?: Json;
}) {
  return (
    <ol class="intent-actions intent-actions-ordered">
      {rows.map(({ value, position }) => (
        <li key={position} value={position}>
          <Effect value={value} format={format} explorer={explorer} sender={sender} />
        </li>
      ))}
    </ol>
  );
}

function actionLabel(value: JsonObject, format: string): string {
  const kind = typeof value.type === 'string' ? value.type : '';

  if (format === 'xlm.transaction' && kind === 'contract.call') return 'Soroban contract call';

  return Object.hasOwn(PREVIEW_ACTIONS, kind) ? PREVIEW_ACTIONS[kind] : '';
}

function Effect({
  value,
  format,
  explorer,
  sender,
  single = false,
  showCallHeading = true
}: {
  value: JsonObject;
  format: string;
  explorer?: Json;
  sender?: Json;
  single?: boolean;
  showCallHeading?: boolean;
}) {
  const kind = value.type;
  const label = actionLabel(value, format);
  const facts = { format, explorer };
  const { asset, decimals } = value;

  const approval = kind === 'trc20.approval';
  const createsTokenAccount = kind === 'spl.ata.create';
  const rawAmount = approval || typeof value.token === 'string';
  const program = kind === 'program.call';
  const call = kind === 'contract.call' || program;

  const from = value.from ?? value.sourceAccount ?? (createsTokenAccount ? null : value.owner);
  const amountField = rawAmount ? 'amountInBaseUnits' : 'amount';
  const amount = typeof value.amount === 'string' && UNSIGNED_QUANTITY.test(value.amount)
    ? previewAmount(format, amountField, value.amount, asset, decimals)
    : '';

  const method = program ? value.name ?? value.method : value.method;
  const highlightedAmount = label && amount && amount !== value.amount ? amount : '';
  const methodLabel = call && typeof method === 'string' ? method : '';
  const showHeading = showCallHeading || !call;

  const callArguments = fields(value.arguments);
  const tokenTransfer = format === 'tron.transaction' && method === 'transfer';
  const argumentNames = Object.keys(callArguments);
  const ArgumentsHeading = single ? 'h4' : 'h5';

  return (
    <div class="intent-action">
      {methodLabel ? (
        <CallHeading method={methodLabel} label={showHeading ? label : undefined} nested={!single} />
      ) : (showHeading || highlightedAmount) && (
        <header class="intent-heading">
          {showHeading && (single && label ? <h3>{label}</h3> : <h4>{label || 'Additional action'}</h4>)}
          {highlightedAmount && (
            <p class={single ? 'intent-total' : 'intent-action-value'}>
              <bdi>{highlightedAmount}</bdi>
            </p>
          )}
        </header>
      )}
      {call && (argumentNames.length > 0 || Array.isArray(value.arguments)) && (
        <div class="intent-section intent-call-arguments">
          {argumentNames.length ? (
            <>
              <ArgumentsHeading>Arguments</ArgumentsHeading>
              <IntentFields
                format=""
                explorer={explorer}
                fields={callArguments}
                names={tokenTransfer ? argumentNames.sort((a, b) => Number(b === 'to') - Number(a === 'to')) : argumentNames}
                labels={tokenTransfer ? EVM_ARGUMENT_LABELS : undefined}
              />
            </>
          ) : (
            <IntentFields {...facts} fields={value} names={['arguments']} />
          )}
        </div>
      )}
      <IntentFields {...facts} fields={{
        from: from === sender ? null : from,
        to: value.to ?? value.destinationAccount,
        [amountField]: highlightedAmount && !methodLabel ? null : value.amount,
        destinationTag: value.destinationTag,
        token: value.token,
        mint: value.mint,
        spender: value.spender,
        caller: value.caller,
        account: value.account,
        owner: createsTokenAccount ? value.owner : null,
        payer: value.payer,
        authority: value.authority,
        asset,
        decimals
      }} names={[
        'to', 'destinationTag', 'spender', amountField, 'from', 'token', 'mint',
        'caller', 'account', 'owner', 'payer', 'authority', ...(typeof asset === 'object' && asset !== null ? ['asset'] : [])
      ]} />
      {call && (
        <>
          <IntentFields {...facts} fields={value} names={['contract']} labels={program ? { contract: 'Program' } : undefined} />
          {value.accounts != null && (
            <IntentFields {...facts} fields={value} names={['accounts']} />
          )}
        </>
      )}
      {!label && (
        <>
          <IntentFields {...facts} fields={value} names={['type']} />
          <Notice tone="warning">Review this action in Data.</Notice>
        </>
      )}
    </div>
  );
}

function CertificateDetails({ value }: { value: TransactionPreview }) {
  const { details, format } = value;
  const validity = fields(details.validity);
  const extensions = fields(details.extensions);
  const subject = fields(details.subject);
  const issuer = fields(details.issuer);

  return (
    <IntentFields format={format} fields={{
      subject: subject.rfc2253 ?? subject.commonName ?? details.subject,
      issuer: issuer.rfc2253 ?? issuer.commonName ?? details.issuer,
      validFrom: validity.notBefore,
      validUntil: validity.notAfter,
      subjectAltName: extensions.subjectAltName,
      certificateAuthority: fields(extensions.basicConstraints).cA,
      keyUsage: enabled(extensions.keyUsage),
      extKeyUsage: enabled(extensions.extKeyUsage)
    }} />
  );
}

function fields(value: Json | undefined): JsonObject {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function records(value: Json): JsonObject[] {
  return Array.isArray(value) ? value.map(fields) : [];
}

function enabled(value: Json): string[] | null {
  const names = Object.entries(fields(value)).filter(([name, flag]) => name !== 'present' && flag === true);

  return names.length ? names.map(([name]) => name) : null;
}

function stellarMemo(value: Json): JsonObject {
  const memo = fields(value);

  switch (memo.discriminant) {
    case 'MEMO_NONE':
      return {};
    case 'MEMO_TEXT':
      return { memo: memo.text };
    case 'MEMO_ID':
      return { memoId: memo.id };
    case 'MEMO_HASH':
      return { memoHash: memo.hash };
    case 'MEMO_RETURN':
      return { memoReturnHash: memo.ret_hash };
    default:
      return { memo: value };
  }
}

function milliseconds(value: Json): string | null {
  if (typeof value !== 'string') return null;

  const date = new Date(Number(value));

  return Number.isFinite(date.getTime()) ? dateTime(date.toISOString()) : null;
}
