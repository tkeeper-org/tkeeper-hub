import { Select } from '../common/Select.tsx';
import { useContext, useRef, useState } from 'preact/hooks';
import {
  BUILDER_CEL_TYPES,
  BUILDER_FIELD_NAME,
  BUILDER_OPERATORS,
  BUILDER_RESERVED_NAMES
} from '../../constant/policy-builder.ts';
import type {
  PolicyConditionChoice,
  PolicyFunctionArgumentsProps,
  PolicyValueChoice,
  PolicyValueField,
  PolicyValueProps
} from '../../model/policy-rule-builder.ts';
import type { VerdictFunction, VerdictValueType } from '../../model/verdict-catalog.ts';
import {
  POLICY_COMMON_CURRENCIES,
  POLICY_COMMON_TIMEZONES,
  POLICY_DELEGATION_CONSTRAINTS,
  POLICY_DIGEST_ALGORITHMS,
  POLICY_LITERAL_TYPES
} from '../../constant/policy-function-form.ts';
import { POLICY_CURRENCY_DIGITS } from '../../constant/policy-currency.ts';
import { policyLabel } from '../../util/policy-document.ts';
import {
  defaultPolicyValue,
  policyBuilderFields,
  policyConditionExpression,
  policyValueTypesMatch,
  readPolicyConditionChoice
} from '../../util/policy-rule-builder.ts';
import {
  policyCollectionItemFields,
  policyEffectTypes,
  policyFunctionDefault,
  policyFieldAllowed,
  policyFunctionEffectTypes,
  policyFunctionForm,
  policyIdentityFields,
  policyNumericEffectFields,
  policyPaymentAmountError,
  renamePolicyBinding
} from '../../util/policy-function-form.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { ValueEditorContext, FunctionDocumentContext } from './PolicyValueContext.ts';
import { PolicyDateValue } from './PolicyDateValue.tsx';
import { EffectPropertyField, EffectTypeField, EffectTypesField } from './PolicyEffectArgument.tsx';

