import { useMemo } from 'preact/hooks';
import { POLICY_TYPE_LABELS } from '../../constant/policy.ts';
import { POLICY_FIELD_TYPE_LABELS } from '../../constant/policy-language.ts';
import type {
  PolicyApprovalExplanation,
  PolicyExpressionExplanation,
  PolicyRuleExplanation
} from '../../model/policy-document.ts';
import type { PolicyFormat } from '../../model/policy.ts';
import type { Hub } from '../../model/hub.ts';
import { lintPolicySource } from '../../util/policy.ts';
import { usePanelEntrance } from '../../util/usePanelEntrance.ts';
import { useApproverNames } from '../../util/useApproverNames.ts';
import {
  explainPolicyDocument,
  parsePolicyDocument,
  policyApproverName,
  policyDocumentLine,
  policyLabel,
  policyObject
} from '../../util/policy-document.ts';

function ApprovalGroup({ approval, approverName }: {
  approval: PolicyApprovalExplanation;
  approverName: (alias: string) => string;
}) {
  return (
    <div class="policy-reader-approval">
      <strong>
        {approval.valid
          ? `Wait for ${approval.threshold} of ${approval.approvers.length} ${approval.approvers.length === 1 ? 'approver' : 'approvers'}`
          : 'Approval group needs review'}
      </strong>
      <p>
        {approval.approvers.map(approverName).join(', ') || 'No approvers selected'}
      </p>
    </div>
  );
}

function Condition({ expression }: { expression: PolicyExpressionExplanation }) {
  return (
    <li class={expression.text ? '' : 'policy-reader-untranslated'}>
      {expression.text && <p>{expression.text}</p>}
      {expression.notes && expression.notes.length > 0 && (
        <ul class="field-note">
          {expression.notes.map((note) => (
            <li key={note}>{note}</li>
          ))}
        </ul>
      )}
      {!expression.text && (
        <details open>
          <summary>Original condition</summary>
          <pre class="policy-expression-source">{expression.source}</pre>
        </details>
      )}
    </li>
  );
}

function Rule({
  rule,
  onSource,
  approverName
}: {
  rule: PolicyRuleExplanation;
  onSource?: () => void;
  approverName: (alias: string) => string;
}) {
  return (
    <article class={`policy-reader-rule ${rule.effect}`}>
      <header>
        <div>
          <h3>{policyLabel(rule.id)}</h3>
        </div>
        {onSource && (
          <button class="text-button" onClick={onSource}>
            View source
          </button>
        )}
      </header>
      {rule.where.length ? (
        <>
          {rule.where.length > 1 && <p class="policy-reader-all">All conditions must match.</p>}
          <ul class="policy-reader-conditions">
            {rule.where.map((expression, index) => (
              <Condition key={index} expression={expression} />
            ))}
          </ul>
        </>
      ) : (
        <p class="policy-reader-all">
          Matches every request{rule.unless.length ? ' except the exclusions below' : ''}.
        </p>
      )}
      {rule.unless.length > 0 && (
        <section class="policy-reader-exclusions">
          <h4>Except when</h4>
          <p>Any match skips this rule; other rules still apply.</p>
          <ul class="policy-reader-conditions">
            {rule.unless.map((expression, index) => (
              <Condition key={index} expression={expression} />
            ))}
          </ul>
        </section>
      )}
      {rule.effect === 'allow' && rule.approvals && <ApprovalGroup approval={rule.approvals} approverName={approverName} />}
    </article>
  );
}

