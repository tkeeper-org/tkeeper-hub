import { POLICY_ID } from '../../constant/policy.ts';
import { EDICT_APPROVAL_GROUP, EDICT_DECLARED_INPUTS, EDICT_INTENTS, EDICT_NATIVE_UNITS } from '../../constant/edict.ts';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { EdictDeclaration, EdictDocument, EdictRule, EdictType } from '../../model/edict.ts';
import { EDICT_NATIVE_MODULES } from '../../constant/edict-wire.ts';
import type { EdictBuilderDetail } from '../../model/edict-builder.ts';
import { analyzeEdict } from '../../util/edict-language.ts';
import {
  appendEdictRule,
  editEdict,
  replaceEdictDeclaration,
  replaceEdictNode,
  setEdictProperty,
  switchEdictIntent
} from '../../util/edict-document.ts';
import { edictLabel, explainEdictExpression } from '../../util/edict-explain.ts';
import { edictSymbols } from '../../util/edict-types.ts';
import { useFormPending } from '../../util/useFormPending.ts';
import { writeEdictRequirement } from '../../util/edict-builder.ts';
import { EdictInputFields } from './EdictInputFields.tsx';
import { EdictApprovalFields, EdictRuleFields } from './EdictRuleFields.tsx';
import { EdictApproverFields } from './EdictApproverFields.tsx';
import { EdictNativeFields } from './EdictNativeFields.tsx';
import { EdictInterfaceFields } from './EdictInterfaceFields.tsx';
import { EdictDefinitionFields } from './EdictDefinitionFields.tsx';
import { Select } from '../common/Select.tsx';
import { Icon } from '../common/Icon.tsx';
import type { PolicyIssue } from '../../model/policy.ts';
import { confirmAction } from '../../util/confirmation.ts';
import type { Hub } from '../../model/hub.ts';

