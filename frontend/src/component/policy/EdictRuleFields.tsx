import { useFormPending } from '../../util/useFormPending.ts';
import { useState } from 'preact/hooks';
import type { EdictDocument, EdictRule, EdictSymbol } from '../../model/edict.ts';
import { readEdictRule, validEdictCondition, writeEdictRule } from '../../util/edict-builder.ts';
import { edictLabel } from '../../util/edict-explain.ts';
import { EdictConditionFields } from './EdictConditionFields.tsx';
import { Select } from '../common/Select.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';

export function EdictApprovalFields({
  document,
  selected,
  threshold,
  onChange,
  onAddApprover
}: {
  document: EdictDocument;
  selected: string[];
  threshold: string;
  onChange: (selected: string[], threshold: string) => void;
  onAddApprover?: () => void;
}) {
  const approvers = document.declarations.filter((item) => item.kind === 'approverDeclaration');

  if (selected.some((name) => !approvers.some((approver) => approver.name === name)))
    return (
      <fieldset class="edict-approval-fields">
        <legend>Approval expression</legend>
        <PolicySourceEditor
          source={selected.join(', ')}
          format="EDICT"
          roots={[]}
          issues={[]}
          compact
          onChange={(source) => onChange([source], '1')}
        />
        <button type="button" class="text-button" onClick={() => onChange([], '1')}>
          Choose named approvers
        </button>
      </fieldset>
    );

  return (
    <fieldset class="edict-approval-fields">
      <legend>Required approvals</legend>
      {approvers.length ? (
        approvers.map((approver) => (
          <label class="checkbox-field" key={approver.name}>
            <input
              type="checkbox"
              checked={selected.includes(approver.name)}
              onChange={(event) => {
                const next = event.currentTarget.checked
                  ? [...selected, approver.name]
                  : selected.filter((name) => name !== approver.name);

                onChange(next, String(Math.min(Number(threshold) || 1, Math.max(1, next.length))));
              }}
            />
            {edictLabel(approver.name)}
          </label>
        ))
      ) : (
        <p>No approvers added yet.</p>
      )}
      {onAddApprover && (
        <button type="button" class="text-button" onClick={onAddApprover}>
          Add approver
        </button>
      )}
      <label class="field">
        Approvals needed
        <Select
          value={threshold}
          disabled={!selected.length}
          onChange={(event) => onChange(selected, event.currentTarget.value)}
        >
          {Array.from({ length: Math.max(1, selected.length) }, (_, index) => (
            <option key={index} value={String(index + 1)}>
              {index + 1} of {selected.length}
            </option>
          ))}
        </Select>
      </label>
    </fieldset>
  );
}

export function EdictRuleFields({
  document,
  rule,
  symbols,
  onApply,
  onCancel,
  onPendingChange,
  effect = 'allow',
  onAddApprover
}: {
  document: EdictDocument;
  rule?: EdictRule;
  symbols: EdictSymbol[];
  onApply: (source: string) => void;
  onCancel: () => void;
  onPendingChange?: (pending: boolean) => void;
  effect?: 'allow' | 'deny' | 'require';
  onAddApprover?: () => void;
}) {
  const [draft, setDraft] = useState(() => ({ ...readEdictRule(rule), ...(!rule ? { effect } : {}) }));

  const changed = useFormPending(draft, onPendingChange);
  const valid =
    (draft.unconditional || validEdictCondition(draft.condition)) &&
    (draft.effect !== 'require' ||
      (draft.approvers.length > 0 &&
        Number(draft.threshold) >= 1 &&
        Number(draft.threshold) <= draft.approvers.length));

  return (
    <section class="edict-detail">
      <header>
        <h2>{rule ? 'Edit rule' : 'Add rule'}</h2>
        <p>
          {draft.effect === 'deny'
            ? 'A match blocks the request even when an allow rule also matches.'
            : draft.effect === 'require'
              ? 'A match permits the request after approval unless a deny rule matches.'
              : 'A match permits the request when no deny rule matches.'}
        </p>
      </header>
      <div class="edict-field-grid">
        <label class="field">
          Action
          <Select
            value={draft.effect}
            onChange={(event) => setDraft({ ...draft, effect: event.currentTarget.value as typeof draft.effect })}
          >
            <option value="allow">Allow</option>
            <option value="deny">Deny</option>
            <option value="require">Require approval</option>
          </Select>
        </label>
        {draft.effect !== 'require' && (
          <label class="field">
            Rule name
            <input
              value={draft.label}
              placeholder="small-payment"
              onInput={(event) => setDraft({ ...draft, label: event.currentTarget.value })}
            />
          </label>
        )}
      </div>
      <label class="checkbox-field">
        <input
          type="checkbox"
          checked={draft.unconditional}
          onChange={(event) => setDraft({ ...draft, unconditional: event.currentTarget.checked })}
        />
        Applies to every request
      </label>
      {!draft.unconditional && (
        <EdictConditionFields
          value={draft.condition}
          onChange={(condition) => setDraft({ ...draft, condition })}
          document={document}
          symbols={symbols}
        />
      )}
      {draft.effect === 'require' && (
        <EdictApprovalFields
          document={document}
          selected={draft.approvers}
          threshold={draft.threshold}
          onChange={(approvers, threshold) => setDraft({ ...draft, approvers, threshold })}
          onAddApprover={onAddApprover}
        />
      )}
      <div class="flow-actions">
        <button type="button" class="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          class="button primary"
          disabled={!valid || !changed}
          onClick={() => onApply(writeEdictRule(draft))}
        >
          Apply rule
        </button>
      </div>
    </section>
  );
}
