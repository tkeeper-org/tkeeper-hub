import type { ComponentChildren } from 'preact';
import { INLINE_INTENT_TOTALS } from '../../constant/transaction-preview.ts';
import type { Json, JsonObject } from '../../model/hub.ts';
import type { RecipientTotal } from '../../model/transaction-preview.ts';
import { recipientTotals } from '../../util/transaction-recipients.ts';
import { IntentFields } from './IntentFields.tsx';
import { IntentListReview } from './IntentListReview.tsx';

export function RecipientReview({
  format,
  explorer,
  rows,
  children
}: {
  format: string;
  explorer?: Json;
  rows: JsonObject[];
  children: () => ComponentChildren;
}) {
  const totals = recipientTotals(format, rows);
  const bitcoin = format === 'bitcoin.transaction';
  const title = bitcoin ? 'Outputs' : 'Recipients';
  const label = totals.length > 1 ? 'Totals by asset' : bitcoin ? 'Total outputs' : 'Total transferred';
  const remaining = totals.length - INLINE_INTENT_TOTALS;

  return (
    <div class="intent-section">
      {totals.length > 0 && (
        <div class="intent-heading">
          <p class="intent-caption">{label}</p>
          <Totals totals={totals.slice(0, INLINE_INTENT_TOTALS)} explorer={explorer} />
          {remaining > 0 && <p class="intent-caption">+{remaining} {remaining === 1 ? 'asset' : 'assets'}</p>}
        </div>
      )}
      <IntentListReview title={title} count={rows.length} items={bitcoin ? 'outputs' : 'transfers'}>
        {() => (
          <>
            {children()}
            {remaining > 0 && (
              <div class="intent-section">
                <h4>{label}</h4>
                <Totals totals={totals} explorer={explorer} />
              </div>
            )}
          </>
        )}
      </IntentListReview>
    </div>
  );
}

function Totals({ totals, explorer }: { totals: RecipientTotal[]; explorer?: Json }) {
  const amountClass = totals.length === 1 ? 'intent-total' : 'intent-action-value';

  return (
    <ul class="intent-values intent-totals" role="list">
      {totals.map(({ amount, asset }, index) => (
        <li key={index}>
          <p class={amountClass}><bdi>{amount}</bdi></p>
          {asset && (
            <IntentFields
              format=""
              explorer={explorer}
              fields={{ asset: asset.id }}
              labels={{ asset: asset.label }}
            />
          )}
        </li>
      ))}
    </ul>
  );
}
