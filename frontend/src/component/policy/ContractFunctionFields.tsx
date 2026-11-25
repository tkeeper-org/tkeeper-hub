import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Json, JsonObject } from '../../model/hub.ts';
import { policyObject } from '../../util/policy-document.ts';
import { Select } from '../common/Select.tsx';
import { Icon } from '../common/Icon.tsx';
import {
  contractFunctionRows,
  contractArgumentTypes,
  contractEffectSources,
  editableContractFunctions,
  contractEffectReferenceExists,
  renameContractArgument
} from '../../util/policy-contract.ts';
import { effectFieldNameError, effectNumberValue } from '../../util/effect-mapping.ts';

export function ContractFunctionFields({
  value,
  onChange,
  onValidityChange,
  onPendingChange
}: {
  value: JsonObject;
  onChange: (value: JsonObject) => void;
  onValidityChange?: (valid: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const [selected, setSelected] = useState<number | null>(null);
  const [fieldValidity, setFieldValidity] = useState<Record<string, boolean>>({});

  const fieldsValid = Object.values(fieldValidity).every(Boolean);

  const setMappingValidity = useCallback(
    (id: string, valid: boolean) =>
      setFieldValidity((previous) => (previous[id] === valid ? previous : { ...previous, [id]: valid })),
    []
  );

  useLayoutEffect(() => {
    onValidityChange?.(fieldsValid);
    onPendingChange?.(!fieldsValid);
  }, [fieldsValid, onValidityChange, onPendingChange]);

  useLayoutEffect(
    () => () => {
      onValidityChange?.(true);
      onPendingChange?.(false);
    },
    [onValidityChange, onPendingChange]
  );

  if (!editableContractFunctions(value.functions)) {
    return <p class="field-note">These function settings need to be edited in Source.</p>;
  }

  const functions = contractFunctionRows(value.functions);

  const update = (index: number, row: JsonObject) =>
    onChange({ ...value, functions: functions.map((item, position) => (position === index ? row : item)) });

  const remove = (index: number) => {
    const remaining = functions.filter((_, position) => position !== index);

    onChange({ ...value, functions: remaining });
    setSelected(null);
  };

  const row = selected === null ? null : functions[selected];

  if (!row || selected === null)
    return (
      <section class="contract-function-list">
        <div class="section-heading">
          <h3>Contract functions</h3>
          <button
            type="button"
            class="button"
            onClick={() => {
              onChange({
                ...value,
                functions: [...functions, { signature: '', arguments: [], effects: [{ type: '', fields: {} }] }]
              });
              setSelected(functions.length);
            }}
          >
            Add function
          </button>
        </div>
        <p class="field-note">Choose which contract calls can be decoded and describe the actions they produce.</p>
        {functions.map((item, index) => (
          <button type="button" class="policy-rule-overview-row" key={index} onClick={() => setSelected(index)}>
            <span>
              <strong>{String(item.signature || 'Unnamed function')}</strong>
              <span>{Array.isArray(item.effects) ? item.effects.length : 0} described actions</span>
            </span>
            <Icon name="chevron" size={17} />
          </button>
        ))}
      </section>
    );

  const argumentTypes = contractArgumentTypes(String(row.signature ?? ''));
  const names = (
    Array.isArray(row.arguments ?? row.argumentNames ?? row.args)
      ? (row.arguments ?? row.argumentNames ?? row.args)
      : []
  ) as Json[];
  const effects = Array.isArray(row.effects) ? row.effects.map(policyObject) : [];

  const edit = (next: JsonObject) => update(selected, next);

  const editEffects = (next: JsonObject[]) => edit({ ...row, effects: next });

  const editEffect = (index: number, next: JsonObject) =>
    editEffects(effects.map((item, position) => (position === index ? next : item)));

  const sources = contractEffectSources(names.map(String));

  return (
    <section class="contract-function-editor">
      <div class="section-heading">
        <h3>{row.signature || 'New function'}</h3>
        <button type="button" class="text-button danger-text" onClick={() => remove(selected)}>
          Remove function
        </button>
      </div>
      <label class="field">
        Function signature<span class="sr-only"> (required)</span>
        <input
          required
          value={String(row.signature ?? '')}
          placeholder="withdraw(address,uint256)"
          spellcheck={false}
          onInput={(event) => {
            const signature = event.currentTarget.value;
            const types = contractArgumentTypes(signature);

            edit({ ...row, signature, arguments: types.map((_, index) => names[index] ?? `argument${index + 1}`) });
          }}
        />
        <span class="field-note">The function name and ordered argument types from the contract ABI.</span>
      </label>
      {argumentTypes.length > 0 && (
        <div class="form-grid">
          {argumentTypes.map((type, index) => (
            <ContractArgumentField
              key={index}
              index={index}
              type={type}
              value={String(names[index] ?? '')}
              otherNames={names.filter((_, position) => position !== index).map(String)}
              onChange={(next, previous, valid) =>
                edit({
                  ...row,
                  arguments: argumentTypes.map((_, position) => (position === index ? next : (names[position] ?? ''))),
                  effects: valid ? renameContractArgument(effects, previous, next) : effects
                })
              }
            />
          ))}
        </div>
      )}
      <div class="section-heading">
        <h3>Actions produced by this call</h3>
        <button type="button" class="button" onClick={() => editEffects([...effects, { type: '', fields: {} }])}>
          Add action
        </button>
      </div>
      {effects.map((effect, index) => (
        <div class="contract-effect-definition" key={index}>
          <div class="section-heading">
            <label class="field">
              Action name
              <input
                required
                value={String(effect.type ?? '')}
                placeholder="vault.withdraw"
                spellcheck={false}
                onInput={(event) => editEffect(index, { ...effect, type: event.currentTarget.value })}
              />
              <span class="field-note">This action will appear in the action selector when you write rules.</span>
            </label>
            <button
              type="button"
              class="text-button danger-text"
              onClick={() => editEffects(effects.filter((_, position) => position !== index))}
            >
              Remove action
            </button>
          </div>
          <div class="contract-effect-mappings">
            {Object.entries(policyObject(effect.fields)).map(([name, fieldValue], fieldIndex) => (
              <EffectMapping
                key={fieldIndex}
                name={name}
                value={fieldValue}
                sources={sources}
                fieldNames={Object.keys(policyObject(effect.fields))}
                referenceError={
                  !contractEffectReferenceExists(fieldValue, names.map(String))
                    ? 'This request field is unavailable. Choose another request field.'
                    : undefined
                }
                onValidityChange={(valid) => setMappingValidity(`${index}:${fieldIndex}`, valid)}
                onRemove={() => {
                  const fields = { ...policyObject(effect.fields) };

                  delete fields[name];
                  editEffect(index, { ...effect, fields });
                }}
                onChange={(nextName, nextValue) => {
                  if (nextName !== name && nextName in policyObject(effect.fields)) return;

                  editEffect(index, {
                    ...effect,
                    fields: Object.fromEntries(
                      Object.entries(policyObject(effect.fields)).map(([key, current]) =>
                        key === name ? [nextName, nextValue] : [key, current]
                      )
                    )
                  });
                }}
              />
            ))}
          </div>
          <button
            type="button"
            class="text-button"
            onClick={() => {
              const fields = policyObject(effect.fields);
              let number = 1;

              while (`field${number}` in fields) number++;

              editEffect(index, { ...effect, fields: { ...fields, [`field${number}`]: sources[0]?.value ?? '' } });
            }}
          >
            Add action field
          </button>
        </div>
      ))}
      <div class="builder-step-actions">
        <button type="button" class="button" onClick={() => setSelected(null)}>
          <Icon name="back" size={15} />
          {fieldsValid ? 'Contract functions' : 'Cancel unfinished field edits'}
        </button>
      </div>
    </section>
  );
}

function ContractArgumentField({
  index,
  type,
  value,
  otherNames,
  onChange
}: {
  index: number;
  type: string;
  value: string;
  otherNames: string[];
  onChange: (next: string, previous: string, valid: boolean) => void;
}) {
  const previousName = useRef(value);

  const issue = !value.trim()
    ? 'Enter an argument name.'
    : otherNames.includes(value)
      ? 'Another argument uses this name.'
      : null;

  useLayoutEffect(() => {
    if (!issue) previousName.current = value;
  }, [value, issue]);

  return (
    <label class="field">
      Name for argument {index + 1} · {type}
      <input
        required
        value={value}
        placeholder={type === 'address' ? 'recipient' : 'amount'}
        aria-invalid={Boolean(issue)}
        onInput={(event) => {
          const next = event.currentTarget.value;
          const valid = Boolean(next.trim()) && !otherNames.includes(next);

          onChange(next, previousName.current, valid);

          if (valid) previousName.current = next;
        }}
      />
      <span class="field-note">Use this name when mapping action fields below.</span>
      {issue && <span class="field-error">{issue}</span>}
    </label>
  );
}

export function EffectMapping({
  name,
  value,
  sources,
  fieldNames = [],
  referenceError,
  onChange,
  onRemove,
  onValidityChange,
  onPendingChange
}: {
  name: string;
  value: Json;
  sources: Array<{ value: string; label: string }>;
  fieldNames?: string[];
  referenceError?: string;
  onChange: (name: string, value: Json) => void;
  onRemove: () => void;
  onValidityChange?: (valid: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const reference = typeof value === 'string' && value.startsWith('$') && !value.startsWith('$$');
  const literal = typeof value === 'string' && value.startsWith('$$') ? value.slice(1) : value;
  const mode = reference
    ? 'field'
    : typeof literal === 'string'
      ? 'text'
      : typeof literal === 'boolean'
        ? 'boolean'
        : literal === null
          ? 'null'
          : typeof literal === 'number'
            ? 'number'
            : 'json';

  const [nameDraft, setNameDraft] = useState(name);
  const [numberDraft, setNumberDraft] = useState(String(value));

  const emittedNumber = useRef(value);
  const callbacks = useRef({ onValidityChange, onPendingChange });

  callbacks.current = { onValidityChange, onPendingChange };

  const nameError = effectFieldNameError(nameDraft, name, fieldNames);
  const number = mode === 'number' ? effectNumberValue(numberDraft) : { value: null, error: null };
  const valid = !nameError && !number.error && !referenceError;

  useLayoutEffect(() => {
    setNameDraft(name);
  }, [name]);

  useLayoutEffect(() => {
    if (value !== emittedNumber.current || mode !== 'number') setNumberDraft(String(value));

    emittedNumber.current = value;
  }, [value, mode]);

  useLayoutEffect(() => {
    callbacks.current.onValidityChange?.(valid);
    callbacks.current.onPendingChange?.(!valid);
  }, [valid]);

  useLayoutEffect(
    () => () => {
      callbacks.current.onValidityChange?.(true);
      callbacks.current.onPendingChange?.(false);
    },
    []
  );

  return (
    <div class="contract-effect-mapping">
      <label class="field">
        Action field
        <input
          required
          value={nameDraft}
          spellcheck={false}
          aria-invalid={Boolean(nameError)}
          onInput={(event) => {
            const next = event.currentTarget.value;

            setNameDraft(next);

            if (!effectFieldNameError(next, name, fieldNames)) onChange(next, value);
          }}
        />
        {nameError && <span class="field-error">{nameError}</span>}
      </label>
      <label class="field">
        Value comes from
        <Select
          value={mode}
          onChange={(event) =>
            onChange(
              name,
              event.currentTarget.value === 'field'
                ? (sources[0]?.value ?? '')
                : event.currentTarget.value === 'boolean'
                  ? false
                  : event.currentTarget.value === 'number'
                    ? 0
                    : event.currentTarget.value === 'null'
                      ? null
                      : ''
            )
          }
        >
          <option value="field" disabled={!sources.length && !reference}>
            Request field
          </option>
          <option value="text">Fixed text</option>
          <option value="number">Fixed number</option>
          <option value="boolean">Yes or no</option>
          <option value="null">No value</option>
          {mode === 'json' && <option value="json">Existing structured value</option>}
        </Select>
      </label>
      {reference ? (
        <label class="field">
          Request field
          <Select
            value={String(value)}
            onChange={(event) => onChange(name, event.currentTarget.value)}
            aria-invalid={Boolean(referenceError)}
          >
            {!sources.some((source) => source.value === value) && (
              <option value={String(value)}>{String(value)}</option>
            )}
            {sources.map((source) => (
              <option key={source.value} value={source.value}>
                {source.label}
              </option>
            ))}
          </Select>
          {referenceError && <span class="field-error">{referenceError}</span>}
        </label>
      ) : mode === 'boolean' ? (
        <label class="field">
          Value
          <Select value={String(value)} onChange={(event) => onChange(name, event.currentTarget.value === 'true')}>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </Select>
        </label>
      ) : mode === 'text' ? (
        <label class="field">
          Text
          <input
            value={String(literal)}
            onInput={(event) => {
              const text = event.currentTarget.value;

              onChange(name, text.startsWith('$') ? '$' + text : text);
            }}
          />
        </label>
      ) : mode === 'number' ? (
        <label class="field">
          Number
          <input
            inputMode="decimal"
            value={numberDraft}
            aria-invalid={Boolean(number.error)}
            onInput={(event) => {
              const next = event.currentTarget.value;

              setNumberDraft(next);

              const parsed = effectNumberValue(next);

              if (parsed.value !== null) {
                emittedNumber.current = parsed.value;
                onChange(name, parsed.value);
              }
            }}
          />
          {number.error && <span class="field-error">{number.error}</span>}
        </label>
      ) : mode === 'json' ? (
        <p class="field-note">This structured value is preserved. Edit it in Source.</p>
      ) : (
        <span class="field-note">No value</span>
      )}
      <button
        type="button"
        class="icon-button danger-text"
        aria-label={`Remove action field ${name}`}
        onClick={onRemove}
      >
        <Icon name="close" size={15} />
      </button>
    </div>
  );
}