export function ValueInput({
  label,
  value,
  expected,
  fields,
  functions,
  onChange,
  depth = 0,
  expanded = false,
  placeholder,
  allowedTypes,
  allowedListItems
}: {
  label: string;
  value: PolicyValueChoice;
  expected: VerdictValueType;
  fields: ReturnType<typeof policyBuilderFields>;
  functions: VerdictFunction[];
  onChange: (value: PolicyValueChoice) => void;
  depth?: number;
  expanded?: boolean;
  placeholder?: string;
  allowedTypes?: VerdictValueType[];
  allowedListItems?: VerdictValueType[];
}) {
  const editValue = useContext(ValueEditorContext);
  const document = useContext(FunctionDocumentContext);

  const matchingFields = fields.filter((field) => policyFieldAllowed(field, expected, allowedTypes, allowedListItems));

  const matchingFunctions = functions.filter(
    (item) => policyValueTypesMatch(expected, item.returns) && (!allowedTypes || allowedTypes.includes(item.returns))
  );

  const literalType = expected === 'any' ? (value.literalType ?? 'string') : expected;
  const advanced = value.mode === 'function' || (value.mode === 'literal' && literalType === 'object');
  const canEditAdvancedValue = advanced && !expanded && editValue;

  if (canEditAdvancedValue) {
    const description = value.mode === 'function'
      ? (functions.find((item) => item.id === value.functionId)?.label ?? 'Choose a calculation')
      : `${value.entries?.length ?? 0} matching properties`;

    return (
      <div class="policy-value-summary">
        <span>{label}</span>
        <strong>{description}</strong>
        <button
          type="button"
          class="text-button"
          onClick={() => editValue({ label, value, expected, depth, allowedTypes, allowedListItems, onSave: onChange })}
        >
          Configure {label.toLowerCase()}
          <Icon name="chevron" size={15} />
        </button>
      </div>
    );
  }

  function renderControl() {
    switch (value.mode) {
      case 'field':
        return renderField();
      case 'function':
        return renderCalculation();
      case 'expression':
        return renderExpression();
    }

    switch (literalType) {
      case 'object':
        return renderObject();
      case 'list':
        return value.itemType ? renderTypedList() : renderTextList();
      case 'bool':
        return renderBoolean();
      case 'type':
        return renderType();
      case 'time':
        return renderTime();
      default:
        return renderScalar();
    }
  }

  function renderField() {
    const description = fields.find((field) => field.path === value.value)?.description;

    return (
      <label class="field">
        {label}
        <Select
          aria-label={`${label} field`}
          value={value.value}
          onChange={(event) => onChange({ ...value, value: event.currentTarget.value })}
        >
          <option value="" disabled>
            Choose a field
          </option>
          {matchingFields.map((field) => (
            <option value={field.path} key={field.path}>
              {field.label}
            </option>
          ))}
        </Select>
        {description && <span class="field-note">{description}</span>}
      </label>
    );
  }

  function renderCalculation() {
    return (
      <>
        <label class="field">
          Calculation
          <Select
            value={value.functionId ?? ''}
            onChange={(event) => {
              const selected = functions.find((item) => item.id === event.currentTarget.value)!;

              onChange(policyFunctionDefault(selected, document, fields));
            }}
          >
            <option value="" disabled>
              Choose a calculation
            </option>
            {[...new Set(matchingFunctions.map((item) => item.category))].map((category) => (
              <optgroup label={category} key={category}>
                {matchingFunctions
                  .filter((item) => item.category === category)
                  .map((item) => (
                    <option value={item.id} title={item.description} key={item.id}>
                      {item.label}
                    </option>
                  ))}
              </optgroup>
            ))}
          </Select>
        </label>
        {value.functionId && (
          <FunctionArguments
            value={value}
            fields={fields}
            functions={functions}
            depth={depth + 1}
            onChange={onChange}
          />
        )}
      </>
    );
  }

  function renderExpression() {
    return (
      <label class="field">
        {label} expression
        <textarea
          class="editor"
          rows={2}
          value={value.value}
          spellcheck={false}
          onInput={(event) => onChange({ ...value, value: event.currentTarget.value })}
        />
      </label>
    );
  }

  function renderObject() {
    return (
      <div class="policy-match-fields">
        <p class="field-note">Match these named properties. Text values match exactly.</p>
        {(value.entries ?? []).map((entry, index) => (
          <div class="policy-match-field" key={index}>
            <label class="field">
              Property name
              <input
                value={entry.key}
                onInput={(event) =>
                  onChange({
                    ...value,
                    entries: value.entries!.map((item, itemIndex) =>
                      itemIndex === index ? { ...item, key: event.currentTarget.value } : item
                    )
                  })
                }
              />
            </label>
            <ValueInput
              label={`Property ${index + 1} value`}
              value={entry.value}
              expected="any"
              fields={fields}
              functions={functions}
              depth={depth + 1}
              onChange={(next) =>
                onChange({
                  ...value,
                  entries: value.entries!.map((item, itemIndex) =>
                    itemIndex === index ? { ...item, value: next } : item
                  )
                })
              }
            />
            <button
              type="button"
              class="text-button danger-text"
              onClick={() =>
                onChange({ ...value, entries: value.entries!.filter((_, itemIndex) => itemIndex !== index) })
              }
            >
              Remove property
            </button>
          </div>
        ))}
        <button
          type="button"
          class="text-button"
          onClick={() =>
            onChange({ ...value, entries: [...(value.entries ?? []), { key: '', value: defaultPolicyValue() }] })
          }
        >
          Add matching property
        </button>
      </div>
    );
  }

  function renderTypedList() {
    return (
      <div class="policy-typed-list">
        <span>{label}</span>
        {(value.items ?? []).map((item, index) => (
          <div class="policy-list-item" key={index}>
            <ValueInput
              label={`Item ${index + 1}`}
              expected={value.itemType!}
              value={item}
              fields={fields}
              functions={functions}
              depth={depth + 1}
              onChange={(next) =>
                onChange({
                  ...value,
                  items: value.items!.map((candidate, candidateIndex) => (candidateIndex === index ? next : candidate))
                })
              }
            />
            <button
              type="button"
              class="text-button danger-text"
              onClick={() => onChange({ ...value, items: value.items!.filter((_, itemIndex) => itemIndex !== index) })}
            >
              Remove item
            </button>
          </div>
        ))}
        <button
          type="button"
          class="text-button"
          onClick={() => onChange({ ...value, items: [...(value.items ?? []), defaultPolicyValue(value.itemType!)] })}
        >
          Add item
        </button>
      </div>
    );
  }

  function renderTextList() {
    return (
      <label class="field">
        {label} list
        <textarea
          rows={4}
          value={value.value}
          onInput={(event) => onChange({ ...value, value: event.currentTarget.value })}
        />
        <span class="field-note">One text value per line. An empty list contains no values.</span>
      </label>
    );
  }

  function renderBoolean() {
    return (
      <label class="field">
        {label} value
        <Select value={value.value} onChange={(event) => onChange({ ...value, value: event.currentTarget.value })}>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </Select>
      </label>
    );
  }

  function renderType() {
    return (
      <label class="field">
        {label}
        <Select value={value.value} onChange={(event) => onChange({ ...value, value: event.currentTarget.value })}>
          <option value="" disabled>
            Choose a value type
          </option>
          {[...BUILDER_CEL_TYPES].map((type) => (
            <option value={type} key={type}>
              {
                (
                  {
                    bool: 'Yes or no',
                    bytes: 'Binary data',
                    double: 'Floating-point number',
                    duration: 'Duration',
                    int: 'Whole number',
                    list: 'List',
                    map: 'Group of fields',
                    null_type: 'Null',
                    string: 'Text',
                    timestamp: 'Date and time',
                    uint: 'Unsigned whole number',
                    type: 'Value type'
                  } as Record<string, string>
                )[type]
              }
            </option>
          ))}
        </Select>
      </label>
    );
  }

  function renderTime() {
    return <PolicyDateValue label={label} value={value} onChange={onChange} />;
  }

  function renderScalar() {
    return (
      <label class="field">
        {label}
        <input
          value={value.value}
          inputMode={
            ['decimal', 'double'].includes(literalType)
              ? 'decimal'
              : ['int', 'bigint', 'uint'].includes(literalType)
                ? 'numeric'
                : 'text'
          }
          onInput={(event) => onChange({ ...value, value: event.currentTarget.value })}
          placeholder={
            placeholder ?? (literalType === 'decimal' ? '100.00' : literalType === 'duration' ? '3600s' : undefined)
          }
        />
        <span class="field-note">
          {['decimal', 'bigint'].includes(literalType)
            ? 'Every digit is kept. No rounding.'
            : literalType === 'bytes'
              ? 'Binary data encoded as Base64.'
              : literalType === 'duration'
                ? 'Seconds, such as 90s or 1.5s.'
                : undefined}
        </span>
      </label>
    );
  }

  return (
    <div class="policy-value-input">
      {value.mode === 'literal' && expected === 'any' && (
        <label class="field">
          Kind of value
          <Select
            aria-label={`${label} value type`}
            value={literalType}
            onChange={(event) =>
              onChange({
                ...value,
                literalType: event.currentTarget.value as VerdictValueType,
                value: event.currentTarget.value === 'bool' ? 'true' : '',
                entries: undefined,
                itemType: event.currentTarget.value === 'list' && allowedListItems ? allowedListItems[0] : undefined,
                items: event.currentTarget.value === 'list' && allowedListItems ? [] : undefined
              })
            }
          >
            {POLICY_LITERAL_TYPES.filter((type) => !allowedTypes || allowedTypes.includes(type.value)).map((type) => (
              <option value={type.value} key={type.value}>
                {type.label}
              </option>
            ))}
          </Select>
        </label>
      )}
      {renderControl()}
      <details class="policy-value-options">
        <summary>{value.mode === 'literal' ? 'Use a field or calculation' : 'Use another kind of value'}</summary>
        <label class="field">
          Value source
          <Select
            aria-label={`${label} source`}
            value={value.mode}
            onChange={(event) =>
              onChange({
                ...defaultPolicyValue(expected, value.itemType),
                mode: event.currentTarget.value as PolicyValueChoice['mode'],
                value:
                  event.currentTarget.value === 'field'
                    ? (matchingFields[0]?.path ?? '')
                    : expected === 'bool'
                      ? 'true'
                      : ''
              })
            }
          >
            <option value="literal">A fixed value</option>
            <option value="field">Request field or policy constant</option>
            {depth < 4 && <option value="function">A calculated value</option>}
            <option value="expression">An expression</option>
          </Select>
        </label>
      </details>
    </div>
  );
}