export function LegacyPolicyExplanation({
  hub,
  source,
  format,
  onSourceLine,
  showType = true,
  detail = false
}: {
  hub?: Hub;
  source: string;
  format: PolicyFormat;
  onSourceLine?: (line: number) => void;
  showType?: boolean;
  detail?: boolean;
}) {
  const parsed = useMemo(() => parsePolicyDocument(source, format), [source, format]);
  const issues = useMemo(() => lintPolicySource(source, format), [source, format]);
  const explanation = useMemo(() => (parsed.document ? explainPolicyDocument(parsed.document) : null), [parsed]);
  const aliases = policyObject(policyObject(parsed.document?.policy).approvers);
  const approvers = Object.entries(aliases).map(([alias, value]) => [alias, policyObject(value)] as const);
  const names = useApproverNames(hub, approvers.flatMap(([, { ref }]) => typeof ref === 'string' ? [ref] : []));
  const approverName = (alias: string) => {
    const ref = policyObject(aliases[alias]).ref;

    return typeof ref === 'string' ? (names.get(ref) ?? (ref.split('@')[0] || alias)) : policyApproverName(alias, aliases);
  };

  const panels = usePanelEntrance<HTMLDivElement>(detail && explanation && !issues.length ? true : null,
    ':scope > :is(.policy-reader-rules, .policy-reader-fallback, .policy-reader-inputs)');

  if (!parsed.document || issues.length)
    return (
      <section class="policy-reader-empty">
        <h2>Complete the policy to see how it behaves</h2>
        <p>{issues[0]?.message ?? parsed.issues[0]?.message ?? 'Add a valid policy document.'}</p>
        {onSourceLine && (
          <button class="button" onClick={() => onSourceLine(issues[0]?.line ?? 1)}>
            Review source
          </button>
        )}
      </section>
    );

  const document = parsed.document;

  if (!explanation) return null;

  const showTitle =
    explanation.title.toLowerCase() !== policyLabel(typeof document.id === 'string' ? document.id : '').toLowerCase();
  const fields = Object.entries(policyObject(policyObject(document.config).fields));
  const fallbackText =
    explanation.fallback === 'DENY'
      ? 'Deny the request'
      : explanation.fallback === 'ALLOW'
        ? 'Allow without policy approvals'
        : explanation.fallback === 'REQUIRES_APPROVAL'
          ? 'Wait for fallback approvals'
          : 'No valid fallback selected';

  const sourceAction = (rule: PolicyRuleExplanation) =>
    onSourceLine
      ? () => onSourceLine(policyDocumentLine(source, format, ['policy', rule.effect, rule.index]) ?? 1)
      : undefined;

  return (
    <div class="policy-reader" ref={panels}>
      {(showType || showTitle) && (
        <header class="policy-reader-identity">
          {showType && <p class="policy-reader-kind">{POLICY_TYPE_LABELS[explanation.type] ?? explanation.type}</p>}
          {showTitle && <h2>{explanation.title}</h2>}
        </header>
      )}
      {explanation.warnings.length > 0 && (
        <section class="policy-reader-warnings" aria-label="Points to review">
          <h3>Before you use this policy</h3>
          <ul>
            {explanation.warnings.map((warning) => (
              <li key={warning}>{warning}</li>
            ))}
          </ul>
        </section>
      )}
      {(explanation.type === 'ap2.mandate' || explanation.type === 'mcintent.mandate') && (
        <p class="field-note">
          Each action must pass these rules. One denied action blocks the request; all required confirmations apply.
        </p>
      )}
      <section class="policy-reader-rules" data-effect="allow">
        <div class="policy-reader-section-head">
          <h2>Allowed requests</h2>
          {explanation.allow.length > 1 && (
            <p>
              Any matching rule can allow the request.
              {explanation.allow.some((rule) => rule.approvals) &&
                ' Confirmations from every matching rule are required.'}
            </p>
          )}
        </div>
        {explanation.allow.length ? (
          <div class="policy-reader-rule-group">
            {explanation.allow.map((rule) => (
              <Rule key={rule.id} rule={rule} onSource={sourceAction(rule)} approverName={approverName} />
            ))}
          </div>
        ) : (
          <p class="policy-reader-no-rules">No allow rules.</p>
        )}
      </section>
      {explanation.deny.length > 0 && (
        <section class="policy-reader-rules" data-effect="deny">
          <div class="policy-reader-section-head">
            <h2>Blocked requests</h2>
            <p>Any matching rule blocks the request. Confirmations cannot override it.</p>
          </div>
          <div class="policy-reader-rule-group">
            {explanation.deny.map((rule) => (
              <Rule key={rule.id} rule={rule} onSource={sourceAction(rule)} approverName={approverName} />
            ))}
          </div>
        </section>
      )}
      <section class="policy-reader-fallback">
        <h2>Unmatched requests</h2>
        <p>
          If no rule matches: <strong>{fallbackText.toLowerCase()}.</strong>
        </p>
        {explanation.fallback === 'REQUIRES_APPROVAL' && explanation.fallbackApprovals && (
          <ApprovalGroup approval={explanation.fallbackApprovals} approverName={approverName} />
        )}
      </section>
      {fields.length > 0 && (
        <section class="policy-reader-inputs">
          <h2>Request fields</h2>
          <dl>
            {fields.map(([name, value]) => {
              const field = policyObject(value);

              return (
                <div key={name}>
                  <dt>{policyLabel(name)}</dt>
                  <dd>
                    {POLICY_FIELD_TYPE_LABELS[String(field.type)] ?? String(field.type ?? 'Unspecified type')}
                    {field.required === false ? ' · Optional' : ' · Required'}
                    {field.default !== undefined
                      ? ` · Default: ${typeof field.default === 'string' ? field.default : JSON.stringify(field.default)}`
                      : ''}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}
      {approvers.length > 0 && (
        <section class="policy-reader-inputs">
          <h2>Approvers</h2>
          <dl>
            {approvers.map(([name, approver]) => {
              return (
                <div key={name}>
                  <dt>{approverName(name)}</dt>
                  <dd>
                    {typeof approver.ref === 'string' ? (
                      <>
                        <span>{approver.ref.split('@')[0]}</span>
                        <details>
                          <summary>Pinned identity</summary>
                          <p class="break-word">{approver.ref}</p>
                        </details>
                      </>
                    ) : (
                      <>
                        <span>
                          {typeof approver.id === 'string' ? approver.id : name} ·{' '}
                          {typeof approver.algorithm === 'string' ? approver.algorithm : 'Public key'}
                        </span>
                        <details>
                          <summary>Verification key</summary>
                          <p class="break-word">
                            {typeof approver.publicKey64 === 'string'
                              ? approver.publicKey64
                              : 'Review this approver configuration.'}
                          </p>
                        </details>
                      </>
                    )}
                  </dd>
                </div>
              );
            })}
          </dl>
        </section>
      )}
    </div>
  );
}
