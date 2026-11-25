import { Select } from '../common/Select.tsx';
import { useEffect, useRef, useState } from 'preact/hooks';
import { BUILDER_OPERATORS } from '../../constant/policy-builder.ts';
import type {
  PolicyConditionChoice,
  PolicyConditionComposerProps,
  PolicyValueChoice,
  PolicyValueEdit
} from '../../model/policy-rule-builder.ts';
import type { VerdictValueType } from '../../model/verdict-catalog.ts';
import { explainPolicyExpression, policyObject } from '../../util/policy-document.ts';
import {
  defaultPolicyValue,
  policyBuilderFields,
  policyConditionExpression,
  policyFunctionResultType,
  policyValueExpression,
  readPolicyConditionChoice
} from '../../util/policy-rule-builder.ts';
import { getVerdictCatalog } from '../../util/verdict-catalog.ts';
import {
  policyFunctionDefault,
  validatePolicyFunctionValues,
  validatePolicyValueConstraints
} from '../../util/policy-function-form.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { ValueEditorContext, FunctionDocumentContext } from './PolicyValueContext.ts';
import { ValueInput, FunctionArguments } from './PolicyValueInput.tsx';

export function PolicyConditionComposer(props: PolicyConditionComposerProps) {
  return (
    <FunctionDocumentContext.Provider value={props.document}>
      <ConditionComposer {...props} />
    </FunctionDocumentContext.Provider>
  );
}