export function FunctionArguments({
  value,
  fields,
  functions,
  onChange,
  depth,
  document: providedDocument
}: PolicyFunctionArgumentsProps) {
  const contextDocument = useContext(FunctionDocumentContext);
  const document = providedDocument ?? contextDocument;

  const [showEffectsList, setShowEffectsList] = useState(false);

  const validBinding = useRef('item');

  const selected = functions.find((item) => item.id === value.functionId);

  if (!selected) return null;

  const form = policyFunctionForm(selected);
  const effects = policyFunctionEffectTypes(selected, document);
  const effectType = effects.find((effect) => effect.type === value.arguments?.[1]?.value);

  const args = selected.arguments.map(
    (argument, index) => value.arguments?.[index] ?? defaultPolicyValue(argument.type, argument.items)
  );
  const bindingName = args[0]?.value ?? '';
  const bindingValid = BUILDER_FIELD_NAME.test(bindingName) && !BUILDER_RESERVED_NAMES.has(bindingName);

  if (form.family === 'collection-rule' && bindingValid) validBinding.current = bindingName;

  function changeArgument(index: number, next: PolicyValueChoice) {
    const renamesBinding = form.family === 'collection-rule' && index === 0;
    const nextArgs = args.map((argument, itemIndex) => {
      if (itemIndex === index) return next;

      if (!renamesBinding) return argument;

      const renamed = renamePolicyBinding(argument.value, validBinding.current, next.value);

      return { ...argument, value: renamed };
    });

    const effectTypeChanged = form.family === 'effects' && index === 1 && args[1]?.value !== next.value;

    if (effectTypeChanged) {
      const widget = form.arguments[2]?.widget;

      if (widget === 'effect-criteria') nextArgs[2] = { mode: 'literal', value: '', entries: [] };

      if (widget === 'effect-field') {
        const effect = effects.find((effect) => effect.type === next.value);
        const properties = selected!.name === 'effect.sum' ? policyNumericEffectFields(effect) : (effect?.fields ?? []);

        nextArgs[2] = {
          mode: 'literal',
          value: properties.find((field) => field.name === 'amount')?.name ?? properties[0]?.name ?? ''
        };
      }
    }

    onChange({ ...value, arguments: nextArgs });
  }

  const binding = bindingValid ? bindingName : validBinding.current;
  const itemFields = policyCollectionItemFields(document, value.receiver, fields, binding);

  return (
    <div class={`policy-function-arguments policy-function-${form.family}`}>
      <p class="field-note">{selected.description}</p>
      {selected.receiver === 'value' && (
        <ValueInput
          label={form.receiverLabel ?? 'Value'}
          expected={selected.receiverType ?? 'any'}
          allowedTypes={selected.receiverType && selected.receiverType !== 'any' ? [selected.receiverType] : undefined}
          value={value.receiver ?? { mode: 'field', value: '' }}
          fields={fields}
          functions={functions}
          depth={depth}
          onChange={(receiver) => onChange({ ...value, receiver })}
        />
      )}
      <div
        class={
          form.family === 'payments' && form.arguments.some((arg) => arg.widget === 'currency')
            ? 'form-grid policy-payment-amount'
            : 'policy-function-fields'
        }
      >
        {form.arguments.map((argument, index) => {
          const current = args[index];

          const update = (next: PolicyValueChoice) => changeArgument(index, next);

          const common = { value: current, fields, functions, depth, onChange: update };
          const implicitEffectList =
            form.family === 'effects' &&
            index === 0 &&
            current.mode === 'field' &&
            current.value === 'effects' &&
            !showEffectsList;

          if (implicitEffectList) return null;
          if (argument.widget === 'effect-type') {
            return (
              <EffectTypeField
                key={index}
                label={argument.label}
                value={current.value}
                effects={effects}
                currentEffect={effectType}
                numeric={selected.name === 'effect.amount' || selected.name === 'effect.sum'}
                onChange={update}
              />
            );
          }
          if (argument.widget === 'constraints')
            return (
              <fieldset class="policy-function-choice-list" key={index}>
                <legend>{argument.label}</legend>
                {POLICY_DELEGATION_CONSTRAINTS.map((constraint) => (
                  <label class="checkbox-field" key={constraint.value}>
                    <input
                      type="checkbox"
                      checked={current.value.split('\n').includes(constraint.value)}
                      onChange={(event) =>
                        update({
                          mode: 'literal',
                          value: event.currentTarget.checked
                            ? [...current.value.split('\n').filter(Boolean), constraint.value].join('\n')
                            : current.value
                                .split('\n')
                                .filter((type) => type !== constraint.value)
                                .join('\n')
                        })
                      }
                    />
                    {constraint.label}
                  </label>
                ))}
              </fieldset>
            );
          if (argument.widget === 'effect-types') {
            return <EffectTypesField key={index} label={argument.label} value={current} effects={effects} onChange={update} />;
          }

          if (argument.widget === 'effect-field') {
            return (
              <EffectPropertyField
                key={index}
                value={current.value}
                effect={effectType}
                numeric={selected.name === 'effect.sum'}
                onChange={update}
              />
            );
          }

          if (argument.widget === 'effect-criteria')
            return <EffectCriteria key={index} {...common} effectType={effectType} />;

          if (argument.widget === 'identity' || argument.widget === 'identities') {
            const identities = policyIdentityFields(fields, argument.group!);

            if (argument.widget === 'identity')
              return (
                <label class="field" key={index}>
                  {argument.label}
                  <Select
                    value={current.mode === 'field' ? current.value : ''}
                    onChange={(event) => update({ mode: 'field', value: event.currentTarget.value })}
                  >
                    <option value="" disabled>
                      Choose {argument.group === 'methods' ? 'a payment method' : 'a merchant'}
                    </option>
                    {identities.map((identity) => (
                      <option value={identity.path} key={identity.path}>
                        {identity.label.split(' · ')[0]}
                      </option>
                    ))}
                  </Select>
                  {current.mode !== 'field' && (
                    <span class="field-note">
                      This expression contains a custom identity. Choose a configured identity to replace it.
                    </span>
                  )}
                </label>
              );

            return (
              <fieldset class="policy-function-choice-list" key={index}>
                <legend>{argument.label}</legend>
                {identities.map((identity) => (
                  <label class="checkbox-field" key={identity.path}>
                    <input
                      type="checkbox"
                      checked={
                        current.items?.some((item) => item.mode === 'field' && item.value === identity.path) ?? false
                      }
                      onChange={(event) =>
                        update({
                          mode: 'literal',
                          value: '',
                          itemType: 'object',
                          items: event.currentTarget.checked
                            ? [...(current.items ?? []), { mode: 'field', value: identity.path }]
                            : (current.items ?? []).filter((item) => item.value !== identity.path)
                        })
                      }
                    />
                    {identity.label.split(' · ')[0]}
                  </label>
                ))}
                {!identities.length && (
                  <p class="field-note">
                    Add {argument.group === 'methods' ? 'payment methods' : 'merchants'} in Request settings.
                  </p>
                )}
              </fieldset>
            );
          }

          if (argument.widget === 'currency' || argument.widget === 'algorithm' || argument.widget === 'timezone') {
            return <KnownValue key={index} label={argument.label} widget={argument.widget} {...common} />;
          }
          if (argument.widget === 'presence')
            return (
              <label class="field" key={index}>
                {argument.label}
                <Select
                  value={current.value}
                  onChange={(event) => update({ mode: 'expression', value: event.currentTarget.value })}
                >
                  <option value="" disabled>
                    Choose a field
                  </option>
                  {fields
                    .filter((field) => field.path.includes('.') || field.path.includes('['))
                    .map((field) => (
                      <option value={field.path} key={field.path}>
                        {field.label}
                      </option>
                    ))}
                </Select>
                <span class="field-note">A present field can still contain an empty or null value.</span>
              </label>
            );
          if (argument.widget === 'binding')
            return (
              <label class="field policy-item-binding" key={index}>
                {argument.label}
                <input
                  value={current.value}
                  onInput={(event) => update({ mode: 'expression', value: event.currentTarget.value })}
                  placeholder="item"
                  aria-invalid={!bindingValid}
                />
                {!bindingValid && <span class="field-error">Use one name, such as item.</span>}
              </label>
            );
          if (argument.widget === 'predicate')
            return (
              <CollectionPredicate
                key={`${selected.id}-${index}-${value.receiver?.value}-${binding}`}
                value={current}
                fields={itemFields}
                availableFields={fields}
                functions={functions}
                onChange={update}
                depth={depth}
              />
            );
          if (argument.widget === 'projection')
            return (
              <label class="field" key={index}>
                {argument.label}
                <Select
                  value={current.value}
                  onChange={(event) => update({ mode: 'expression', value: event.currentTarget.value })}
                >
                  <option value="" disabled>
                    Choose an entry value
                  </option>
                  {itemFields.map((field) => (
                    <option value={field.path} key={field.path}>
                      {field.label}
                    </option>
                  ))}
                  {current.value && !itemFields.some((field) => field.path === current.value) && (
                    <option value={current.value}>{current.value} (from source)</option>
                  )}
                </Select>
                <details class="policy-expression-alternative">
                  <summary>Use an expression</summary>
                  <textarea
                    class="editor"
                    rows={2}
                    value={current.value}
                    onInput={(event) => update({ mode: 'expression', value: event.currentTarget.value })}
                  />
                </details>
              </label>
            );

          const listType =
            form.family === 'lists'
              ? fields.find((field) => args[0]?.mode === 'field' && field.path === args[0].value)?.items
              : undefined;

          if (argument.widget !== 'value') {
            const unavailable: never = argument.widget;

            throw new Error(`Unreviewed function control: ${unavailable}`);
          }

          const expected =
            argument.type === 'decimal' && selected.arguments[index].type === 'string'
              ? 'string'
              : form.family === 'lists' && index > 0 && argument.type === 'any' && listType
                ? listType
                : argument.type;
          const typedValue =
            form.family === 'lists' &&
            index > 0 &&
            argument.type === 'list' &&
            listType &&
            listType !== 'string' &&
            current.mode === 'literal' &&
            !current.value &&
            !current.itemType
              ? { ...current, itemType: listType, items: [] }
              : current;
          const currency = args[form.arguments.findIndex((argument) => argument.widget === 'currency')];
          const amountError =
            form.family === 'payments' &&
            argument.type === 'decimal' &&
            current.mode === 'literal' &&
            current.value &&
            currency?.mode === 'literal'
              ? policyPaymentAmountError(current.value, currency.value)
              : null;

          return (
            <div key={index}>
              <ValueInput
                label={argument.label}
                expected={expected}
                {...common}
                value={typedValue}
                placeholder={argument.placeholder}
                allowedTypes={argument.allowedTypes}
                allowedListItems={argument.allowedListItems}
                onChange={(next) =>
                  update({
                    ...next,
                    ...(next.mode === 'literal' && selected.arguments[index].type === 'any' && expected !== 'any'
                      ? { literalType: expected }
                      : {})
                  })
                }
              />
              {amountError && (
                <p class="field-error" role="alert">
                  {amountError}
                </p>
              )}
              {argument.note && <p class="field-note">{argument.note}</p>}
            </div>
          );
        })}
      </div>
      {form.family === 'effects' && args[0]?.mode === 'field' && args[0].value === 'effects' && !showEffectsList && (
        <button type="button" class="text-button policy-effect-list-choice" onClick={() => setShowEffectsList(true)}>
          Choose another effects list
        </button>
      )}
    </div>
  );
}

