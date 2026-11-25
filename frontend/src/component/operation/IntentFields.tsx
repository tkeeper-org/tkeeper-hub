import type { Json, JsonObject } from '../../model/hub.ts';
import { previewAmount, previewLabel } from '../../util/transaction-review.ts';
import { ExplorerValue } from './ExplorerValue.tsx';
import { IntentListReview } from './IntentListReview.tsx';

export function IntentFields({
  fields,
  format,
  explorer,
  names = Object.keys(fields),
  labels
}: {
  fields: JsonObject;
  format: string;
  explorer?: Json;
  names?: readonly string[];
  labels?: Readonly<Record<string, string>>;
}) {
  const visible = names.filter((name) => fields[name] != null);

  if (!visible.length) return null;

  return (
    <dl class="intent-fields">
      {visible.map((name) => {
        const value = fields[name];
        const amount = name === 'amount' || name === 'amountInBaseUnits';
        const label = labels && Object.hasOwn(labels, name) ? labels[name] : previewLabel(name);

        return (
          <div key={name} class={amount ? 'intent-amount' : undefined}>
            <dt>{label}</dt>
            <dd>
              {typeof value === 'string' ? (
                <bdi>
                  <ExplorerValue
                    value={value}
                    explorer={explorer}
                    display={value ? previewAmount(format, name, value, fields.asset, fields.decimals) : 'Empty'}
                  />
                </bdi>
              ) : (
                <IntentValue value={value} label={label} format={format} explorer={explorer} />
              )}
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

function IntentValue({ value, label, format, explorer }: { value: Json; label: string; format: string; explorer?: Json }) {
  if (value === null) return 'None';

  if (Array.isArray(value)) {
    if (!value.length) return 'None';

    return (
      <IntentListReview title={label} count={value.length} items="items">
        {() => (
          <ul class="intent-values" role="list">
            {value.map((item, index) => (
              <li key={index}>
                <IntentValue value={item} label={label} format={format} explorer={explorer} />
              </li>
            ))}
          </ul>
        )}
      </IntentListReview>
    );
  }

  if (typeof value === 'object') return <IntentFields fields={value} format={format} explorer={explorer} />;

  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  return <ExplorerValue value={String(value)} explorer={explorer} />;
}
