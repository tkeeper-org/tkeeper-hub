import { MAX_REQUEST_FIELD_DEPTH } from '../../constant/review.ts';
import type { Json } from '../../model/hub.ts';
import type { RequestField } from '../../model/request-field.ts';
import { pretty } from '../../util/json.ts';
import { isJsonNumber, jsonNumberSource } from '../../util/json-number.ts';
import { formatTime, isRecord, recordFields, unixTime } from '../../util/request-fields.ts';
import { IntentListReview } from './IntentListReview.tsx';

/** Rows for a definition list. Objects and lists of objects become groups below their name. */
export function RequestFieldRows({ fields, depth = 0 }: { fields: RequestField[]; depth?: number }) {
  return (
    <>
      {fields.map(({ path, label, value, time }) => (
        <div key={path.join('.')} class={isGroup(value) ? 'request-group' : undefined}>
          <dt>{label}</dt>
          <dd>{time ? <UnixTime value={value} /> : <FieldValue label={label} value={value} depth={depth} />}</dd>
        </div>
      ))}
    </>
  );
}

function FieldValue({ label, value, depth }: { label: string; value: Json; depth: number }) {
  if (Array.isArray(value) && value.length) {
    if (depth >= MAX_REQUEST_FIELD_DEPTH) return <RawValue value={value} />;

    return (
      <IntentListReview title={label} count={value.length} items="items">
        {() => (
          <ul class={value.some(isGroup) ? 'intent-actions' : 'intent-values'} role="list">
            {value.map((item, index) => (
              <li key={index}><FieldValue label={label} value={item} depth={depth + 1} /></li>
            ))}
          </ul>
        )}
      </IntentListReview>
    );
  }

  if (isRecord(value) && Object.keys(value).length) {
    if (depth >= MAX_REQUEST_FIELD_DEPTH) return <RawValue value={value} />;

    return <dl class="request-fields"><RequestFieldRows fields={recordFields(value)} depth={depth + 1} /></dl>;
  }

  return <bdi>{scalar(value)}</bdi>;
}

function UnixTime({ value }: { value: Json }) {
  const date = unixTime(value);

  return date ? <time dateTime={date.toISOString()}>{formatTime(date)}</time> : <FieldValue label="" value={value} depth={0} />;
}

function RawValue({ value }: { value: Json }) {
  return <pre class="request-raw"><code>{pretty(value)}</code></pre>;
}

function isGroup(value: Json): boolean {
  if (Array.isArray(value)) return value.some((item) => Array.isArray(item) || isGroup(item));

  return isRecord(value) && Object.keys(value).length > 0;
}

function scalar(value: Json): string {
  if (isJsonNumber(value)) return jsonNumberSource(value);

  if (typeof value === 'boolean') return value ? 'Yes' : 'No';

  if (value === '') return 'Empty';

  return typeof value === 'string' ? value : 'None';
}