function KnownValue({
  label,
  widget,
  value,
  onChange,
  ...rest
}: Omit<PolicyValueProps, 'depth'> & { depth: number; label: string; widget: 'currency' | 'algorithm' | 'timezone' }) {
  const [custom, setCustom] = useState(false);

  const currencies = [
    ...POLICY_COMMON_CURRENCIES,
    ...Object.keys(POLICY_CURRENCY_DIGITS).filter((code) => !POLICY_COMMON_CURRENCIES.includes(code))
  ];
  const options =
    widget === 'currency'
      ? currencies.map((currency) => ({ value: currency, label: currency }))
      : widget === 'algorithm'
        ? POLICY_DIGEST_ALGORITHMS
        : POLICY_COMMON_TIMEZONES.map((timezone) => ({ value: timezone, label: timezone.replaceAll('_', ' ') }));

  if (value.mode !== 'literal')
    return <ValueInput label={label} value={value} expected="string" onChange={onChange} {...rest} />;

  return (
    <div class="policy-known-value">
      <label class="field">
        {label}
        {custom ? (
          <input
            value={value.value}
            placeholder={
              widget === 'currency' ? 'ISO currency code' : widget === 'timezone' ? 'Area/City' : 'Algorithm name'
            }
            onInput={(event) =>
              onChange({
                mode: 'literal',
                value: widget === 'currency' ? event.currentTarget.value.toUpperCase() : event.currentTarget.value
              })
            }
          />
        ) : (
          <Select
            value={value.value}
            onChange={(event) => {
              if (event.currentTarget.value === '__other') setCustom(true);
              else onChange({ mode: 'literal', value: event.currentTarget.value });
            }}
          >
            {!value.value && (
              <option value="" disabled>
                Choose {label.toLowerCase()}
              </option>
            )}
            {value.value && !options.some((option) => option.value === value.value) && (
              <option value={value.value}>{value.value}</option>
            )}
            {options.map((option) => (
              <option value={option.value} key={option.value}>
                {option.label}
              </option>
            ))}
            <option value="__other">Other {label.toLowerCase()}…</option>
          </Select>
        )}
      </label>
      {custom && (
        <button type="button" class="text-button" onClick={() => setCustom(false)}>
          Choose from list
        </button>
      )}
    </div>
  );
}

