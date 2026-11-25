import { JSON_SCALAR_TYPES } from '../../constant/json.ts';
import { Select } from '../common/Select.tsx';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Hub, Identity, JsonObject } from '../../model/hub.ts';
import type { FieldValues } from '../../model/schema.ts';
import { object, parseJson, pretty, text } from '../../util/json.ts';
import { authoritySchema, commandFrom, fieldLabel, fieldType, schemaFields, validateValue } from '../../util/schema.ts';
import { useResource } from '../../util/useResource.ts';
import { ErrorNotice, Loading } from '../common/Feedback.tsx';
import { commandFieldValues } from '../../util/commands.ts';
import { CommandStringList } from './CommandStringList.tsx';
import { SigningScheme } from './SigningScheme.tsx';
import { POLICY_TYPE_LABELS } from '../../constant/policy.ts';
import { SIGNING_PAYLOAD_NOTES, SIGNING_VALUE_LABELS } from '../../constant/signing.ts';

export function AuthorityCommand({
  hub,
  identity,
  keyId = identity?.keyId ?? '',
  onChange
}: {
  hub: Hub;
  identity?: Identity;
  keyId?: string;
  onChange: (value: string) => void;
}) {
  const [authority, setAuthority] = useState(identity?.authorities.length === 1 ? identity.authorities[0] : '');
  const [input, setInput] = useState(authority);

  const path =
    authority && keyId
      ? `/v1/identities/${encodeURIComponent(keyId)}/authorities/${encodeURIComponent(authority)}`
      : '';

  const binding = useRef(path);

  useLayoutEffect(() => {
    if (binding.current !== path) {
      binding.current = path;

      onChange('');
    }
  }, [path]);

  const resource = useResource(hub, path, authoritySchema);

  const previous = useRef<{ path: string; schema: JsonObject } | null>(null);

  if (resource.data) previous.current = { path, schema: resource.data };

  const schema = resource.data ?? (previous.current?.path === path ? previous.current.schema : null);

  return (
    <div class="command-fields">
      <label class="field">
        Signing authority
        {identity ? (
          <Select
            value={authority}
            required
            onChange={(event) => {
              onChange('');
              setAuthority(event.currentTarget.value);
            }}
          >
            <option value="">Choose an authority</option>
            {identity.authorities.map((id) => (
              <option key={id}>{id}</option>
            ))}
          </Select>
        ) : (
          <input
            value={input}
            required
            placeholder="Enter authority ID"
            autoComplete="off"
            spellcheck={false}
            onInput={(event) => {
              setInput(event.currentTarget.value);
              setAuthority('');
              onChange('');
            }}
            onBlur={() => setAuthority(input.trim())}
          />
        )}
      </label>
      <ErrorNotice error={resource.error} />
      {resource.loading && authority && <Loading />}
      {schema && <CommandArtifactFields key={path} schema={schema} onChange={onChange} />}
    </div>
  );
}

