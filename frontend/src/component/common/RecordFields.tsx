import type { Json, JsonObject } from '../../model/hub.ts';

export function RecordFields({ value }: { value: JsonObject }) {
  return (
    <dl class="review-list">
      {Object.entries(value).map(([key, item]) => (
        <div key={key}>
          <dt>{key}</dt>
          <dd>{fieldValue(item)}</dd>
        </div>
      ))}
    </dl>
  );
}

function fieldValue(value: Json): string {
  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (typeof value === 'string' || typeof value === 'number') return String(value);

  return '—';
}