function EffectCriteria({
  value,
  effectType,
  fields,
  functions,
  depth,
  onChange
}: PolicyValueProps & { effectType?: ReturnType<typeof policyEffectTypes>[number] }) {
  if (value.mode !== 'literal')
    return (
      <ValueInput
        label="Matching properties"
        value={value}
        expected="object"
        fields={fields}
        functions={functions}
        depth={depth}
        onChange={onChange}
      />
    );

  const entries = value.entries ?? [];
  const properties = effectType?.fields ?? [];
  const unknown = entries.filter((entry) => !properties.some((property) => property.name === entry.key));

  return (
    <fieldset class="policy-effect-criteria">
      <legend>Matching properties</legend>
      {properties.map((property) => {
        const entry = entries.find((entry) => entry.key === property.name);
        const type = property.type;

        return (
          <div class="policy-effect-property" key={property.name}>
            <label class="checkbox-field">
              <input
                type="checkbox"
                checked={Boolean(entry)}
                onChange={(event) =>
                  onChange({
                    mode: 'literal',
                    value: '',
                    entries: event.currentTarget.checked
                      ? [...entries, { key: property.name, value: { ...defaultPolicyValue(type), literalType: type } }]
                      : entries.filter((entry) => entry.key !== property.name)
                  })
                }
              />
              {property.label}
            </label>
            {entry && (
              <ValueInput
                label={`${property.label} must equal`}
                value={entry.value}
                expected={type}
                fields={fields}
                functions={functions}
                depth={depth}
                onChange={(next) =>
                  onChange({
                    ...value,
                    entries: entries.map((candidate) =>
                      candidate.key === property.name
                        ? { ...entry, value: { ...next, ...(next.mode === 'literal' ? { literalType: type } : {}) } }
                        : candidate
                    )
                  })
                }
              />
            )}
          </div>
        );
      })}
      {unknown.map((entry) => (
        <div class="policy-effect-property" key={entry.key}>
          <strong>{policyLabel(entry.key)} (from source)</strong>
          <ValueInput
            label={`${policyLabel(entry.key)} must equal`}
            value={entry.value}
            expected="any"
            fields={fields}
            functions={functions}
            depth={depth}
            onChange={(next) =>
              onChange({
                ...value,
                entries: entries.map((candidate) => (candidate === entry ? { ...entry, value: next } : candidate))
              })
            }
          />
          <button
            type="button"
            class="text-button danger-text"
            onClick={() => onChange({ ...value, entries: entries.filter((candidate) => candidate !== entry) })}
          >
            Remove property
          </button>
        </div>
      ))}
      {!entries.length && (
        <p class="field-note">
          Select the properties this effect must match. With none selected, this checks only the effect type.
        </p>
      )}
    </fieldset>
  );
}

