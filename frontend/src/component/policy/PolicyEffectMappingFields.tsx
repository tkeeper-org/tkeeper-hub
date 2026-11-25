import { useCallback, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { JsonObject } from '../../model/hub.ts';
import type { PolicyFormat } from '../../model/policy.ts';
import { parsePolicyDocument, policyObject } from '../../util/policy-document.ts';
import {
  policyEffectMappingIssues,
  policyEffectMappingSources,
  readPolicyEffectMappings,
  writePolicyEffectMappings
} from '../../util/policy-effect-mapping.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { EffectMapping } from './ContractFunctionFields.tsx';
import { Icon } from '../common/Icon.tsx';

export function PolicyEffectMappingFields({
  source,
  format,
  onChange,
  disabled,
  onValidityChange,
  onPendingChange,
  onDetailChange
}: {
  source: string;
  format: PolicyFormat;
  onChange: (source: string, format: PolicyFormat) => void;
  disabled?: boolean;
  onValidityChange?: (valid: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
  onDetailChange?: (detail: boolean) => void;
}) {
  const parsed = parsePolicyDocument(source, format).document;

  const [document, setDocument] = useState(parsed);
  const [selected, setSelected] = useState<number | null>(null);
  const [draft, setDraft] = useState<JsonObject | null>(null);

  const [error, setError] = useState('');
  const [invalidMappings, setInvalidMappings] = useState<number[]>([]);

  const mappingValidity = useCallback(
    (index: number, valid: boolean) =>
      setInvalidMappings((current) =>
        valid
          ? current.includes(index)
            ? current.filter((item) => item !== index)
            : current
          : current.includes(index)
            ? current
            : [...current, index]
      ),
    []
  );

  const emitted = useRef(source);

  let effects: JsonObject[] = [];
  let readError = '';

  try {
    if (document) effects = readPolicyEffectMappings(document);
  } catch (failure) {
    readError = (failure as Error).message;
  }

  const sourceIssues = document ? policyEffectMappingIssues(effects, document) : [];
  const pending = draft !== null;
  const issues = document && draft ? policyEffectMappingIssues([draft], document) : [];

  useUnsavedChanges(pending);

  useLayoutEffect(() => {
    if (source !== emitted.current) {
      setDocument(parsePolicyDocument(source, format).document);
      setSelected(null);
      setDraft(null);
      setError('');
    }
  }, [source, format]);

  useLayoutEffect(() => {
    onValidityChange?.(!readError && !sourceIssues.length && !pending);
    onPendingChange?.(pending);
    onDetailChange?.(pending);
  }, [readError, sourceIssues.length, pending, onValidityChange, onPendingChange, onDetailChange]);

  useLayoutEffect(
    () => () => {
      onValidityChange?.(true);
      onPendingChange?.(false);
      onDetailChange?.(false);
    },
    [onValidityChange, onPendingChange, onDetailChange]
  );

  if (!document) return null;

  const sources = policyEffectMappingSources(document);

  function emit(nextEffects: JsonObject[]) {
    if (!document) return;

    try {
      const next = writePolicyEffectMappings(document, nextEffects);
      const nextSource = JSON.stringify(next, null, 2) + '\n';

      emitted.current = nextSource;
      setDocument(next);
      setError('');
      onChange(nextSource, 'JSON');
      setDraft(null);
      setSelected(null);
    } catch (failure) {
      setError((failure as Error).message);
    }
  }

  if (draft) {
    const fields = policyObject(draft.fields);

    return (
      <fieldset class="policy-effect-mapping-editor" disabled={disabled}>
        <button
          type="button"
          class="text-button back-link"
          onClick={() => {
            setDraft(null);
            setSelected(null);
            setError('');
          }}
        >
          <Icon name="arrow" size={16} />
          Cancel action
        </button>
        <header class="section-heading">
          <h2>{selected === effects.length ? 'New action' : 'Edit action'}</h2>
          {selected !== null && selected < effects.length && (
            <button
              type="button"
              class="text-button danger-text"
              onClick={() => emit(effects.filter((_, index) => index !== selected))}
            >
              Remove action
            </button>
          )}
        </header>
        <label class="field">
          Action name
          <input
            required
            value={String(draft.type ?? '')}
            placeholder="office.purchase"
            onInput={(event) => {
              setDraft({ ...draft, type: event.currentTarget.value });
              setError('');
            }}
          />
          <span class="field-note">
            Choose a name that describes what the request does. It will appear in the effect selector in Rules.
          </span>
        </label>
        {Object.entries(fields).map(([name, value], index) => (
          <EffectMapping
            key={index}
            name={name}
            value={value}
            sources={sources}
            fieldNames={Object.keys(fields)}
            onValidityChange={(valid) => mappingValidity(index, valid)}
            onRemove={() => {
              const next = { ...fields };

              delete next[name];
              setDraft({ ...draft, fields: next });
            }}
            onChange={(nextName, nextValue) => {
              if (nextName !== name && nextName in fields) {
                setError('Another property already uses this name.');

                return;
              }

              setDraft({
                ...draft,
                fields: Object.fromEntries(
                  Object.entries(fields).map(([key, current]) =>
                    key === name ? [nextName, nextValue] : [key, current]
                  )
                )
              });
              setError('');
            }}
          />
        ))}
        <button
          type="button"
          class="text-button"
          onClick={() => {
            let index = 1;

            while (`field${index}` in fields) index++;

            setDraft({ ...draft, fields: { ...fields, [`field${index}`]: sources[0]?.value ?? '' } });
          }}
        >
          Add action property
        </button>
        {error && (
          <p class="field-error" role="alert">
            {error}
          </p>
        )}
        <div class="builder-step-actions">
          <button
            type="button"
            class="button primary"
            disabled={issues.length > 0 || invalidMappings.length > 0}
            onClick={() =>
              emit(
                selected === effects.length
                  ? [...effects, draft]
                  : effects.map((effect, index) => (index === selected ? draft : effect))
              )
            }
          >
            Done
            <Icon name="check" size={16} />
          </button>
          <button
            type="button"
            class="button"
            onClick={() => {
              setDraft(null);
              setSelected(null);
              setError('');
            }}
          >
            Cancel
          </button>
        </div>
        {issues.length > 0 && <p class="field-error">{issues[0]}</p>}
      </fieldset>
    );
  }

  return (
    <fieldset class="policy-effect-mapping-list parameter-section" disabled={disabled}>
      <header class="section-heading">
        <div>
          <h2>Actions described by this request</h2>
          <p>Optional. Map request fields to shared actions when several request types use the same rules.</p>
        </div>
        <button
          type="button"
          class="button"
          disabled={Boolean(readError)}
          onClick={() => {
            setSelected(effects.length);
            setDraft({ type: '', fields: {} });
          }}
        >
          Add action
          <Icon name="plus" size={15} />
        </button>
      </header>
      {readError ? (
        <p class="field-error">{readError}</p>
      ) : (
        effects.map((effect, index) => (
          <button
            type="button"
            class="policy-rule-overview-row"
            key={index}
            onClick={() => {
              setSelected(index);
              setDraft(structuredClone(effect));
              setError('');
            }}
          >
            <span>
              <strong>{String(effect.type || 'Unnamed action')}</strong>
              <span>{Object.keys(policyObject(effect.fields)).length} properties</span>
              {policyEffectMappingIssues([effect], document)[0] && (
                <span class="field-error">{policyEffectMappingIssues([effect], document)[0]}</span>
              )}
            </span>
            <Icon name="chevron" size={16} />
          </button>
        ))
      )}
    </fieldset>
  );
}
