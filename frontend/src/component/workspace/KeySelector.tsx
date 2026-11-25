import { useId, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Identity } from '../../model/hub.ts';
import { KEY_ID_PATTERN, KEY_LOOKUP_MAX_LENGTH } from '../../constant/ui.ts';
import { Select } from '../common/Select.tsx';
import { Loading } from '../common/Feedback.tsx';

export function KeySelector({
  keys,
  loading = false,
  value,
  onChange
}: {
  keys: Identity[] | null;
  loading?: boolean;
  value: string;
  onChange: (keyId: string) => void;
}) {
  const [manual, setManual] = useState(false);
  const [input, setInput] = useState(value);
  const [error, setError] = useState('');

  const id = useId();

  const inputField = useRef<HTMLInputElement>(null);

  useLayoutEffect(() => {
    if (manual) inputField.current?.focus();
  }, [manual]);

  const hasList = Boolean(keys?.length);
  const awaitingKeys = loading && !keys;

  return (
    <div class="field workspace-key-choice" aria-busy={awaitingKeys || undefined}>
      <div class="field-heading">
        <label htmlFor={awaitingKeys ? undefined : id}>Identity Key</label>
        {hasList && (
          <button
            class="text-button"
            type="button"
            aria-controls={id}
            onClick={() => {
              setManual(!manual);
              setInput(value);
              setError('');
            }}
          >
            {manual ? 'Choose from list' : 'Enter key ID'}
          </button>
        )}
      </div>
      {awaitingKeys ? (
        <div class="key-choice-loading">
          <Loading label="Loading keys…" />
        </div>
      ) : hasList && !manual ? (
        <Select
          id={id}
          aria-label="Identity Key"
          value={value}
          required
          onChange={(event) => onChange(event.currentTarget.value)}
        >
          <option value="">Choose a key</option>
          {keys!.map((key) => (
            <option key={key.keyId} value={key.keyId}>
              {key.keyId}
            </option>
          ))}
        </Select>
      ) : (
        <input
          ref={inputField}
          id={id}
          value={input}
          required
          placeholder="Enter key ID"
          autoComplete="off"
          spellcheck={false}
          aria-invalid={Boolean(error)}
          onInput={(event) => {
            setInput(event.currentTarget.value);
            setError('');
            onChange('');
          }}
          onBlur={() => {
            const keyId = input.trim();
            const invalidKeyId = keyId && (!KEY_ID_PATTERN.test(keyId) || keyId.length > KEY_LOOKUP_MAX_LENGTH);

            if (invalidKeyId) {
              setError('Enter a valid Identity Key ID.');

              return;
            }

            onChange(keyId);
          }}
        />
      )}
      {error && (
        <span class="field-error" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
