import type { Hub, OperationPolicy, OperationPolicyBaseline } from '../../model/hub.ts';
import { OperationPolicies } from './OperationPolicies.tsx';

export function KeyPolicyReview({ hub, kind, policies, baseline, loading }: {
  hub: Hub;
  kind: string;
  policies: OperationPolicy[];
  baseline?: OperationPolicyBaseline | null;
  loading?: boolean;
}) {
  const replacement = kind === 'key.refresh' || kind === 'key.rotate';

  return (
    <div class="key-policy-review">
      {replacement && (
        <p class="key-policy-effect">
          <strong>Public key</strong>
          <span>{kind === 'key.refresh' ? 'Stays the same' : 'Replaced by a new key'}</span>
        </p>
      )}
      <OperationPolicies hub={hub} policies={policies} replacement={replacement} baseline={baseline} loading={loading} />
    </div>
  );
}
