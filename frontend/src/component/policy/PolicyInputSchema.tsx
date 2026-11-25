import { Select } from '../common/Select.tsx';
import { useCallback, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { POLICY_INPUT_DEPTH, POLICY_INPUT_TYPES } from '../../constant/policy-input.ts';
import type { PolicyInputModel, PolicyInputNode, PolicyInputType } from '../../model/policy-input.ts';
import type { PolicyFormat } from '../../model/policy.ts';
import { parsePolicyDocument } from '../../util/policy-document.ts';
import {
  changePolicyInputType,
  newPolicyInput,
  readPolicyInputs,
  validatePolicyInputs,
  writePolicyInputs
} from '../../util/policy-input.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { Icon } from '../common/Icon.tsx';

function read(source: string, format: PolicyFormat): { model: PolicyInputModel | null; error: string } {
  try {
    const parsed = parsePolicyDocument(source, format);

    if (!parsed.document) return { model: null, error: parsed.issues[0]?.message ?? 'Review this document in Source.' };

    return { model: readPolicyInputs(parsed.document), error: '' };
  } catch (error) {
    return { model: null, error: error instanceof Error ? error.message : 'Review this schema in Source.' };
  }
}

export function PolicyInputSchema({
  source,
  format,
  onChange,
  disabled = false,
  onValidityChange,
  onPendingChange
}: {
  source: string;
  format: PolicyFormat;
  onChange: (source: string, format: PolicyFormat) => void;
  disabled?: boolean;
  onValidityChange?: (valid: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const initial = useMemo(() => read(source, format), []);

  const [model, setModel] = useState(initial.model);
  const [error, setError] = useState(initial.error);
  const [pending, setPending] = useState(false);
  const [pendingTypes, setPendingTypes] = useState<string[]>([]);

  const pendingType = useCallback(
    (uid: string, pending: boolean) =>
      setPendingTypes((values) =>
        pending
          ? values.includes(uid)
            ? values
            : [...values, uid]
          : values.includes(uid)
            ? values.filter((value) => value !== uid)
            : values
      ),
    []
  );

  const emitted = useRef(source);

  const issues = model ? validatePolicyInputs(model) : [];
  const valid = !error && model !== null && issues.length === 0 && pendingTypes.length === 0;

  useUnsavedChanges(pending || pendingTypes.length > 0);

  useLayoutEffect(() => {
    if (source === emitted.current) return;

    const next = read(source, format);

    setModel(next.model);
    setError(next.error);
    setPendingTypes([]);
    setPending(false);
  }, [source, format]);

  useLayoutEffect(() => {
    onValidityChange?.(valid);
  }, [valid, onValidityChange]);

  useLayoutEffect(() => {
    onPendingChange?.(pending || pendingTypes.length > 0);
  }, [pending, pendingTypes.length, onPendingChange]);

  useLayoutEffect(
    () => () => {
      onValidityChange?.(true);
      onPendingChange?.(false);
    },
    [onValidityChange, onPendingChange]
  );

  function change(next: PolicyInputModel) {
    setModel(next);

    if (validatePolicyInputs(next).length) {
      setPending(true);

      return;
    }

    const value = JSON.stringify(writePolicyInputs(next), null, 2) + '\n';

    emitted.current = value;
    setPending(false);
    onChange(value, 'JSON');
  }

  return (
    <section class="parameter-section policy-input-schema">
      <h2>Information a request provides</h2>
      <p>Declare every input used by your rules. Groups contain related fields; lists repeat one kind of item.</p>
      {model ? (
        <fieldset disabled={disabled} class="input-schema-fields">
          <InputFields
            fields={model.fields}
            depth={0}
            onChange={(fields) => change({ ...model, fields })}
            onPendingType={pendingType}
          />
          {issues.length > 0 && (
            <div class="field-error" role="alert">
              {issues.map((issue) => (
                <p key={issue}>{issue}</p>
              ))}
            </div>
          )}
          {pendingTypes.length > 0 && (
            <p class="field-error" role="status">
              Confirm the input type change or keep its current type before saving or changing sections.
            </p>
          )}
          <p class="field-note">
            After renaming or removing an input, review any rules that use it. Existing expressions keep their original
            field names.
          </p>
        </fieldset>
      ) : (
        <p class="field-error">{error}</p>
      )}
    </section>
  );
}

function InputFields({
  fields,
  depth,
  onChange,
  onPendingType
}: {
  fields: PolicyInputNode[];
  depth: number;
  onChange: (fields: PolicyInputNode[]) => void;
  onPendingType: (uid: string, pending: boolean) => void;
}) {
  return (
    <div class="input-schema-group">
      {fields.map((field) => (
        <InputNode
          key={field.uid}
          field={field}
          depth={depth}
          onChange={(next) => onChange(fields.map((item) => (item.uid === field.uid ? next : item)))}
          onRemove={() => onChange(fields.filter((item) => item.uid !== field.uid))}
          onPendingType={onPendingType}
        />
      ))}
      <button
        class="text-button"
        type="button"
        onClick={() => {
          let index = 1;

          while (fields.some((field) => field.name === `input${index}`)) index++;

          onChange([...fields, newPolicyInput(`input${index}`)]);
        }}
      >
        <Icon name="plus" size={15} />
        {depth ? 'Add nested field' : 'Add input'}
      </button>
    </div>
  );
}

function InputNode({
  field,
  depth,
  onChange,
  onRemove,
  onPendingType,
  item = false
}: {
  field: PolicyInputNode;
  depth: number;
  onChange: (field: PolicyInputNode) => void;
  onRemove?: () => void;
  onPendingType: (uid: string, pending: boolean) => void;
  item?: boolean;
}) {
  const [nextType, setNextType] = useState<PolicyInputType | null>(null);

  useLayoutEffect(() => {
    onPendingType(field.uid, nextType !== null);
  }, [field.uid, nextType, onPendingType]);

  useLayoutEffect(
    () => () => {
      onPendingType(field.uid, false);
    },
    [field.uid, onPendingType]
  );

  useLayoutEffect(() => {
    setNextType(null);
  }, [field.type, field.original]);

  function choose(type: PolicyInputType) {
    if (type === field.type) {
      setNextType(null);

      return;
    }

    const hasTypeDetails = field.fields.length || field.item || 'default' in field.original;

    if (hasTypeDetails) {
      setNextType(type);

      return;
    }

    onChange(changePolicyInputType(field, type));
  }

  return (
    <div class="input-schema-node">
      <div class="input-schema-head">
        <h3>{item ? 'List item' : field.name || 'Unnamed input'}</h3>
        {onRemove && (
          <button type="button" class="text-button danger-text" onClick={onRemove}>
            Remove
          </button>
        )}
      </div>
      <div class="form-grid">
        {!item && (
          <label class="field">
            Field name
            <input
              value={field.name}
              spellcheck={false}
              autoComplete="off"
              aria-label={`Field name for ${field.name || 'new input'}`}
              onInput={(event) => onChange({ ...field, name: event.currentTarget.value })}
            />
          </label>
        )}
        <label class="field">
          Kind of information
          <Select
            value={nextType ?? field.type}
            aria-label={`Input type ${item ? 'list item' : field.name}`}
            onChange={(event) => choose(event.currentTarget.value as PolicyInputType)}
          >
            {POLICY_INPUT_TYPES.filter(
              (type) => depth < POLICY_INPUT_DEPTH || !['object', 'list'].includes(type.id)
            ).map((type) => (
              <option key={type.id} value={type.id}>
                {type.label}
              </option>
            ))}
          </Select>
        </label>
      </div>
      <p class="field-note">{POLICY_INPUT_TYPES.find((type) => type.id === field.type)?.help}</p>
      {!item && (
        <label class="check-field">
          <input
            type="checkbox"
            checked={field.required}
            onChange={(event) => onChange({ ...field, required: event.currentTarget.checked })}
          />
          Require this field
        </label>
      )}
      <label class="check-field">
        <input
          type="checkbox"
          checked={field.nullable}
          onChange={(event) => onChange({ ...field, nullable: event.currentTarget.checked })}
        />
        Allow this field to have no value (null)
      </label>
      {!field.required && !('default' in field.original) && !item && (
        <p class="field-note">
          If omitted, this input is null. Check for a value before calculations or comparisons that need one.
        </p>
      )}
      {'default' in field.original && (
        <div class="input-default">
          <p>
            Default:{' '}
            {typeof field.original.default === 'object'
              ? JSON.stringify(field.original.default)
              : String(field.original.default)}
          </p>
          <button
            type="button"
            class="text-button"
            onClick={() => {
              const original = { ...field.original };

              delete original.default;
              onChange({ ...field, original });
            }}
          >
            Remove default
          </button>
        </div>
      )}
      {nextType && (
        <div class="input-type-review">
          <p>
            Change to {POLICY_INPUT_TYPES.find((type) => type.id === nextType)?.label.toLowerCase()}? Nested fields and
            the existing default will be removed. Rules that use them will need review.
          </p>
          <div class="notice-actions">
            <button
              type="button"
              class="button"
              onClick={() => {
                onChange(changePolicyInputType(field, nextType));
                setNextType(null);
              }}
            >
              Change type
            </button>
            <button type="button" class="text-button" onClick={() => setNextType(null)}>
              Keep current type
            </button>
          </div>
        </div>
      )}
      {field.type === 'object' && (
        <InputFields
          fields={field.fields}
          depth={depth + 1}
          onChange={(fields) => onChange({ ...field, fields })}
          onPendingType={onPendingType}
        />
      )}
      {field.type === 'list' && field.item && (
        <InputNode
          field={field.item}
          depth={depth + 1}
          item
          onChange={(item) => onChange({ ...field, item })}
          onPendingType={onPendingType}
        />
      )}
    </div>
  );
}
