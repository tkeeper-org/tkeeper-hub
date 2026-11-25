import type { OperationStats } from '../../model/hub.ts';
import { compactOperationCount } from '../../util/operation.ts';
import { Icon } from '../common/Icon.tsx';

export function OperationCounters({ value }: { value: OperationStats | null }) {
  return (
    <dl class="operation-counters" aria-label="Operation totals">
      <Counter label="Total operations" value={value?.total} icon="operations" tone="total" />
      <Counter label="Blocked" value={value?.blocked} icon="lock" tone="blocked" />
      <Counter label="Requires review" value={value?.requiresReview} icon="clock" tone="review" />
    </dl>
  );
}

function Counter({ label, value, icon, tone }: { label: string; value?: number; icon: string; tone: string }) {
  const exact = value?.toLocaleString('en');

  return (
    <div class="operation-counter" data-tone={tone}>
      <dt>
        <span class="operation-counter-icon"><Icon name={icon} size={14} /></span>
        {label}
      </dt>
      <dd title={exact}>
        {value === undefined ? '—' : (
          <>
            <span aria-hidden="true">{compactOperationCount(value)}</span>
            <span class="sr-only">{exact}</span>
          </>
        )}
      </dd>
    </div>
  );
}
