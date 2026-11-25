import type { PolicyEffectType } from '../../model/policy-function-form.ts';
import type { PolicyValueChoice } from '../../model/policy-rule-builder.ts';
import { policyNumericEffectFields } from '../../util/policy-function-form.ts';
import { Select } from '../common/Select.tsx';

export function EffectTypeField({
  label,
  value,
  effects,
  currentEffect,
  numeric,
  onChange
}: {
  label: string;
  value: string;
  effects: PolicyEffectType[];
  currentEffect?: PolicyEffectType;
  numeric: boolean;
  onChange: (value: PolicyValueChoice) => void;
}) {
  return (
    <label class="field">
      {label}
      <Select value={value} onChange={(event) => onChange({ mode: 'literal', value: event.currentTarget.value })}>
        <option value="" disabled>
          Choose an effect
        </option>
        {effects.map((effect) => (
          <option value={effect.type} title={effect.unit} key={effect.type}>
            {effect.label}
          </option>
        ))}
        {value && !effects.some((effect) => effect.type === value) && (
          <option value={value}>{value} (from source)</option>
        )}
      </Select>
      {!effects.length && (
        <span class="field-note">
          {numeric
            ? 'No configured effect has a whole-number amount or property. Choose a request field or another calculation.'
            : 'Add an effect mapping in Request settings or choose a request field.'}
        </span>
      )}
      {currentEffect?.unit && <span class="field-note">Amounts use {currentEffect.unit.toLowerCase()}.</span>}
    </label>
  );
}

export function EffectTypesField({
  label,
  value,
  effects,
  onChange
}: {
  label: string;
  value: PolicyValueChoice;
  effects: PolicyEffectType[];
  onChange: (value: PolicyValueChoice) => void;
}) {
  const selected = value.value.split('\n');
  const unconfigured = selected.filter((type) => type && !effects.some((effect) => effect.type === type));

  function toggle(type: string, checked: boolean) {
    const types = checked ? [...selected.filter(Boolean), type] : selected.filter((item) => item !== type);

    onChange({ mode: 'literal', value: types.join('\n') });
  }

  return (
    <fieldset class="policy-function-choice-list">
      <legend>{label}</legend>
      {effects.map((effect) => (
        <label class="checkbox-field" key={effect.type}>
          <input
            type="checkbox"
            checked={selected.includes(effect.type)}
            onChange={(event) => toggle(effect.type, event.currentTarget.checked)}
          />
          <span>
            {effect.label}
            {effect.unit && <small>{effect.unit}</small>}
          </span>
        </label>
      ))}
      {unconfigured.map((type) => (
        <label class="checkbox-field" key={type}>
          <input
            type="checkbox"
            checked
            onChange={() => onChange({ ...value, value: selected.filter((item) => item !== type).join('\n') })}
          />
          {type} (from source)
        </label>
      ))}
      {!effects.length && <p class="field-note">No effect mappings are configured.</p>}
    </fieldset>
  );
}

export function EffectPropertyField({
  value,
  effect,
  numeric,
  onChange
}: {
  value: string;
  effect?: PolicyEffectType;
  numeric: boolean;
  onChange: (value: PolicyValueChoice) => void;
}) {
  const properties = numeric ? policyNumericEffectFields(effect) : (effect?.fields ?? []);

  return (
    <label class="field">
      {numeric ? 'Whole-number property to total' : 'Property to collect'}
      <Select value={value} onChange={(event) => onChange({ mode: 'literal', value: event.currentTarget.value })}>
        <option value="" disabled>
          Choose a property
        </option>
        {properties.map((property) => (
          <option value={property.name} key={property.name}>
            {property.label}
          </option>
        ))}
        {value && !properties.some((property) => property.name === value) && (
          <option value={value}>{value} (from source)</option>
        )}
      </Select>
    </label>
  );
}
