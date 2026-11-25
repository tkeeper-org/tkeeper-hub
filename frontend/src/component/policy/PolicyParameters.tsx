import { Select } from '../common/Select.tsx';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { POLICY_NETWORK_OPTIONS } from '../../constant/policy-parameters.ts';
import type { PolicyParameter, PolicyParametersModel } from '../../model/policy-parameters.ts';
import type { PolicyFormat } from '../../model/policy.ts';
import { parsePolicyDocument } from '../../util/policy-document.ts';
import { readPolicyParameters, validatePolicyParameters, writePolicyParameters } from '../../util/policy-parameters.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';

export function PolicyParameters({
  source,
  format,
  onChange,
  disabled = false,
  onValidityChange,
  onPendingChange,
  onSource,
  section = 'all',
  identifierLocked = false
}: {
  source: string;
  format: PolicyFormat;
  onChange: (source: string, format: PolicyFormat) => void;
  disabled?: boolean;
  onValidityChange?: (valid: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
  onSource: () => void;
  section?: 'all' | 'identity' | 'request' | 'rules';
  identifierLocked?: boolean;
}) {
  const initial = useMemo(() => readSource(source, format), []);

  const [model, setModel] = useState(initial);
  const [pending, setPending] = useState(false);

  const emitted = useRef(source);

  const issues = model ? validatePolicyParameters(model) : [];
  const valid = model !== null && issues.length === 0;

  useUnsavedChanges(pending);

  useLayoutEffect(() => {
    if (source === emitted.current) return;

    setModel(readSource(source, format));
    setPending(false);
  }, [source, format]);

  useLayoutEffect(() => {
    onValidityChange?.(valid);
  }, [valid, onValidityChange]);

  useLayoutEffect(() => {
    onPendingChange?.(pending);
  }, [pending, onPendingChange]);

  useLayoutEffect(
    () => () => {
      onValidityChange?.(true);
      onPendingChange?.(false);
    },
    [onValidityChange, onPendingChange]
  );

  function change(next: PolicyParametersModel) {
    setModel(next);

    if (validatePolicyParameters(next).length) {
      setPending(true);

      return;
    }

    const nextSource = JSON.stringify(writePolicyParameters(next), null, 2) + '\n';

    emitted.current = nextSource;
    setPending(false);

    onChange(nextSource, 'JSON');
  }

  if (!model) {
    return (
      <section class="builder-unavailable">
        <h2>Edit authority source</h2>
        <button type="button" class="button" onClick={onSource}>
          Open Source
        </button>
      </section>
    );
  }

  const update = (id: string, value: string) =>
    change({
      ...model,
      parameters: model.parameters.map((parameter) => (parameter.id === id ? { ...parameter, value } : parameter))
    });

  const issueFor = (id: string) => issues.find((issue) => issue.id === id)?.message;

  const parameterField = (parameter: PolicyParameter) => {
    const issue = issueFor(parameter.id);
    const network = parameter.path.join('.') === 'config.network';

    return (
      <label class="field" key={parameter.id}>
        {parameter.label}
        {parameter.type === 'boolean' ? (
          <Select value={parameter.value} onChange={(event) => update(parameter.id, event.currentTarget.value)}>
            <option value="true">Yes</option>
            <option value="false">No</option>
          </Select>
        ) : parameter.type === 'text-list' ? (
          <textarea
            rows={Math.max(3, Math.min(7, parameter.value.split('\n').length + 1))}
            value={parameter.value}
            onInput={(event) => update(parameter.id, event.currentTarget.value)}
            spellcheck={false}
            aria-invalid={Boolean(issue)}
          />
        ) : network ? (
          <Select value={parameter.value} onChange={(event) => update(parameter.id, event.currentTarget.value)}>
            {!POLICY_NETWORK_OPTIONS.some((option) => option.value === parameter.value) && (
              <option value={parameter.value}>{parameter.value}</option>
            )}
            {POLICY_NETWORK_OPTIONS.map((option) => (
              <option value={option.value} key={option.value}>
                {option.label}
              </option>
            ))}
          </Select>
        ) : (
          <input
            value={parameter.value}
            inputMode={parameter.type === 'number' ? 'decimal' : undefined}
            onInput={(event) => update(parameter.id, event.currentTarget.value)}
            spellcheck={false}
            aria-invalid={Boolean(issue)}
          />
        )}
        <span class="parameter-help field-note">{parameter.help}</span>
        {issue && (
          <span class="field-error" role="alert">
            {issue}
          </span>
        )}
      </label>
    );
  };

  const sections = (['rules', 'request'] as const).filter((value) => section === 'all' || section === value);

  if (section === 'rules' && !model.parameters.some((parameter) => parameter.section === 'rules')) return null;
  if (
    section === 'request' &&
    !model.parameters.some(
      (parameter) =>
        parameter.section === 'request' &&
        !(parameter.path[0] === 'config' && ['contracts', 'merchants', 'methods'].includes(String(parameter.path[1])))
    )
  )
    return null;

  return (
    <div class="policy-parameters">
      <fieldset disabled={disabled}>
        {(section === 'all' || section === 'identity') && (
          <section class="parameter-section policy-identity-fields">
            <h2 class="sr-only">Authority details</h2>
            <div class="parameter-grid form-grid">
              {model.titleEditable && (
                <label class="field">
                  Name
                  <input
                    value={model.title}
                    placeholder="A name you recognize"
                    onInput={(event) => change({ ...model, title: event.currentTarget.value })}
                  />
                </label>
              )}
              <label class="field">
                Identifier<span class="sr-only"> (required)</span>
                <input
                  required
                  value={model.id}
                  readOnly={identifierLocked}
                  onInput={(event) => change({ ...model, id: event.currentTarget.value })}
                  aria-invalid={Boolean(issueFor('id'))}
                />
                <span class="field-note">
                  {identifierLocked
                    ? 'The identifier is fixed after the first save and stays the same across versions.'
                    : 'The stable name used when assigning this authority to a key.'}
                </span>
                {issueFor('id') && (
                  <span class="field-error" role="alert">
                    {issueFor('id')}
                  </span>
                )}
              </label>
              <label class="field">
                Version label<span class="sr-only"> (required)</span>
                <input
                  required
                  value={model.version}
                  onInput={(event) => change({ ...model, version: event.currentTarget.value })}
                  aria-invalid={Boolean(issueFor('version'))}
                />
                <span class="field-note">Choose a unique label for each publication.</span>
                {issueFor('version') && (
                  <span class="field-error" role="alert">
                    {issueFor('version')}
                  </span>
                )}
              </label>
            </div>
          </section>
        )}
        {sections.map((group) => {
          const fields = model.parameters.filter(
            (parameter) =>
              parameter.section === group &&
              !(
                parameter.path[0] === 'config' &&
                ['contracts', 'merchants', 'methods'].includes(String(parameter.path[1]))
              )
          );

          return (
            fields.length > 0 && (
              <section class="parameter-section" key={group}>
                <h2>{group === 'rules' ? 'Recipients and limits' : 'Request settings'}</h2>
                {group === 'rules' && <p class="field-note">These named values are used by the conditions below.</p>}
                <div class="parameter-grid form-grid">{fields.map(parameterField)}</div>
              </section>
            )
          );
        })}
        {section === 'rules' && model.preserved.length > 0 && (
          <p class="field-note">Additional values remain in Source: {model.preserved.join(', ')}.</p>
        )}
      </fieldset>
    </div>
  );
}

function readSource(source: string, format: PolicyFormat): PolicyParametersModel | null {
  const document = parsePolicyDocument(source, format).document;

  return document ? readPolicyParameters(document) : null;
}
