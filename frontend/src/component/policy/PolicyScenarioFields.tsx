import { useId, useState } from 'preact/hooks';
import type { ScenarioFieldType, ScenarioRecord, ScenarioValue } from '../../model/policy-simulation.ts';
import { edictLabel } from '../../util/edict-explain.ts';
import { initialValue, scenarioScalarError } from '../../util/policy-simulation.ts';
import { Icon } from '../common/Icon.tsx';
import { Select } from '../common/Select.tsx';

export function PolicyScenarioFields({
  fields,
  values,
  onChange,
  sample = false
}: {
  fields: Record<string, ScenarioFieldType>;
  values: ScenarioRecord;
  onChange: (values: ScenarioRecord) => void;
  sample?: boolean;
}) {
  const entries = Object.entries(fields);

  if (!entries.length) return null;

  const content = fields.content;

  if (sample && entries.length === 1 && content?.kind === 'Record') {
    return (
      <PolicyScenarioFields
        fields={content.fields ?? {}}
        values={(values.content as ScenarioRecord | undefined) ?? {}}
        sample
        onChange={(next) => onChange({ ...values, content: next })}
      />
    );
  }

  return (
    <div class="scenario-fields">
      {entries.map(([name, type]) => (
        <ScenarioField
          key={name}
          label={type.label ?? edictLabel(name)}
          type={type}
          value={Object.hasOwn(values, name) ? values[name] : undefined}
          sample={sample}
          onChange={(value) => onChange({ ...values, [name]: value })}
        />
      ))}
    </div>
  );
}

interface FieldProps {
  type: ScenarioFieldType;
  label: string;
  value: ScenarioValue;
  sample: boolean;
  onChange: (value: ScenarioValue) => void;
}

function ScenarioField(props: FieldProps) {
  const { type, label, value, sample, onChange } = props;

  if (type.literal !== undefined || type.kind === 'Null') return null;
  if (type.kind === 'Boolean') {
    return (
      <label class="scenario-check">
        <input
          type="checkbox"
          checked={value === undefined ? type.defaultSource === 'true' : value === true}
          onChange={(event) => onChange(event.currentTarget.checked)}
        />
        {label}
      </label>
    );
  }
  if (type.inlineOptional && type.element) {
    return <ScalarField {...props} type={type.element} optional />;
  }
  if (type.choices) {
    return (
      <label class="field">
        {label}
        <Select value={String(value ?? '')} onChange={(event) => onChange(event.currentTarget.value)}>
          {type.choices.map((choice) => <option key={choice.value} value={choice.value}>{choice.label}</option>)}
        </Select>
      </label>
    );
  }
  if (type.kind === 'Optional' || (!sample && type.defaultSource !== undefined)) return <OptionalField {...props} />;
  if (type.kind === 'Record') {
    if (!Object.keys(type.fields ?? {}).length) return null;

    return (
      <fieldset class="scenario-group">
        <legend>{label}</legend>
        <PolicyScenarioFields fields={type.fields!} values={value as ScenarioRecord} sample={sample} onChange={onChange} />
      </fieldset>
    );
  }
  if (type.kind === 'List' || type.kind === 'Map') return <ScenarioCollection {...props} />;

  return <ScalarField {...props} />;
}

function ScalarField({ type, label, value, onChange, optional = false }: FieldProps & { optional?: boolean }) {
  const id = useId();
  const [visited, setVisited] = useState(false);
  const numeric = type.kind === 'Integer' || type.kind === 'Number';
  const error = visited && (value !== undefined || !optional) ? scenarioScalarError(type, value, label) : '';
  const input = {
    id,
    value: typeof value === 'string' ? value : '',
    'aria-invalid': error ? true : undefined,
    'aria-describedby': error ? `${id}-error` : undefined,
    onBlur: () => setVisited(true),
    onInput: (event: { currentTarget: HTMLInputElement }) => {
      const input = event.currentTarget.value;
      onChange(optional && !input ? undefined : input);
    }
  };

  return (
    <div class="scenario-field">
      <label class="field" for={id}>
        {label}
        {type.kind === 'Time' ? (
          <input {...input} type="datetime-local" />
        ) : (
          <input
            {...input}
            type="text"
            inputMode={numeric ? 'decimal' : undefined}
            placeholder={type.kind === 'Bytes' ? 'Hexadecimal' : type.kind === 'Duration' ? 'PT1H' : undefined}
            autoComplete="off"
            spellcheck={false}
          />
        )}
      </label>
      {error && <span class="field-error" id={`${id}-error`}>{error}</span>}
    </div>
  );
}