export function CommandArtifactFields({ schema, onChange }: { schema: JsonObject; onChange: (value: string) => void }) {
  const [values, setValues] = useState<FieldValues>({});
  const [mode, setMode] = useState('form');
  const [input, setInput] = useState('');

  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState<Error | null>(null);

  const callback = useRef(onChange);

  callback.current = onChange;

  const fields = schemaFields(schema);
  const commandType = text(object(object(schema.properties).type).const, '');
  const formMode = mode === 'form';

  function emitCommand(next: FieldValues) {
    try {
      callback.current(pretty(commandFrom(schema, next)));
    } catch {
      callback.current('');
    }
  }

  useLayoutEffect(() => {
    if (mode === 'json') updateJson(input);
    else emitCommand(values);
  }, [schema]);

  function updateValue(key: string, input: string) {
    const next = { ...values, [key]: input };

    setValues(next);
    setError(null);
    setErrors((previous) => ({ ...previous, [key]: '' }));
    emitCommand(next);
  }

  function updateJson(next: string) {
    setInput(next);

    try {
      const value = object(parseJson(next));

      validateValue(schema, value);

      callback.current(pretty(value));
      setError(null);
    } catch (failure) {
      callback.current('');
      setError(failure as Error);
    }
  }

  function changeMode(next: string) {
    if (next === 'json') {
      let command = input;

      try {
        command = pretty(commandFrom(schema, values));
      } catch (failure) {
        if (Object.values(values).some((value) => value !== '')) {
          setError(failure as Error);

          return;
        }
      }

      setMode(next);

      if (command) {
        updateJson(command);
      } else {
        callback.current('');
        setError(null);
      }
    } else {
      try {
        const nextValues = input.trim() ? commandFieldValues(schema, input) : values;

        setValues(nextValues);
        setMode(next);
        setError(null);
        emitCommand(nextValues);
      } catch (failure) {
        setError(failure as Error);
      }
    }
  }

  return (
    <div class="schema-fields">
      <div class="section-heading">
        <h3>{commandType === 'arbitrary' ? 'Data to sign' : (POLICY_TYPE_LABELS[commandType] ?? 'Request fields')}</h3>
        <div class="page-tabs" aria-label="Command input">
          <button
            class={mode === 'form' ? 'active' : ''}
            type="button"
            aria-pressed={mode === 'form'}
            onClick={() => changeMode('form')}
          >
            Fields
          </button>
          <button
            class={mode === 'json' ? 'active' : ''}
            type="button"
            aria-pressed={mode === 'json'}
            onClick={() => changeMode('json')}
          >
            JSON editor
          </button>
        </div>
      </div>
      <div hidden={!formMode}>
        {fields.map((field, index) => {
          const key = JSON.stringify(field.path);
          const type = fieldType(field.schema);
          const value = values[key] ?? '';

          const change = (input: string) => updateValue(key, input);

          const choices = Array.isArray(field.schema.enum)
            ? field.schema.enum.filter((item) => JSON_SCALAR_TYPES.has(typeof item)).map(String)
            : null;
          const errorId = `command-error-${index}`;
          const name = field.path.at(-1) ?? 'Command';
          const artifactField = field.path.length === 2 && field.path[0] === 'artifact';

          const note = artifactField
            ? (SIGNING_PAYLOAD_NOTES[commandType]?.[name] ?? text(field.schema.description, ''))
            : text(field.schema.description, '');

          const itemSchema = field.schema.items;
          const stringList =
            type === 'array' &&
            itemSchema &&
            typeof itemSchema === 'object' &&
            !Array.isArray(itemSchema) &&
            itemSchema.type === 'string' &&
            !itemSchema.enum &&
            !Object.hasOwn(itemSchema, 'const');

          const multiline = artifactField && (name.endsWith('64') || name === 'transaction' || name === 'signingInput');
          const required = field.required && formMode;

          function check() {
            if (!value) return;

            try {
              const parsed =
                type === 'string'
                  ? value
                  : type === 'integer' || type === 'number'
                    ? Number(value)
                    : type === 'boolean'
                      ? value === 'true'
                      : parseJson(value);

              validateValue(field.schema, parsed);
              setErrors((previous) => ({ ...previous, [key]: '' }));
            } catch (failure) {
              setErrors((previous) => ({ ...previous, [key]: (failure as Error).message }));
            }
          }

          if (stringList) {
            return (
              <fieldset class="field command-list-field" key={key}>
                <legend>
                  {fieldLabel(name)}
                  {field.required && (
                    <span class="required-mark" aria-hidden="true">
                      {' '}
                      *
                    </span>
                  )}
                </legend>
                {note && <p class="field-note">{note}</p>}
                <CommandStringList
                  name={name}
                  value={value}
                  schema={field.schema}
                  required={required}
                  disabled={!formMode}
                  onChange={change}
                  onBlur={check}
                />
                {errors[key] && (
                  <span class="field-error" id={errorId}>
                    {errors[key]}
                  </span>
                )}
              </fieldset>
            );
          }

          return (
            <label class="field" key={key}>
              <span class="field-label">
                {fieldLabel(name)}
                {field.required ? (
                  <span class="required-mark" aria-hidden="true">
                    {' '}
                    *
                  </span>
                ) : (
                  <span class="optional"> Optional</span>
                )}
              </span>
              {choices || type === 'boolean' ? (
                <Select
                  aria-label={fieldLabel(name)}
                  value={value}
                  required={required}
                  disabled={!formMode}
                  onChange={(event) => change(event.currentTarget.value)}
                >
                  <option value="">{name === 'mode' ? 'Choose a mode' : 'Choose a value'}</option>
                  {(choices ?? ['true', 'false']).map((choice) => (
                    <option key={choice} value={choice}>
                      {SIGNING_VALUE_LABELS[choice] ?? choice}
                    </option>
                  ))}
                </Select>
              ) : artifactField && name === 'scheme' ? (
                <SigningScheme
                  value={value}
                  required={required}
                  disabled={!formMode}
                  onChange={change}
                />
              ) : type === 'string' && multiline ? (
                <textarea
                  class={commandType === 'tron.transaction' ? 'editor' : ''}
                  rows={field.required ? 4 : 2}
                  value={value}
                  required={required}
                  disabled={!formMode}
                  spellcheck={false}
                  onInput={(event) => change(event.currentTarget.value)}
                  onBlur={check}
                  aria-invalid={Boolean(errors[key])}
                  aria-describedby={errors[key] ? errorId : undefined}
                />
              ) : type === 'string' ? (
                <input
                  value={value}
                  type="text"
                  required={required}
                  disabled={!formMode}
                  maxLength={typeof field.schema.maxLength === 'number' ? field.schema.maxLength : 65536}
                  minLength={typeof field.schema.minLength === 'number' ? field.schema.minLength : undefined}
                  autoComplete="off"
                  spellcheck={false}
                  onInput={(event) => change(event.currentTarget.value)}
                  onBlur={check}
                  aria-invalid={Boolean(errors[key])}
                  aria-describedby={errors[key] ? errorId : undefined}
                />
              ) : ['integer', 'number'].includes(type) ? (
                <input
                  value={value}
                  type="number"
                  step={type === 'integer' ? '1' : 'any'}
                  min={typeof field.schema.minimum === 'number' ? field.schema.minimum : undefined}
                  max={typeof field.schema.maximum === 'number' ? field.schema.maximum : undefined}
                  required={required}
                  disabled={!formMode}
                  onInput={(event) => change(event.currentTarget.value)}
                  onBlur={check}
                  aria-invalid={Boolean(errors[key])}
                  aria-describedby={errors[key] ? errorId : undefined}
                />
              ) : (
                <textarea
                  rows={5}
                  value={value}
                  required={required}
                  disabled={!formMode}
                  spellcheck={false}
                  onInput={(event) => change(event.currentTarget.value)}
                  onBlur={check}
                  aria-invalid={Boolean(errors[key])}
                  aria-describedby={errors[key] ? errorId : undefined}
                />
              )}
              {note && <span class="field-note">{note}</span>}
              {errors[key] && (
                <span class="field-error" id={errorId}>
                  {errors[key]}
                </span>
              )}
            </label>
          );
        })}
      </div>
      <div hidden={mode !== 'json'}>
        <label class="field">
          Command JSON
          <textarea
            class="mono"
            value={input}
            rows={14}
            required={mode === 'json'}
            disabled={mode !== 'json'}
            spellcheck={false}
            onInput={(event) => updateJson(event.currentTarget.value)}
          />
          <span class="field-note">The command must match the selected authority, including its fixed fields.</span>
        </label>
      </div>
      <ErrorNotice error={error} />
    </div>
  );
}
