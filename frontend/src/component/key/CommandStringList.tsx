import type { JsonObject } from '../../model/hub.ts';
import { parseJson, pretty } from '../../util/json.ts';

export function CommandStringList({
  name,
  value,
  schema,
  required,
  disabled,
  onChange,
  onBlur
}: {
  name: string;
  value: string;
  schema: JsonObject;
  required: boolean;
  disabled: boolean;
  onChange: (value: string) => void;
  onBlur: () => void;
}) {
  const items = value ? (parseJson(value) as string[]) : [''];

  const limit = Math.min(128, typeof schema.maxItems === 'number' ? schema.maxItems : 128);
  const minimum = typeof schema.minItems === 'number' ? schema.minItems : 0;

  const transaction = name === 'previousTransactions64';
  const itemLabel = transaction ? 'Previous transaction' : name === 'disclosures' ? 'Disclosure' : 'Item';

  function updateItem(index: number, next: string) {
    const updated = items.map((item, position) => (position === index ? next : item));

    onChange(pretty(updated));
  }

  return (
    <div class="command-string-list">
      {items.map((item, index) => (
        <div class="command-string-list-item" key={index}>
          <label class="field">
            {itemLabel} {index + 1}
            <textarea
              rows={3}
              value={item}
              required={required}
              disabled={disabled}
              spellcheck={false}
              onInput={(event) => updateItem(index, event.currentTarget.value)}
              onBlur={onBlur}
            />
          </label>
          <button
            type="button"
            class="text-button"
            disabled={disabled || items.length <= minimum}
            aria-label={`Remove ${itemLabel.toLowerCase()} ${index + 1}`}
            onClick={() => onChange(pretty(items.filter((_, position) => position !== index)))}
          >
            Remove
          </button>
        </div>
      ))}
      <button
        type="button"
        class="button secondary"
        disabled={disabled || items.length >= limit}
        onClick={() => onChange(pretty([...items, '']))}
      >
        Add {itemLabel.toLowerCase()}
      </button>
    </div>
  );
}
