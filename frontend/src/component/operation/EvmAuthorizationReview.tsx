import type { EvmAuthorizationDetails } from '../../model/review.ts';
import { IntentFields } from './IntentFields.tsx';

const labels = {
  submitter: 'Can submit',
  validAfter: 'Valid after',
  validBefore: 'Valid before',
  deadline: 'Valid until',
  delegateContract: 'Delegate contract',
  domainName: 'Domain name',
  domainVersion: 'Domain version'
};

export function EvmAuthorizationReview({ details }: { details: EvmAuthorizationDetails }) {
  return (
    <div class="intent-review evm-authorization-review">
      <header class="intent-heading">
        <h3>{details.title}</h3>
        {details.amount && (
          <div>
            <p class="intent-caption">{details.amount.label}</p>
            <p class="intent-total"><bdi>{details.amount.value}</bdi></p>
          </div>
        )}
      </header>
      <IntentFields fields={details.main} format="" labels={labels} />
      {details.validity && (
        <section class="intent-section">
          <h4>Validity</h4>
          <IntentFields fields={details.validity} format="" labels={labels} />
        </section>
      )}
      {details.contract && (
        <section class="intent-section">
          <h4>On-chain details</h4>
          <IntentFields fields={details.contract} format="" labels={labels} />
        </section>
      )}
    </div>
  );
}
