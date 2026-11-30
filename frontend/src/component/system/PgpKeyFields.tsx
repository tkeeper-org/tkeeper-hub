import { useState } from 'preact/hooks';
import { PGP_BINARY_EXPORT_COMMAND, PGP_EXPORT_COMMAND, PGP_KEY_FILE_TYPES, PGP_LIMITS } from '../../constant/pgp.ts';
import type { PgpKeyCheck } from '../../model/pgp.ts';
import { duplicateKeys, inspectPgpKey, readPgpKeyFile } from '../../util/pgp.ts';
import { Icon } from '../common/Icon.tsx';

export function PgpKeyFields({
  keys,
  fixedCount,
  onChange
}: {
  keys: string[];
  fixedCount: boolean;
  onChange: (keys: string[]) => void;
}) {
  const duplicates = duplicateKeys(keys);
  const ready = keys.filter((key, index) => inspectPgpKey(key).state === 'valid' && !duplicates.has(index)).length;

  const update = (index: number, value: string) => onChange(keys.map((key, at) => (at === index ? value : key)));

  return (
    <fieldset class="pgp-keys">
      <legend class="field-heading">
        <span>Custodian keys</span>
        <span class={`pgp-progress${ready === keys.length ? ' complete' : ''}`} aria-live="polite">
          {ready} of {keys.length} ready
        </span>
      </legend>
      <p class="field-note">
        Keeper encrypts share 1 to key 1, share 2 to key 2 and so on. Use a different person for each key. Only the
        public key is needed.
      </p>
      <ol class="pgp-key-list">
        {keys.map((key, index) => (
          <PgpKeySlot
            key={index}
            index={index}
            value={key}
            check={inspectPgpKey(key)}
            duplicateOf={duplicates.get(index)}
            removable={!fixedCount && keys.length > 1}
            onChange={(value) => update(index, value)}
            onRemove={() => onChange(keys.filter((_, at) => at !== index))}
          />
        ))}
      </ol>
      {!fixedCount && keys.length < PGP_LIMITS.maxKeys && (
        <button class="text-button" type="button" onClick={() => onChange([...keys, ''])}>
          <Icon name="plus" size={14} />
          Add key
        </button>
      )}
      <details class="pgp-help">
        <summary>How to export a public key</summary>
        <p>Run one of these on the custodian’s computer and paste the output, or choose the exported file.</p>
        <pre>{PGP_EXPORT_COMMAND}</pre>
        <pre>{PGP_BINARY_EXPORT_COMMAND}</pre>
      </details>
    </fieldset>
  );
}

function PgpKeySlot({
  index,
  value,
  check,
  duplicateOf,
  removable,
  onChange,
  onRemove
}: {
  index: number;
  value: string;
  check: PgpKeyCheck;
  duplicateOf?: number;
  removable: boolean;
  onChange: (value: string) => void;
  onRemove: () => void;
}) {
  const [dragging, setDragging] = useState(false);
  const [fileError, setFileError] = useState('');

  const id = `pgp-key-${index}`;
  const message = slotMessage(check, duplicateOf, fileError);
  const valid = check.state === 'valid' && duplicateOf === undefined && !fileError;

  async function load(file: File | undefined) {
    if (!file) return;

    try {
      onChange(await readPgpKeyFile(file));
      setFileError('');
    } catch (error) {
      setFileError(error instanceof Error ? error.message : 'The file could not be read.');
    }
  }

  return (
    <li
      class={`pgp-key${dragging ? ' dragging' : ''}${message ? ' invalid' : ''}${valid ? ' valid' : ''}`}
      onDragOver={(event) => {
        event.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(event) => {
        event.preventDefault();
        setDragging(false);
        load(event.dataTransfer?.files[0]);
      }}
    >
      <div class="pgp-key-head">
        <label for={id}>Share {index + 1}</label>
        <span class="pgp-key-state" id={`${id}-state`}>
          {valid && (
            <>
              <Icon name="check" size={13} />
              {check.state === 'valid' && check.format === 'armored' ? 'Armored public key' : 'Binary public key'}
            </>
          )}
        </span>
      </div>
      <textarea
        id={id}
        class="editor pgp-key-input"
        rows={3}
        value={value}
        spellcheck={false}
        autoComplete="off"
        maxLength={PGP_LIMITS.maxKeyChars}
        aria-invalid={Boolean(message)}
        aria-describedby={`${id}-state${message ? ` ${id}-error` : ''}`}
        placeholder="-----BEGIN PGP PUBLIC KEY BLOCK-----"
        onInput={(event) => {
          setFileError('');
          onChange(event.currentTarget.value);
        }}
      />
      <div class="pgp-key-actions">
        <label class="pgp-file">
          <Icon name="upload" size={13} />
          Choose file
          <input
            type="file"
            accept={PGP_KEY_FILE_TYPES}
            aria-label={`Choose the public key file for share ${index + 1}`}
            onChange={(event) => {
              load(event.currentTarget.files?.[0]);
              event.currentTarget.value = '';
            }}
          />
        </label>
        <span class="pgp-drop-hint">or drop it here</span>
        {value && (
          <button class="text-button" type="button" onClick={() => onChange('')}>
            Clear
          </button>
        )}
        {removable && (
          <button class="text-button destructive" type="button" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      {message && (
        <p class="pgp-key-error" id={`${id}-error`} role="alert">
          {message}
        </p>
      )}
    </li>
  );
}

function slotMessage(check: PgpKeyCheck, duplicateOf: number | undefined, fileError: string): string {
  if (fileError) return fileError;
  if (check.state === 'invalid') return check.message;
  if (duplicateOf !== undefined) return `Same key as share ${duplicateOf + 1}. Each share needs its own custodian.`;

  return '';
}
