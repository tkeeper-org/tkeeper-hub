import { useState } from 'preact/hooks';
import type { PolicyValueChoice } from '../../model/policy-rule-builder.ts';
import { validPolicyTimestamp } from '../../util/policy-rule-builder.ts';

export function PolicyDateValue({
  label,
  value,
  onChange
}: {
  label: string;
  value: PolicyValueChoice;
  onChange: (value: PolicyValueChoice) => void;
}) {
  const epoch = value.literalType === 'int' || value.literalType === 'uint';
  const number = epoch && value.value ? Number(value.value) : null;
  const parsed =
    number !== null
      ? new Date(number * (Math.abs(number) < 10_000_000_000 ? 1000 : 1))
      : value.value
        ? new Date(value.value)
        : null;
  const valid = parsed && Number.isFinite(parsed.getTime());

  const [text, setText] = useState(Boolean(value.value && !valid));

  return (
    <div>
      <label class="field">
        {label}
        {text ? (
          <input
            value={value.value}
            placeholder="2026-10-14T12:00:00Z"
            onInput={(event) => onChange({ ...value, literalType: 'time', value: event.currentTarget.value })}
          />
        ) : (
          <input
            type="datetime-local"
            step="1"
            value={valid ? parsed.toISOString().slice(0, 19) : ''}
            onInput={(event) =>
              onChange({
                ...value,
                literalType: 'time',
                value: event.currentTarget.value ? `${event.currentTarget.value}Z` : ''
              })
            }
          />
        )}
        <span class="field-note">UTC</span>
        {value.value && !epoch && !validPolicyTimestamp(value.value) && (
          <span class="field-error">Enter a valid date and time with a timezone.</span>
        )}
      </label>
      <button type="button" class="text-button" onClick={() => setText(!text)}>
        {text ? 'Use date picker' : 'Enter a timestamp'}
      </button>
    </div>
  );
}
