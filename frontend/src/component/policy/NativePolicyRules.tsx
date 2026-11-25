import { Select } from '../common/Select.tsx';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { POLICY_EXAMPLE_APPROVER_PUBLIC_KEY, POLICY_EXAMPLE_APPROVER_WARNING } from '../../constant/policy-builder.ts';
import type { Hub, JsonObject } from '../../model/hub.ts';
import type { NativeRuleDraft, NativeRuleLocation } from '../../model/policy-rule-builder.ts';
import type { PolicyFormat } from '../../model/policy.ts';
import { text } from '../../util/json.ts';
import { explainPolicyExpression, parsePolicyDocument, policyLabel, policyObject } from '../../util/policy-document.ts';
import { readNativeRule, writeNativeRule } from '../../util/policy-rule-builder.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { PolicyConditionComposer } from './PolicyConditionComposer.tsx';
import { useApproverRegistry } from '../../util/useApproverRegistry.ts';

export function NativePolicyRules({
  source,
  format,
  hub,
  disabled,
  onChange,
  onValidityChange,
  onPendingChange,
  onDetailChange,
  overviewHeader
}: {
  source: string;
  format: PolicyFormat;
  hub: Hub;
  disabled?: boolean;
  onChange: (source: string, format: PolicyFormat) => void;
  onValidityChange?: (valid: boolean) => void;
  onPendingChange?: (pending: boolean) => void;
  onDetailChange?: (detail: boolean) => void;
  overviewHeader?: ComponentChildren;
}) {
  const initial = parsePolicyDocument(source, format).document;

  const [document, setDocument] = useState(initial);
  const [location, setLocation] = useState<NativeRuleLocation | null>(null);
  const [draft, setDraft] = useState<NativeRuleDraft | null>(null);
  const [composer, setComposer] = useState<{ group: 'where' | 'unless'; index: number | null } | null>(null);

  const [error, setError] = useState<Error | null>(null);
  const [invalid, setInvalid] = useState(false);

  const emitted = useRef(source);

  const registry = useApproverRegistry(hub);
  const pending = invalid || composer !== null;

  useUnsavedChanges(pending);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [location?.outcome, location?.index, composer?.group, composer?.index, Boolean(composer)]);

  useLayoutEffect(() => {
    if (source === emitted.current) return;

    const next = parsePolicyDocument(source, format).document;
    const selection = draft ? selectedRule(next, draft.id) : { location: null, draft: null };

    setDocument(next);
    setLocation(selection.location);
    setDraft(selection.draft);
    setComposer(null);
    setInvalid(false);
    setError(null);
  }, [source, format]);

  useLayoutEffect(() => {
    onValidityChange?.(!pending);
    onPendingChange?.(pending);
  }, [pending, onValidityChange, onPendingChange]);

  useLayoutEffect(
    () => () => {
      onValidityChange?.(true);
      onPendingChange?.(false);
    },
    [onValidityChange, onPendingChange]
  );

  useLayoutEffect(() => {
    onDetailChange?.(location !== null);
  }, [location, onDetailChange]);

  useLayoutEffect(
    () => () => {
      onDetailChange?.(false);
    },
    [onDetailChange]
  );

  if (!document) return <Notice tone="danger">Complete the document in Source before editing its rules.</Notice>;

  const policy = policyObject(document.policy);
  const aliases = policyObject(policy.approvers);
  const unknownGroups = ['allow', 'deny'].some(
    (group) =>
      policy[group] !== undefined &&
      (!Array.isArray(policy[group]) ||
        policy[group].some((value) => !value || typeof value !== 'object' || Array.isArray(value)))
  );

  if (unknownGroups) {
    return <Notice tone="danger">The rule groups have an invalid format. Correct them in Source.</Notice>;
  }

  try {
    for (const group of ['allow', 'deny']) {
      const rows = policy[group];

      if (!Array.isArray(rows)) continue;

      for (const row of rows) readNativeRule(row);
    }
  } catch (failure) {
    return <Notice tone="danger">{(failure as Error).message}</Notice>;
  }

  function emit(next: JsonObject) {
    const nextSource = JSON.stringify(next, null, 2) + '\n';

    emitted.current = nextSource;
    setDocument(next);

    onChange(nextSource, 'JSON');
    setError(null);
    setInvalid(false);
  }

  function open(nextLocation: NativeRuleLocation) {
    const rows = policy[nextLocation.outcome];

    if (!Array.isArray(rows)) return;

    setLocation(nextLocation);
    setDraft(readNativeRule(rows[nextLocation.index]));
    setError(null);
  }

  function change(next: NativeRuleDraft, nextAliases?: JsonObject) {
    setDraft(next);

    if (!location) return;

    try {
      emit(writeNativeRule(document!, location, next, nextAliases));
    } catch (failure) {
      setError(failure as Error);
      setInvalid(true);
    }
  }

  function add(outcome: 'allow' | 'deny') {
    const rows = Array.isArray(policy[outcome]) ? policy[outcome] : [];
    let index = 1;
    const prefix = outcome === 'allow' ? 'Allow request' : 'Block request';

    while (
      ['allow', 'deny'].some((group) =>
        (Array.isArray(policy[group]) ? policy[group] : []).some(
          (value) => policyObject(value).id === `${prefix} ${index}`
        )
      )
    )
      index++;

    const row = { id: `${prefix} ${index}`, where: ['false'] };

    emit({ ...document!, policy: { ...policy, [outcome]: [...rows, row] } });
    setLocation({ outcome, index: rows.length });
    setDraft(readNativeRule(row));
  }

  function remove() {
    if (!location) return;

    const values = policy[location.outcome];
    const rows = Array.isArray(values) ? values : [];

    emit({
      ...document!,
      policy: { ...policy, [location.outcome]: rows.filter((_, index) => index !== location.index) }
    });
    setDraft(null);
    setLocation(null);
    setComposer(null);
  }

  function approval(alias: string, selected: boolean) {
    if (!draft) return;

    const nextAliases = { ...aliases };
    let key = alias;

    if (alias.startsWith('ref:')) {
      const ref = alias.slice(4);

      key = Object.keys(aliases).find((name) => policyObject(aliases[name]).ref === ref) ?? '';

      if (!key) {
        let index = 1;

        while (nextAliases[`reviewer${index}`]) index++;

        key = `reviewer${index}`;
        nextAliases[key] = { ref };
      }
    }

    const names = selected ? [...new Set([...draft.approvers, key])] : draft.approvers.filter((name) => name !== key);

    change(
      {
        ...draft,
        approvers: names,
        threshold: String(Math.min(Math.max(1, names.length), Number(draft.threshold) || 1))
      },
      nextAliases
    );
  }

  const options = Object.entries(aliases).map(([alias, value]) => ({
    alias,
    name: text(policyObject(policyObject(value).metadata).displayName, policyLabel(alias)),
    description:
      policyObject(value).publicKey64 === POLICY_EXAMPLE_APPROVER_PUBLIC_KEY
        ? 'Example key — replace before use'
        : policyObject(value).ref
          ? 'Registered approver'
          : 'Public key stored in this policy'
  }));

  registry.rows.forEach((row) => {
    const ref = text(row.ref, '');

    if (!ref || Object.values(aliases).some((value) => policyObject(value).ref === ref)) return;

    options.push({
      alias: `ref:${ref}`,
      name: text(policyObject(row.metadata).displayName, text(row.id)),
      description: 'Registered approver'
    });
  });

  const expression = (value: string) => explainPolicyExpression(value, document).text;

  const canComposeCondition = composer && draft && location;

  if (canComposeCondition)
    return (
      <fieldset class="native-policy-rules policy-condition-screen" disabled={disabled}>
        <PolicyConditionComposer
          key={`${composer.group}-${composer.index}`}
          document={document}
          initial={composer.index === null ? undefined : draft[composer.group][composer.index]}
          onCancel={() => setComposer(null)}
          onSave={(value) => {
            const next = [...draft[composer.group]];

            if (composer.index === null) next.push(value);
            else next[composer.index] = value;

            change({ ...draft, [composer.group]: next });
            setComposer(null);
          }}
        />
      </fieldset>
    );

  if (!draft || !location)
    return (
      <div class="policy-rules-overview">
        {overviewHeader}
        <fieldset class="native-policy-rules" disabled={disabled}>
          <header class="section-heading">
            <div>
              <h2>Which requests can proceed?</h2>
              <p>A request needs a matching allow rule. Any matching block takes priority.</p>
            </div>
          </header>
          {(['allow', 'deny'] as const).map((outcome) => {
            const rows = Array.isArray(policy[outcome]) ? policy[outcome] : [];

            return (
              <section class="policy-rule-group" key={outcome}>
                <div class="section-heading">
                  <h3>{outcome === 'allow' ? 'Allow rules' : 'Block rules'}</h3>
                  <button type="button" class="button" onClick={() => add(outcome)}>
                    <Icon name="plus" size={15} />
                    {outcome === 'allow' ? 'Add allow rule' : 'Add block rule'}
                  </button>
                </div>
                {rows.length ? (
                  <div class="policy-rule-overview-list">
                    {rows.map((value, index) => {
                      const rule = readNativeRule(value);

                      return (
                        <button
                          type="button"
                          class="policy-rule-overview-row"
                          key={index}
                          onClick={() => open({ outcome, index })}
                        >
                          <span>
                            <strong>{policyLabel(rule.id)}</strong>
                            <span>
                              {rule.mode === 'disabled'
                                ? 'Disabled'
                                : rule.mode === 'always'
                                  ? 'Every request'
                                  : `${rule.where.length} ${rule.where.length === 1 ? 'condition' : 'conditions'}`}
                              {rule.approvers.length ? ` · ${rule.threshold} approvals required` : ''}
                            </span>
                            {rule.mode === 'conditions' && rule.where[0] && expression(rule.where[0]) && (
                              <span>
                                {expression(rule.where[0])}
                                {rule.where.length > 1 ? ` + ${rule.where.length - 1} more` : ''}
                              </span>
                            )}
                          </span>
                          <Icon name="chevron" size={17} />
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p class="secondary">
                    {outcome === 'allow'
                      ? 'No allow rules. Requests are blocked unless the fallback allows them.'
                      : 'No explicit blocks. Requests still need to satisfy the allow rules.'}
                  </p>
                )}
              </section>
            );
          })}
          <div class="builder-default">
            <Icon name="lock" size={18} />
            <div>
              <strong>{policy.fallback === 'DENY' ? 'Everything else is blocked' : 'Fallback'}</strong>
              <p>
                {policy.fallback === 'DENY'
                  ? 'No allow rule matched: deny the request.'
                  : `The existing fallback is ${String(policy.fallback)}. Review it in Source.`}
              </p>
            </div>
          </div>
        </fieldset>
      </div>
    );

  return (
    <fieldset class="native-policy-rules policy-rule-screen" disabled={disabled}>
      <button
        type="button"
        class="text-button back-link"
        onClick={() => {
          setLocation(null);
          setDraft(null);
          setError(null);
          setInvalid(false);
        }}
      >
        <Icon name="arrow" size={16} />
        All rules
      </button>
      <header class="builder-card-head">
        <h2>{location.outcome === 'allow' ? 'Allow rule' : 'Block rule'}</h2>
        <button type="button" class="text-button danger-text" onClick={remove}>
          Remove rule
        </button>
      </header>
      <label class="field">
        Rule name
        <input value={draft.id} onInput={(event) => change({ ...draft, id: event.currentTarget.value })} />
      </label>
      <label class="field">
        Apply this rule to
        <Select
          disabled={composer !== null}
          value={draft.mode}
          onChange={(event) => change({ ...draft, mode: event.currentTarget.value as NativeRuleDraft['mode'] })}
        >
          <option value="disabled">No requests — rule disabled</option>
          <option value="conditions">Requests matching every condition below</option>
          <option value="always">Every request</option>
        </Select>
      </label>
      {draft.mode === 'always' && (
        <Notice tone="danger">
          {location.outcome === 'allow'
            ? 'This rule allows every request that no block rule denies. Approval requirements still apply.'
            : 'This rule blocks every request.'}
        </Notice>
      )}
      {draft.mode === 'disabled' && <p class="field-note">Conditions are kept while this rule is disabled.</p>}
      {(['where', 'unless'] as const)
        .filter((group) => group !== 'where' || draft.mode !== 'always')
        .map((group) => {
          const content = (
            <>
              {group === 'unless' && (
                <p class="field-note">
                  An exception stops only this rule matching. Other allow rules can still permit the request.
                </p>
              )}
              {draft[group].map((value, index) => {
                const meaning = expression(value);

                return (
                  <article class="native-condition-row" key={index}>
                    {meaning ? <p>{meaning}</p> : <pre class="policy-expression-source">{value}</pre>}
                    <div>
                      <button type="button" class="text-button" onClick={() => setComposer({ group, index })}>
                        Edit condition
                      </button>
                      <button
                        type="button"
                        class="text-button danger-text"
                        onClick={() => change({ ...draft, [group]: draft[group].filter((_, item) => item !== index) })}
                      >
                        Remove
                      </button>
                    </div>
                    {meaning && (
                      <details>
                        <summary>Exact condition</summary>
                        <pre class="policy-expression-source">{value}</pre>
                      </details>
                    )}
                  </article>
                );
              })}
              <button type="button" class="button" onClick={() => setComposer({ group, index: null })}>
                <Icon name="plus" size={15} />
                {group === 'where' ? 'Add condition' : 'Add exception'}
              </button>
            </>
          );

          return group === 'unless' ? (
            <details class="policy-rule-disclosure" open={draft.unless.length > 0} key={group}>
              <summary>Exceptions{draft.unless.length ? ` (${draft.unless.length})` : ''}</summary>
              {content}
            </details>
          ) : (
            <section class="native-condition-group" key={group}>
              <h3>Every condition must match</h3>
              {content}
            </section>
          );
        })}
      {location.outcome === 'allow' && (
        <details class="builder-approvals policy-rule-disclosure" open={draft.approvers.length > 0}>
          <summary>
            {draft.approvers.length
              ? `Approvals: ${draft.threshold} of ${draft.approvers.length}`
              : 'Require approvals'}
          </summary>
          <p class="field-note">With nobody selected, this rule adds no approval requirement.</p>
          {draft.approvers.some(
            (alias) => policyObject(aliases[alias]).publicKey64 === POLICY_EXAMPLE_APPROVER_PUBLIC_KEY
          ) && <Notice tone="danger">{POLICY_EXAMPLE_APPROVER_WARNING}</Notice>}
          <div class="builder-approvers">
            {options.map((option) => (
              <label class="builder-approver" key={option.alias}>
                <input
                  type="checkbox"
                  checked={draft.approvers.includes(option.alias)}
                  onChange={(event) => approval(option.alias, event.currentTarget.checked)}
                />
                <span>
                  <strong>{option.name}</strong>
                  <span>{option.description}</span>
                </span>
              </label>
            ))}
          </div>
          <ErrorNotice error={registry.error} />
          <button type="button" class="text-button" onClick={registry.reload}>
            Refresh approvers
          </button>
          {draft.approvers.length > 0 && (
            <label class="field builder-threshold">
              Approvals required
              <input
                type="number"
                min="1"
                max={draft.approvers.length}
                step="1"
                value={draft.threshold}
                onInput={(event) => change({ ...draft, threshold: event.currentTarget.value })}
              />
            </label>
          )}
        </details>
      )}
      <ErrorNotice error={error} />
      <div class="builder-step-actions">
        <button
          type="button"
          class="button primary"
          disabled={pending}
          onClick={() => {
            setLocation(null);
            setDraft(null);
            setError(null);
            setInvalid(false);
          }}
        >
          Done
          <Icon name="check" size={16} />
        </button>
      </div>
    </fieldset>
  );
}

function selectedRule(
  document: JsonObject | null,
  preferredId?: string
): { location: NativeRuleLocation | null; draft: NativeRuleDraft | null } {
  const policy = policyObject(document?.policy);

  for (const outcome of ['allow', 'deny'] as const) {
    const rows = Array.isArray(policy[outcome]) ? policy[outcome] : [];
    const index = preferredId ? rows.findIndex((row) => policyObject(row).id === preferredId) : rows.length ? 0 : -1;

    if (index < 0) continue;

    try {
      return { location: { outcome, index }, draft: readNativeRule(rows[index]) };
    } catch {
      return { location: null, draft: null };
    }
  }

  return preferredId ? selectedRule(document) : { location: null, draft: null };
}