function ConditionComposer({ document, initial, onSave, onCancel }: PolicyConditionComposerProps) {
  const catalog = getVerdictCatalog(String(document.type), policyObject(document.config));
  const fields = policyBuilderFields(document, catalog.fields);
  const firstField = fields.find((field) => !['object', 'list'].includes(field.type)) ?? fields[0];

  const [condition, setCondition] = useState<PolicyConditionChoice>(
    initial
      ? readPolicyConditionChoice(initial, fields, catalog.functions)
      : {
          kind: 'comparison',
          left: { mode: 'field', value: firstField?.path ?? '' },
          operator: 'eq',
          right: defaultPolicyValue(firstField?.type),
          negate: false
        }
  );
  const [error, setError] = useState<Error | null>(null);
  const [valueEditors, setValueEditors] = useState<PolicyValueEdit[]>([]);

  const alternatives = useRef(new Map<PolicyConditionChoice['kind'], PolicyConditionChoice>());

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [valueEditors.length]);

  const change = (patch: Partial<PolicyConditionChoice>) => {
    setCondition({ ...condition, ...patch });
    setError(null);
  };

  function selectKind(kind: PolicyConditionChoice['kind']) {
    alternatives.current.set(condition.kind, condition);

    const previous = alternatives.current.get(kind);

    if (previous) {
      setCondition(previous);
      setError(null);

      return;
    }

    change({
      kind,
      left:
        kind === 'comparison'
          ? { mode: 'field', value: firstField?.path ?? '' }
          : kind === 'function'
            ? { mode: 'function', value: '' }
            : { mode: 'expression', value: initial ?? '' },
      right: defaultPolicyValue(firstField?.type),
      operator: 'eq',
      negate: false
    });
  }

  const leftType = (() => {
    if (condition.left.mode === 'function') return policyFunctionResultType(condition.left, fields, catalog.functions);

    try {
      return policyValueExpression(condition.left, 'any', fields, catalog.functions).type;
    } catch {
      return 'any' as VerdictValueType;
    }
  })();
  const needsComparison =
    condition.kind === 'comparison' ||
    (condition.kind === 'function' && Boolean(condition.left.functionId) && leftType !== 'bool');
  const matches = catalog.functions;

  function selectFunction(id: string) {
    const selected = catalog.functions.find((item) => item.id === id)!;

    change({ left: policyFunctionDefault(selected, document, fields), right: defaultPolicyValue(selected.returns) });
  }

  function expression() {
    validatePolicyFunctionValues(condition.left, catalog.functions, document);
    validatePolicyFunctionValues(condition.right, catalog.functions, document);

    return policyConditionExpression(condition, fields, catalog.functions);
  }

  function check() {
    try {
      onSave(expression());
    } catch (failure) {
      setError(failure as Error);
    }
  }

  const currentExpression = (() => {
    try {
      return expression();
    } catch {
      return null;
    }
  })();

  const openValue = (editor: PolicyValueEdit) => {
    setValueEditors((current) => [...current, editor]);
    setError(null);
  };

  const editedValue = valueEditors.at(-1);

  function updateValue(value: PolicyValueChoice) {
    setValueEditors((current) =>
      current.map((editor, index) => (index === current.length - 1 ? { ...editor, value } : editor))
    );
    setError(null);
  }

  function leaveValue(keep = false) {
    if (!editedValue) return;

    setValueEditors((current) => current.slice(0, -1));

    if (keep) editedValue.onSave(editedValue.value);

    setError(null);
  }

  function acceptValue() {
    if (!editedValue) return;

    try {
      validatePolicyFunctionValues(editedValue.value, catalog.functions, document);
      validatePolicyValueConstraints(editedValue.value, editedValue, fields, catalog.functions, document);
      policyValueExpression(editedValue.value, editedValue.expected, fields, catalog.functions);
      leaveValue(true);
    } catch (failure) {
      setError(failure as Error);
    }
  }

  if (editedValue)
    return (
      <ValueEditorContext.Provider value={openValue}>
        <section class="policy-condition-composer policy-value-screen">
          <button type="button" class="text-button back-link" onClick={() => leaveValue()}>
            <Icon name="arrow" size={16} />
            {valueEditors.length === 1 ? 'Cancel calculation' : 'Cancel changes'}
          </button>
          <h2>{editedValue.label}</h2>
          <ValueInput
            label={editedValue.label}
            value={editedValue.value}
            expected={editedValue.expected}
            allowedTypes={editedValue.allowedTypes}
            allowedListItems={editedValue.allowedListItems}
            fields={fields}
            functions={catalog.functions}
            depth={editedValue.depth}
            onChange={updateValue}
            expanded
          />
          <ErrorNotice error={error} />
          <div class="builder-step-actions">
            <button type="button" class="button primary" onClick={acceptValue}>
              Use this value
              <Icon name="check" size={16} />
            </button>
            <button type="button" class="button" onClick={() => leaveValue()}>
              Cancel
            </button>
          </div>
        </section>
      </ValueEditorContext.Provider>
    );

  return (
    <ValueEditorContext.Provider value={openValue}>
      <section class="policy-condition-composer">
        <button type="button" class="text-button back-link" onClick={onCancel}>
          <Icon name="arrow" size={16} />
          Back to rule
        </button>
        <h2>{initial ? 'Edit condition' : 'Add a condition'}</h2>
        <div class="form-grid policy-condition-pickers">
          <label class="field">
            What do you want to check?
            <Select
              value={condition.kind}
              onChange={(event) => selectKind(event.currentTarget.value as PolicyConditionChoice['kind'])}
            >
              <option value="comparison">Compare a request value</option>
              <option value="function">Use a function</option>
              <option value="expression">Write a CEL expression</option>
            </Select>
          </label>
          {condition.kind === 'comparison' && (
            <label class="field">
              Request value
              <Select
                value={condition.left.value}
                onChange={(event) => {
                  const selected = fields.find((field) => field.path === event.currentTarget.value);

                  change({
                    left: { mode: 'field', value: event.currentTarget.value },
                    right: defaultPolicyValue(selected?.type),
                    operator: 'eq'
                  });
                }}
              >
                <option value="" disabled>
                  Choose a request field
                </option>
                {fields.map((field) => (
                  <option value={field.path} title={field.description} key={field.path}>
                    {field.label}
                  </option>
                ))}
              </Select>
              {fields.find((field) => field.path === condition.left.value)?.description && (
                <span class="field-note">
                  {fields.find((field) => field.path === condition.left.value)?.description}
                </span>
              )}
            </label>
          )}
          {condition.kind === 'function' && (
            <label class="field">
              Function
              <Select
                value={condition.left.functionId ?? ''}
                onChange={(event) => selectFunction(event.currentTarget.value)}
              >
                <option value="" disabled>
                  Choose a check or calculation
                </option>
                {[...new Set(matches.map((item) => item.category))].map((category) => (
                  <optgroup label={category} key={category}>
                    {matches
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
          )}
        </div>
        {condition.kind === 'function' && (
          <>
            {condition.left.functionId && (
              <FunctionArguments
                value={condition.left}
                fields={fields}
                functions={catalog.functions}
                depth={0}
                onChange={(left) => change({ left })}
              />
            )}
            {leftType === 'bool' && condition.left.functionId && (
              <label class="checkbox-field">
                <input
                  type="checkbox"
                  checked={condition.negate}
                  onChange={(event) => change({ negate: event.currentTarget.checked })}
                />
                Reverse this check
              </label>
            )}
          </>
        )}
        {needsComparison && (
          <div class="form-grid">
            <label class="field">
              Comparison
              <Select
                value={condition.operator}
                onChange={(event) =>
                  change({ operator: event.currentTarget.value as PolicyConditionChoice['operator'] })
                }
              >
                {BUILDER_OPERATORS.filter((item) =>
                  ['bool', 'object', 'list', 'bytes', 'type'].includes(leftType)
                    ? ['eq', 'ne'].includes(item.value)
                    : true
                ).map((item) => (
                  <option value={item.value} key={item.value}>
                    {item.label}
                  </option>
                ))}
              </Select>
            </label>
            <ValueInput
              label="Compared with"
              value={condition.right}
              expected={leftType}
              fields={fields}
              functions={catalog.functions}
              onChange={(right) => change({ right })}
            />
          </div>
        )}
        {condition.kind === 'expression' && (
          <label class="field">
            True-or-false expression
            <textarea
              class="editor"
              rows={5}
              value={condition.left.value}
              spellcheck={false}
              onInput={(event) => change({ left: { mode: 'expression', value: event.currentTarget.value } })}
            />
            <span class="field-note">
              CEL expressions can use the request fields and functions for this authority. The full expression stays
              intact.
            </span>
          </label>
        )}
        <ErrorNotice error={error} />
        {currentExpression && (
          <aside class="policy-condition-live-meaning">
            <p>{explainPolicyExpression(currentExpression, document).text ?? 'Review the expression below.'}</p>
            <details>
              <summary>Expression</summary>
              <pre class="policy-expression-source">{currentExpression}</pre>
            </details>
          </aside>
        )}
        <div class="builder-step-actions">
          <button type="button" class="button primary" disabled={!currentExpression} onClick={check}>
            {initial ? 'Save condition' : 'Add condition'}
            <Icon name="check" size={16} />
          </button>
          <button type="button" class="button" onClick={onCancel}>
            Cancel
          </button>
        </div>
      </section>
    </ValueEditorContext.Provider>
  );
}