function OptionalField({ type, label, value, sample, onChange }: FieldProps) {
  const optional = type.kind === 'Optional';
  const defaulted = type.defaultSource !== undefined;
  const item = optional ? type.element! : { ...type, defaultSource: undefined };

  return (
    <div class="scenario-optional">
      <label class="field">
        {label}
        <Select
          aria-label={label}
          value={value === undefined ? 'unset' : value === null ? 'none' : 'set'}
          onChange={(event) => {
            const choice = event.currentTarget.value;
            onChange(choice === 'set' ? (initialValue(item, sample) ?? '') : choice === 'none' ? null : undefined);
          }}
        >
          <option value="unset">{defaulted ? 'Use policy default' : 'None'}</option>
          {optional && defaulted && <option value="none">None</option>}
          <option value="set">Set value</option>
        </Select>
      </label>
      {value != null && <ScenarioField type={item} label="Value" sample={sample} value={value} onChange={onChange} />}
    </div>
  );
}

function ScenarioCollection({ type, label, value, sample, onChange }: FieldProps) {
  const entries = Array.isArray(value) ? value : [];
  const map = type.kind === 'Map';
  const element = type.element!;
  const recordRows = element.kind === 'Record' && !map;
  const edit = (index: number, value: ScenarioValue) => onChange(entries.map((item, i) => i === index ? value : item));
  const add = () => {
    const item = initialValue(element, sample || Boolean(type.itemLabel));
    onChange([...entries, map ? ['', item] : item]);
  };

  return (
    <fieldset class="scenario-group" aria-label={type.hideLegend ? label : undefined}>
      {!type.hideLegend && <legend>{label}</legend>}
      {entries.map((entry, index) => {
        const pair = map ? (entry as ScenarioValue[]) : null;
        const itemLabel = `${type.itemLabel ?? label} ${index + 1}`;

        return (
          <div class="scenario-list-item" key={index} role={recordRows ? 'group' : undefined} aria-label={recordRows ? itemLabel : undefined}>
            <div class="scenario-list-fields">
              {pair && (
                <label class="field">
                  Name
                  <input value={String(pair[0] ?? '')} onInput={(event) => edit(index, [event.currentTarget.value, pair[1]])} />
                </label>
              )}
              {recordRows ? (
                <PolicyScenarioFields
                  fields={element.fields ?? {}}
                  values={entry as ScenarioRecord}
                  sample={sample || Boolean(type.itemLabel)}
                  onChange={(next) => edit(index, next)}
                />
              ) : <ScenarioField
                type={element}
                label={itemLabel}
                value={pair ? pair[1] : entry}
                sample={sample}
                onChange={(next) => edit(index, pair ? [pair[0], next] : next)}
              />}
            </div>
            {entries.length > Number(type.minimum ?? 0) && (
              <button type="button" class="button icon-button" aria-label={`Remove ${itemLabel}`} onClick={() => onChange(entries.filter((_, i) => i !== index))}>
                <Icon name="close" size={16} />
              </button>
            )}
          </div>
        );
      })}
      <button type="button" class="button" onClick={add} disabled={entries.length >= Number(type.maximum ?? Infinity)}>
        <Icon name="plus" size={16} />
        {map ? 'Add entry' : `Add ${type.itemLabel ?? 'item'}`}
      </button>
    </fieldset>
  );
}
