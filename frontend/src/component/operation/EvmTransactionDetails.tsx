import { Notice } from '../common/Feedback.tsx';
import type { TransactionPreview, EvmDetails } from '../../model/transaction-preview.ts';
import { evmNetworkName, evmUnits } from '../../util/evm-review.ts';
import { EVM_ARGUMENT_LABELS } from '../../constant/transaction-preview.ts';
import { IntentFields } from './IntentFields.tsx';
import { CallHeading } from './CallHeading.tsx';

export function EvmTransactionDetails({ value: preview, showCallHeading = true }: {
  value: TransactionPreview;
  showCallHeading?: boolean;
}) {
  const value = preview.details as EvmDetails;
  const call = value.contractCall;

  const network = evmNetworkName(value.chainId);
  const amount = (wei: string) => (network ? evmUnits(wei, 18) + ' ETH' : wei + ' wei');

  const deployment = value.to === null;
  const interaction = value.data !== '0x';
  const transfer = !deployment && !interaction;
  const title = deployment ? 'Deploy contract' : interaction ? 'Contract call' : 'Send funds';
  const method = call?.method.split('(')[0];
  const showTitle = showCallHeading || deployment || transfer;

  return (
    <>
      {method ? <CallHeading method={method} label={showTitle ? title : undefined} /> : showTitle && (
        <header class="intent-heading">
          <h3>{title}</h3>
          {transfer && <p class="intent-total">{amount(value.valueWei)}</p>}
        </header>
      )}
      {call && (
        <IntentFields
          fields={call.arguments}
          format={preview.format}
          explorer={preview.explorer}
          labels={EVM_ARGUMENT_LABELS}
          names={Object.keys(call.arguments).sort((a, b) => Number(b === 'to') - Number(a === 'to'))}
        />
      )}
      <IntentFields
        format={preview.format}
        explorer={preview.explorer}
        fields={{
          [interaction ? 'contract' : 'recipient']: value.to,
          network: network ?? (value.chainId ? `Chain ${value.chainId}` : null),
          nativeValue: !transfer && !/^0+$/.test(value.valueWei) ? amount(value.valueWei) : null,
          maximumFee: amount(value.maximumFeeWei)
        }}
      />
      {interaction && !call && !deployment && <Notice tone="danger">The contract call could not be decoded.</Notice>}
      {value.chainId === null && <Notice tone="danger">This transaction can be replayed on another chain.</Notice>}
    </>
  );
}