function IdentityFields({
  source,
  document,
  disabled,
  identifierLocked,
  allowedTypes,
  cache,
  onChange,
  onPendingChange,
  onIntentChange
}: {
  source: string;
  document: EdictDocument;
  disabled: boolean;
  identifierLocked: boolean;
  allowedTypes: string[];
  cache: Map<string, string>;
  onChange: (source: string) => void;
  onPendingChange: (pending: boolean) => void;
  onIntentChange?: (intent: string) => void;
}) {
  const [value, setValue] = useState({
    id: document.id,
    intent: document.intent,
    version: document.version,
    title: document.title,
    description: document.description
  });

  useFormPending(value, onPendingChange);

  useEffect(() => {
    onIntentChange?.(value.intent);
  }, [value.intent]);

  useEffect(() => () => onIntentChange?.(document.intent), []);

  const apply = () => {
    let next = source;

    for (const [key, field] of Object.entries(value).filter(([key]) => key !== 'intent')) {
      const parsed = analyzeEdict(next).document;

      if (parsed) next = setEdictProperty(next, parsed, key, field);
    }

    const parsed = analyzeEdict(next).document;

    if (parsed && parsed.intent !== value.intent) next = switchEdictIntent(next, parsed, value.intent, cache);

    onChange(next);
  };

  const valid = POLICY_ID.test(value.id) && value.version.trim();

  return (
    <section class="edict-build-section">
      <div class="section-heading">
        <h2>Policy</h2>
      </div>
      <fieldset disabled={disabled}>
        <div class="edict-field-grid">
          <label class="field">
            Authority ID
            <input
              value={value.id}
              readOnly={identifierLocked}
              onInput={(event) => setValue({ ...value, id: event.currentTarget.value })}
            />
          </label>
          <label class="field">
            Version label
            <input
              value={value.version}
              onInput={(event) => setValue({ ...value, version: event.currentTarget.value })}
            />
          </label>
        </div>
        <label class="field">
          Signs
          <Select value={value.intent} onChange={(event) => setValue({ ...value, intent: event.currentTarget.value })}>
            {EDICT_INTENTS.filter((item) => allowedTypes.includes(item.id)).map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </Select>
          <span class="field-note">{EDICT_INTENTS.find((item) => item.id === value.intent)?.detail}</span>
        </label>
        <label class="field">
          <span class="field-label">
            Title <span class="optional">Optional</span>
          </span>
          <input
            value={value.title}
            placeholder="Treasury payment rules"
            onInput={(event) => setValue({ ...value, title: event.currentTarget.value })}
          />
        </label>
        <label class="field">
          <span class="field-label">
            Description <span class="optional">Optional</span>
          </span>
          <textarea
            value={value.description}
            rows={2}
            onInput={(event) => setValue({ ...value, description: event.currentTarget.value })}
          />
        </label>
        <div class="task-actions">
          <button
            type="button"
            class="button"
            disabled={
              !valid || Object.entries(value).every(([key, field]) => document[key as keyof typeof value] === field)
            }
            onClick={apply}
          >
            Apply details
          </button>
        </div>
      </fieldset>
    </section>
  );
}

function FallbackFields({
  document,
  onApply,
  onCancel,
  onPendingChange,
  onAddApprover
}: {
  document: EdictDocument;
  onApply: (source: string) => void;
  onCancel: () => void;
  onPendingChange: (pending: boolean) => void;
  onAddApprover?: () => void;
}) {
  const fallback = document.rules.find((rule) => rule.effect === 'default');
  const group = EDICT_APPROVAL_GROUP.exec(fallback?.requirement ?? '');

  const [mode, setMode] = useState(
    fallback?.fallback === 'allow' ? (fallback.requirement ? 'approval' : 'allow') : 'deny'
  );
  const [approvers, setApprovers] = useState(
    group ? group[2].split(',').map((name) => name.trim()) : fallback?.requirement ? [fallback.requirement] : []
  );
  const [threshold, setThreshold] = useState(group?.[1] ?? '1');

  useFormPending({ mode, approvers, threshold }, onPendingChange);

  return (
    <section class="edict-detail">
      <h2>When no rule matches</h2>
      <label class="field">
        Fallback
        <Select value={mode} onChange={(event) => setMode(event.currentTarget.value)}>
          <option value="deny">Deny</option>
          <option value="allow">Allow</option>
          <option value="approval">Allow with approvals</option>
        </Select>
      </label>
      {mode === 'approval' && (
        <>
          <EdictApprovalFields
            document={document}
            selected={approvers}
            threshold={threshold}
            onChange={(approvers, threshold) => {
              setApprovers(approvers);
              setThreshold(threshold);
            }}
            onAddApprover={onAddApprover}
          />
          <p class="field-note">
            These approvals apply only to the fallback. Use a require rule for approvals that always apply.
          </p>
        </>
      )}
      <div class="flow-actions">
        <button type="button" class="button" onClick={onCancel}>
          Cancel
        </button>
        <button
          type="button"
          class="button primary"
          disabled={mode === 'approval' && !approvers.length}
          onClick={() =>
            onApply(mode === 'approval' ? `default require ${writeEdictRequirement(approvers, threshold)}` : `default ${mode}`)
          }
        >
          Apply fallback
        </button>
      </div>
    </section>
  );
}

export function EdictBuilder({
  hub,
  source,
  onChange,
  disabled = false,
  identifierLocked = false,
  activeStep,
  allowedTypes,
  inputTypes = {},
  typeDraftCache,
  onPendingChange,
  onDetailChange,
  onValidityChange,
  onSource,
  onLeaveDetail,
  editTarget,
  onIntentChange
}: {
  hub: Hub;
  source: string;
  onChange: (source: string) => void;
  disabled?: boolean;
  identifierLocked?: boolean;
  activeStep: 'policy' | 'inputs' | 'rules';
  allowedTypes: string[];
  inputTypes?: Record<string, EdictType>;
  typeDraftCache?: Map<string, string>;
  onPendingChange: (pending: boolean) => void;
  onDetailChange: (detail: boolean) => void;
  onValidityChange: (valid: boolean) => void;
  onSource: (line?: number) => void;
  onLeaveDetail?: () => Promise<boolean>;
  editTarget?: PolicyIssue['target'];
  onIntentChange?: (intent: string) => void;
}) {
  const analysis = useMemo(() => analyzeEdict(source), [source]);
  const document = analysis.document;

  const [detail, setDetail] = useState<EdictBuilderDetail | null>(null);
  const [error, setError] = useState('');

  const [addingApprover, setAddingApprover] = useState(false);
  const [mainPending, setMainPending] = useState(false);
  const [approverPending, setApproverPending] = useState(false);

  const cache = useRef(new Map<string, string>());

  useEffect(() => {
    onDetailChange(Boolean(detail));
  }, [detail]);

  useEffect(() => {
    onPendingChange(mainPending || approverPending);
  }, [mainPending, approverPending]);

  useEffect(() => {
    if (editTarget?.kind === 'approver') {
      const declaration = document?.declarations.find(
        (item) => item.kind === 'approverDeclaration' && item.name === editTarget.name
      );

      if (declaration) setDetail({ kind: 'approver', declaration });
    }
  }, [editTarget]);

  useEffect(() => {
    onValidityChange(!analysis.issues.some((issue) => issue.stage === 'syntax'));
  }, [analysis]);

  useEffect(
    () => () => {
      onPendingChange(false);
      onDetailChange(false);
    },
    []
  );

  const close = () => {
    setDetail(null);
    setError('');
    setAddingApprover(false);
    setMainPending(false);
    setApproverPending(false);
    onPendingChange(false);
  };

  const commit = (next: string) => {
    const checked = analyzeEdict(next);
    const syntax = checked.issues.find((issue) => issue.stage === 'syntax');

    if (syntax) {
      setError(syntax.message);

      return;
    }

    onChange(next);
    close();
  };

  if (!document || analysis.issues.some((issue) => issue.stage === 'syntax')) {
    return (
      <section class="policy-reader-empty">
        <h2>Correct the source to use the builder</h2>
        <p>{analysis.issues[0]?.message ?? 'Add a complete authority document.'}</p>
        <button class="button" onClick={() => onSource(analysis.issues[0]?.line)}>
          Review source
        </button>
      </section>
    );
  }

  const apply = (text: string) => {
    if (detail?.kind === 'rule') {
      const next = detail.rule
        ? replaceEdictNode(source, detail.rule.node, text)
        : appendEdictRule(source, document, text);

      commit(next);

      return;
    }

    if (detail?.kind === 'fallback') {
      const fallback = document.rules.find((rule) => rule.effect === 'default');
      const next = fallback ? replaceEdictNode(source, fallback.node, text) : appendEdictRule(source, document, text);

      commit(next);

      return;
    }

    commit(replaceEdictDeclaration(source, document, detail?.declaration, text));
  };

  const addApprover = (text: string) => {
    const next = replaceEdictDeclaration(source, document, undefined, text);
    const checked = analyzeEdict(next);

    if (checked.issues.some((issue) => issue.stage === 'syntax')) {
      setError(checked.issues[0].message);

      return;
    }
    const previous = detail?.rule;

    if (previous) {
      setDetail({
        ...detail,
        rule: checked.document?.rules.find(
          (rule) => rule.label === previous.label && rule.effect === previous.effect
        )
      });
    }

    onChange(next);
    setAddingApprover(false);
    setApproverPending(false);
    setError('');
  };

  const cancelApprover = () => {
    setAddingApprover(false);
    setApproverPending(false);
    setError('');
  };

  const backFromDetail = async () => {
    if (addingApprover) {
      if (
        !approverPending ||
        (await confirmAction({
          title: 'Discard approver details?',
          description: 'The unfinished rule stays open.',
          confirmLabel: 'Discard',
          cancelLabel: 'Keep editing',
          destructive: true
        }))
      )
        cancelApprover();
    } else if (!onLeaveDetail || (await onLeaveDetail())) close();
  };

  const props = {
    document,
    declaration: detail?.declaration,
    onApply: apply,
    onCancel: close,
    onPendingChange: setMainPending
  };

  const onAddApprover = () => {
    setAddingApprover(true);
    setError('');
  };

  if (detail)
    return (
      <>
        <button type="button" class="back-link" onClick={backFromDetail}>
          <Icon name="back" size={16} />
          Back to{' '}
          {addingApprover
            ? detail.kind === 'fallback'
              ? 'fallback'
              : 'rule'
            : activeStep === 'inputs'
              ? 'inputs'
              : 'rules'}
        </button>
        {error && (
          <p class="field-error" role="alert">
            {error}
          </p>
        )}
        <fieldset disabled={disabled} class="edict-detail-container">
          <div hidden={addingApprover}>
            {detail.kind === 'input' || detail.kind === 'struct' ? (
              <EdictInputFields {...props} struct={detail.kind === 'struct'} />
            ) : detail.kind === 'rule' ? (
              <EdictRuleFields
                {...props}
                rule={detail.rule}
                effect={detail.effect}
                symbols={edictSymbols(document, inputTypes, document.policy?.to)}
                onAddApprover={onAddApprover}
              />
            ) : detail.kind === 'approver' ? (
              <EdictApproverFields {...props} hub={hub} usedNames={document.declarations.map((item) => item.name)} />
            ) : detail.kind === 'config' ? (
              <EdictNativeFields {...props} />
            ) : detail.kind === 'interface' ? (
              <EdictInterfaceFields {...props} />
            ) : detail.kind === 'fallback' ? (
              <FallbackFields {...props} onAddApprover={onAddApprover} />
            ) : (
              <EdictDefinitionFields {...props} kind={detail.kind} />
            )}
          </div>
          {addingApprover && (
            <EdictApproverFields
              hub={hub}
              usedNames={document.declarations.map((item) => item.name)}
              onApply={addApprover}
              onCancel={cancelApprover}
              onPendingChange={setApproverPending}
            />
          )}
        </fieldset>
      </>
    );

  const open = (detail: EdictBuilderDetail) => {
    setDetail(detail);
    setError('');
  };

  const remove = (declaration: EdictDeclaration | EdictRule) =>
    commit(editEdict(source, [{ ...declaration, text: '' }]));

  const declarationRow = (declaration: EdictDeclaration, kind: string) => (
    <div class="edict-build-row" key={declaration.from}>
      <div>
        <strong>{edictLabel(declaration.name || 'Request settings')}</strong>
        <p>
          {declaration.type ??
            (declaration.fields.length
              ? `${declaration.fields.length} fields`
              : kind === 'approver'
                ? 'Eligible credential'
                : kind === 'functionDeclaration'
                  ? 'Reusable function'
                  : kind === 'interface'
                    ? 'Native call interface'
                    : declaration.value?.slice(0, 100))}
        </p>
      </div>
      <button type="button" class="text-button" disabled={disabled} onClick={() => open({ kind, declaration })}>
        Edit
      </button>
      <button type="button" class="text-button" disabled={disabled} onClick={() => onSource(declaration.line)}>
        Source
      </button>
    </div>
  );

  return (
    <div class="edict-builder">
      {error && (
        <p class="field-error" role="alert">
          {error}
        </p>
      )}
      {activeStep === 'policy' ? (
        <IdentityFields
          key={source}
          source={source}
          document={document}
          disabled={disabled}
          identifierLocked={identifierLocked}
          allowedTypes={allowedTypes}
          cache={typeDraftCache ?? cache.current}
          onChange={commit}
          onPendingChange={setMainPending}
          onIntentChange={onIntentChange}
        />
      ) : activeStep === 'inputs' ? (
        <>
          <section class="edict-build-section">
            <div class="section-heading">
              <div>
                <h2>{EDICT_DECLARED_INPUTS[document.intent] ? 'Request fields' : 'Request settings'}</h2>
                <p>
                  {EDICT_DECLARED_INPUTS[document.intent]
                    ? 'Declare the values that rules can read.'
                    : (EDICT_NATIVE_UNITS[document.intent] ?? 'Inputs come from the signed artifact.')}
                </p>
              </div>
            </div>
            {EDICT_DECLARED_INPUTS[document.intent] &&
              document.declarations
                .filter((item) => item.kind === 'inputDeclaration')
                .map((item) => declarationRow(item, 'input'))}
            {document.intent !== 'custom' && (
              <>
                <button
                  type="button"
                  class="button"
                  disabled={disabled}
                  onClick={() =>
                    open({
                      kind: 'config',
                      declaration: document.declarations.find((item) => item.kind === 'configDeclaration')
                    })
                  }
                >
                  Edit request settings
                </button>
              </>
            )}
          </section>
          <section class="edict-build-section">
            <div class="section-heading">
              <div>
                <h2>Reusable record types</h2>
                <p>Use the same shape in fields, lists and maps.</p>
              </div>
              <button type="button" class="text-button" disabled={disabled} onClick={() => open({ kind: 'struct' })}>
                Add type
              </button>
            </div>
            {document.declarations
              .filter((item) => item.kind === 'dataStructDeclaration')
              .map((item) => declarationRow(item, 'struct'))}
          </section>
          {EDICT_NATIVE_MODULES[document.intent] && (
            <section class="edict-build-section">
              <div class="section-heading">
                <div>
                  <h2>{document.intent === 'solana.transaction' ? 'Program interfaces' : 'Contract interfaces'}</h2>
                  <p>Methods expose decoded parameters under the interface name.</p>
                </div>
                <button
                  type="button"
                  class="text-button"
                  disabled={disabled}
                  onClick={() => open({ kind: 'interface' })}
                >
                  Add interface
                </button>
              </div>
              {document.declarations
                .filter((item) => item.kind === 'extensionDeclaration')
                .map((item) => declarationRow(item, 'interface'))}
            </section>
          )}
        </>
      ) : (
        <>
          <section class="edict-build-section">
            <div class="section-heading">
              <div>
                <h2>Rules</h2>
                <p>A deny takes precedence. Every matching approval requirement applies.</p>
              </div>
            </div>
            {document.rules
              .filter((rule) => rule.effect !== 'default')
              .map((rule) => (
                <article class={`edict-rule-row ${rule.effect}`} key={rule.from}>
                  <div>
                    <span class="edict-rule-action">
                      {rule.effect === 'require' ? 'Require approval' : rule.effect === 'deny' ? 'Deny' : 'Allow'}
                    </span>
                    <h3>{edictLabel(rule.label)}</h3>
                    <p>
                      {rule.condition ? explainEdictExpression(rule.condition).text : 'Every request'}
                      {rule.requirement ? ' · ' + rule.requirement : ''}
                    </p>
                  </div>
                  <div class="edict-row-actions">
                    <button
                      type="button"
                      class="text-button"
                      disabled={disabled}
                      onClick={() => open({ kind: 'rule', rule })}
                    >
                      Edit
                    </button>
                    <button type="button" class="text-button" disabled={disabled} onClick={() => onSource(rule.line)}>
                      Source
                    </button>
                    <button type="button" class="text-button danger" disabled={disabled} onClick={() => remove(rule)}>
                      Remove
                    </button>
                  </div>
                </article>
              ))}
            <div class="edict-inline-actions">
              {(['allow', 'deny', 'require'] as const).map((effect) => (
                <button
                  type="button"
                  class="button"
                  disabled={disabled}
                  key={effect}
                  onClick={() => open({ kind: 'rule', effect })}
                >
                  {effect === 'require' ? 'Add approval requirement' : `Add ${effect} rule`}
                </button>
              ))}
            </div>
          </section>
          <section class="edict-build-section edict-fallback-summary">
            <div>
              <h2>When no rule matches</h2>
              <p>
                {document.rules.find((rule) => rule.effect === 'default')?.fallback === 'allow'
                  ? document.rules.some((rule) => rule.effect === 'default' && rule.requirement)
                    ? 'Allow after approval.'
                    : 'Allow the request.'
                  : 'Deny the request.'}
              </p>
            </div>
            <button type="button" class="text-button" disabled={disabled} onClick={() => open({ kind: 'fallback' })}>
              Edit fallback
            </button>
          </section>
          <section class="edict-build-section">
            <div class="section-heading">
              <div>
                <h2>Eligible approvers</h2>
                <p>Requirements select these credentials.</p>
              </div>
              <button type="button" class="text-button" disabled={disabled} onClick={() => open({ kind: 'approver' })}>
                Add approver
              </button>
            </div>
            {document.declarations
              .filter((item) => item.kind === 'approverDeclaration')
              .map((item) => declarationRow(item, 'approver'))}
          </section>
          <section class="edict-build-section">
            <div class="section-heading">
              <div>
                <h2>Values and functions</h2>
                <p>Name limits and reuse calculations across rules.</p>
              </div>
              <div class="edict-inline-actions">
                <button type="button" class="text-button" disabled={disabled} onClick={() => open({ kind: 'binding' })}>
                  Add value
                </button>
                <button
                  type="button"
                  class="text-button"
                  disabled={disabled}
                  onClick={() => open({ kind: 'functionDeclaration' })}
                >
                  Add function
                </button>
              </div>
            </div>
            {document.declarations
              .filter((item) => ['binding', 'functionDeclaration'].includes(item.kind))
              .map((item) => declarationRow(item, item.kind))}
          </section>
        </>
      )}
    </div>
  );
}
