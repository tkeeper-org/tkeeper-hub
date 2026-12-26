import { useFormPending } from '../../util/useFormPending.ts';
import { useState } from 'preact/hooks';
import type { EdictDeclaration, EdictDocument } from '../../model/edict.ts';
import type { EdictFieldDraft } from '../../model/edict-builder.ts';
import { EDICT_DECLARED_INPUTS, EDICT_IDENTIFIER } from '../../constant/edict.ts';
import { edictFieldSource } from '../../util/edict-document.ts';
import { edictType } from '../../util/edict-types.ts';
import { EdictLiteralInput, EdictTypeSelect } from './EdictFormControls.tsx';
import { Select } from '../common/Select.tsx';

export function EdictInputFields({
  document,
  declaration,
  struct = false,
  onApply,
  onCancel,
  onPendingChange
}: {
  document: EdictDocument;
  declaration?: EdictDeclaration;
  struct?: boolean;
  onApply: (source: string) => void;
  onCancel: () => void;
  onPendingChange?: (pending: boolean) => void;
}) {
  const [name, setName] = useState(declaration?.name ?? (struct ? '' : (EDICT_DECLARED_INPUTS[document.intent]?.name ?? 'request')));
  const [mode, setMode] = useState(declaration?.type ? 'reference' : 'fields');
  const [reference, setReference] = useState(declaration?.type ?? 'Map<Text, Number>');

  const [fields, setFields] = useState<EdictFieldDraft[]>(
    declaration?.fields.map((field) => ({
      name: field.name,
      type: field.type,
      defaultSource: field.defaultSource ?? '',
      jsonName: field.jsonName
    })) ?? []
  );

  const changed = useFormPending({ name, mode, reference, fields }, onPendingChange);

  const valid =
    EDICT_IDENTIFIER.test(name) &&
    (mode === 'reference'
      ? Boolean(reference.trim())
      : fields.every((field) => EDICT_IDENTIFIER.test(field.name) && field.type.trim()) &&
        new Set(fields.map((field) => field.name)).size === fields.length);

  const update = (index: number, patch: Partial<EdictFieldDraft>) =>
    setFields((rows) => rows.map((row, position) => (position === index ? { ...row, ...patch } : row)));

  function apply() {
    if (mode === 'reference') {
      onApply(`input ${name}: ${reference}`);

      return;
    }

    const kind = struct ? 'struct' : 'input';
    const members = fields.map((field) => '        ' + edictFieldSource(field.name, field.type, field.defaultSource, field.jsonName));

    onApply(`${kind} ${name} {\n${members.join('\n')}\n    }`);
  }

  return (
    <section class="edict-detail">
      <header>
        <h2>{struct ? (declaration ? 'Edit record type' : 'Add record type') : 'Request fields'}</h2>
        <p>
          {struct
            ? 'Reuse these fields in inputs, lists and maps.'
            : 'These fields define the JSON request accepted by this policy.'}
        </p>
      </header>
      {struct && (
        <label class="field">
          Type name
          <input value={name} onInput={(event) => setName(event.currentTarget.value)} placeholder="Recipient" />
        </label>
      )}
      {!struct && (
        <label class="field">
          Input shape
          <Select value={mode} onChange={(event) => setMode(event.currentTarget.value)}>
            <option value="fields">Named fields</option>
            <option value="reference">A reusable type or map</option>
          </Select>
        </label>
      )}
      {mode === 'reference' ? (
        <label class="field">
          Input type
          <EdictTypeSelect value={reference} onChange={setReference} document={document} />
        </label>
      ) : (
        <div class="edict-schema-fields">
          {fields.map((field, index) => (
            <fieldset key={index}>
              <legend>{field.name || `Field ${index + 1}`}</legend>
              <div class="edict-field-grid">
                <label class="field">
                  Field name
                  <input
                    value={field.name}
                    onInput={(event) => update(index, { name: event.currentTarget.value })}
                    placeholder="amount"
                  />
                </label>
                <div>
                  <label class="field">Type</label>
                  <EdictTypeSelect
                    value={field.type}
                    onChange={(type) => update(index, { type })}
                    document={document}
                  />
                </div>
              </div>
              <label class="checkbox-field">
                <input
                  type="checkbox"
                  checked={Boolean(field.defaultSource)}
                  onChange={(event) =>
                    update(index, {
                      defaultSource: event.currentTarget.checked
                        ? field.type.startsWith('Text')
                          ? '""'
                          : field.type.startsWith('Boolean')
                            ? 'false'
                            : field.type.startsWith('List')
                              ? '[]'
                              : '0'
                        : ''
                    })
                  }
                />
                Use a default when absent
              </label>
              {field.defaultSource && (
                <label class="field">
                  Default value
                  <EdictLiteralInput
                    value={field.defaultSource}
                    type={edictType(field.type, document)}
                    onChange={(defaultSource) => update(index, { defaultSource })}
                  />
                </label>
              )}
              <p class="field-note">
                {field.type.endsWith('?')
                  ? 'An absent value becomes null. Explicit null is accepted.'
                  : field.defaultSource
                    ? 'The default applies only when absent. Explicit null is rejected.'
                    : 'This field is required. Missing values and null are rejected.'}
              </p>
              <button
                type="button"
                class="text-button danger"
                onClick={() => setFields((rows) => rows.filter((_, position) => position !== index))}
              >
                Remove field
              </button>
            </fieldset>
          ))}
          <button
            type="button"
            class="button"
            onClick={() => setFields((rows) => [...rows, { name: '', type: 'Text', defaultSource: '' }])}
          >
            Add field
          </button>
        </div>
      )}
      {!valid && <p class="field-error">Complete each field and use distinct names.</p>}
      <div class="flow-actions">
        <button type="button" class="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" class="button primary" disabled={!valid || !changed} onClick={apply}>
          Apply fields
        </button>
      </div>
    </section>
  );
}