function CollectionPredicate({
  value,
  fields,
  availableFields,
  functions,
  depth,
  onChange
}: Omit<PolicyValueProps, 'fields'> & { fields: PolicyValueField[]; availableFields: PolicyValueField[] }) {
  const allFields = [...fields, ...availableFields];
  const initial = readPolicyConditionChoice(value.value, allFields, functions);

  const [condition, setCondition] = useState<PolicyConditionChoice>(
    initial.kind === 'expression' && !value.value
      ? {
          kind: 'comparison',
          left: { mode: 'field', value: fields[0]?.path ?? '' },
          right: defaultPolicyValue(fields[0]?.type),
          operator: 'eq',
          negate: false
        }
      : initial
  );
  const [expert, setExpert] = useState(Boolean(value.value && initial.kind === 'expression'));
  const [error, setError] = useState<Error | null>(null);

  function change(next: PolicyConditionChoice) {
    setCondition(next);

    try {
      onChange({ mode: 'expression', value: policyConditionExpression(next, allFields, functions) });
      setError(null);
    } catch (failure) {
      onChange({ mode: 'expression', value: '' });
      setError(failure as Error);
    }
  }

  if (expert)
    return (
      <div class="policy-item-predicate">
        <label class="field">
          Entry condition
          <textarea
            class="editor"
            rows={3}
            value={value.value}
            onInput={(event) => onChange({ mode: 'expression', value: event.currentTarget.value })}
          />
        </label>
        <button type="button" class="text-button" onClick={() => setExpert(false)}>
          Build a comparison
        </button>
      </div>
    );

  const selected = fields.find((field) => field.path === condition.left.value);

  return (
    <div class="policy-item-predicate">
      <label class="field">
        Entry value
        <Select
          value={condition.left.value}
          onChange={(event) => {
            const field = fields.find((field) => field.path === event.currentTarget.value);

            change({
              ...condition,
              left: { mode: 'field', value: event.currentTarget.value },
              right: defaultPolicyValue(field?.type),
              operator: 'eq'
            });
          }}
        >
          <option value="" disabled>
            Choose a value from each entry
          </option>
          {fields.map((field) => (
            <option value={field.path} key={field.path}>
              {field.label}
            </option>
          ))}
        </Select>
      </label>
      <div class="form-grid">
        <label class="field">
          Comparison
          <Select
            value={condition.operator}
            onChange={(event) =>
              change({ ...condition, operator: event.currentTarget.value as PolicyConditionChoice['operator'] })
            }
          >
            {BUILDER_OPERATORS.filter((operator) =>
              ['bool', 'object', 'list', 'bytes', 'type'].includes(selected?.type ?? '')
                ? ['eq', 'ne'].includes(operator.value)
                : true
            ).map((operator) => (
              <option value={operator.value} key={operator.value}>
                {operator.label}
              </option>
            ))}
          </Select>
        </label>
        <ValueInput
          label="Compared with"
          value={condition.right}
          expected={selected?.type ?? 'any'}
          fields={allFields}
          functions={functions}
          depth={depth}
          onChange={(right) => change({ ...condition, right })}
        />
      </div>
      <ErrorNotice error={error} />
      <button type="button" class="text-button" onClick={() => setExpert(true)}>
        Write entry condition
      </button>
    </div>
  );
}
