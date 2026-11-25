import type { ComponentChildren } from 'preact';
import { useMemo, useState } from 'preact/hooks';
import type { EdictNode } from '../../model/edict.ts';
import type { Hub, OperationPolicy } from '../../model/hub.ts';
import type { SigningPolicyChange } from '../../model/review.ts';
import { edictLabel, explainEdictExpression } from '../../util/edict-explain.ts';
import { edictPdpFunctions } from '../../util/edict-functions.ts';
import { authorityDigest, pinnedAuthoritySource } from '../../util/key-authority.ts';
import { changedSigningConditions, policyName, signingRuleChanges } from '../../util/signing-policy-changes.ts';
import { useCopy } from '../../util/useCopy.ts';
import { useResource } from '../../util/useResource.ts';
import { useEdictApproverNames } from '../../util/useEdictApproverNames.ts';
import { Loading } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { Modal } from '../common/Modal.tsx';
import { Condition, EdictRuleReview } from '../policy/EdictExplanation.tsx';
import { PolicyExplanation } from '../policy/PolicyExplanation.tsx';
import { PolicySourceEditor } from '../policy/PolicySourceEditor.tsx';

type PolicySourceResource = ReturnType<typeof usePolicySource>;
type RuleDifference = NonNullable<ReturnType<typeof signingRuleChanges>>;

export function PolicyChangeViewer({ hub, change, onClose }: { hub: Hub; change: SigningPolicyChange; onClose: () => void }) {
  const policy = (change.after ?? change.before)!;

  return change.kind === 'updated' && change.before && change.after ? (
    <AuthorityComparison hub={hub} before={change.before} after={change.after} onClose={onClose} />
  ) : (
    <AuthorityViewer hub={hub} authority={policy} onClose={onClose} />
  );
}

function AuthorityViewer({ hub, authority, onClose }: { hub: Hub; authority: OperationPolicy; onClose: () => void }) {
  const [source, setSource] = useState(false);
  const resource = usePolicySource(hub, authority);

  return (
    <Modal
      title={policyName(authority)}
      onClose={onClose}
      wide
      className="operation-policy-viewer"
      dismissOnBackdrop
      resizeContent
      headerActions={resource.data && <SourceButton active={source} onClick={() => setSource(!source)} />}
    >
      <div class="modal-body">
        <AuthorityContent hub={hub} resource={resource} source={source} />
        <AuthorityReference reference={authority.reference} />
      </div>
    </Modal>
  );
}

function AuthorityComparison({ hub, before, after, onClose }: {
  hub: Hub;
  before: OperationPolicy;
  after: OperationPolicy;
  onClose: () => void;
}) {
  const [allRules, setAllRules] = useState(false);
  const previous = usePolicySource(hub, before);
  const proposed = usePolicySource(hub, after);
  const difference = useMemo(() => previous.data && proposed.data
    ? signingRuleChanges(previous.data, proposed.data) : null, [previous.data, proposed.data]);
  const currentChanges = allRules || !difference?.changes.length ? null : difference;
  const loading = previous.loading || proposed.loading;

  return (
    <Modal title={policyName(after)} onClose={onClose} wide className="operation-policy-viewer authority-comparison" dismissOnBackdrop resizeContent>
      <div class="modal-body">
        {difference?.settingsChanged && <p class="authority-comparison-note">Policy settings changed.</p>}
        {difference?.orderChanged && <p class="authority-comparison-note">Rule order changed.</p>}
        {difference && !difference.changes.length && !difference.settingsChanged && !difference.orderChanged &&
          <p class="authority-comparison-note">The rules match in both versions.</p>}
        <div class="authority-columns">
          <AuthorityColumn hub={hub} authority={before} resource={previous} difference={currentChanges} comparing={loading} previous />
          <AuthorityColumn hub={hub} authority={after} resource={proposed} difference={currentChanges} comparing={loading} />
        </div>
        {!!difference?.changes.length && (
          <button class="text-button authority-full-rules" type="button" onClick={() => setAllRules(!allRules)}>
            {allRules ? 'Show changes only' : 'Show all rules'}
          </button>
        )}
      </div>
    </Modal>
  );
}

function AuthorityColumn({ hub, authority, resource, difference, comparing, previous = false }: {
  hub: Hub;
  authority: OperationPolicy;
  resource: PolicySourceResource;
  difference: RuleDifference | null;
  comparing: boolean;
  previous?: boolean;
}) {
  const [source, setSource] = useState(false);
  const label = previous ? 'Previous' : 'Proposed';

  return (
    <section class="authority-column" aria-label={label}>
      <header>
        <div>
          <h3>{label}</h3>
          {authority.version && <p>Version {authority.version}</p>}
        </div>
        {resource.data && <SourceButton active={source} label={label.toLowerCase()} onClick={() => setSource(!source)} />}
      </header>
      {comparing && !source ? <Loading label="Comparing rules…" /> : (
        <AuthorityContent hub={hub} resource={resource} source={source}>
          {difference && <RuleChanges hub={hub} difference={difference} previous={previous} />}
        </AuthorityContent>
      )}
      <AuthorityReference reference={authority.reference} label={label.toLowerCase()} />
    </section>
  );
}

function AuthorityContent({ hub, resource, source, children }: {
  hub: Hub;
  resource: PolicySourceResource;
  source: boolean;
  children?: ComponentChildren;
}) {
  if (resource.loading) return <Loading label="Loading rules…" />;
  if (!resource.data) return <p class="secondary">Rules are unavailable for this authority reference.</p>;
  if (source) return <PolicySourceEditor {...resource.data} onChange={() => {}} roots={[]} issues={[]} compact readOnly />;

  return children || <PolicyExplanation hub={hub} {...resource.data} showType={false} />;
}

function SourceButton({ active, label, onClick }: { active: boolean; label?: string; onClick: () => void }) {
  const action = active ? 'View rules' : 'View source';

  return (
    <button class="text-button operation-policy-source" type="button"
      aria-label={label ? `${action} for ${label} version` : undefined} onClick={onClick}>
      {action}
    </button>
  );
}

function usePolicySource(hub: Hub, authority: OperationPolicy) {
  let path = '';

  try {
    path = `/v1/policies/registry/policy?tag=${encodeURIComponent(authorityDigest(authority.reference))}`;
  } catch {
    path = '';
  }

  return useResource(hub, path, (value) => pinnedAuthoritySource(value, authority.reference, authority.id, authority.version));
}

function RuleChanges({ hub, difference, previous }: { hub: Hub; difference: RuleDifference; previous: boolean }) {
  const document = previous ? difference.before : difference.after;
  const approverNames = useEdictApproverNames(hub, document.declarations);
  const external = new Set(edictPdpFunctions(document).map(({ name }) => name));
  const changes = difference.changes.flatMap(({ kind, before, after }) => {
    const rule = previous ? before : after;

    if (!rule) return [];

    const conditions = before && after ? changedSigningConditions(before, after) : null;
    const clauses = conditions && (previous ? conditions.removed : conditions.added);
    const status = kind === 'updated' ? 'Updated' : kind === 'added' ? 'Added' : 'Removed';

    return [(
      <section class="operation-rule-change" key={rule.from}>
        <header>
          <h4>{clauses ? edictLabel(rule.label) || 'Conditions' : 'Rule'}</h4>
          <span class="operation-policy-status" data-change={kind}>{status}</span>
        </header>
        {clauses ? (
          <ChangedConditions clauses={clauses} external={external} previous={previous} />
        ) : <EdictRuleReview rule={rule} external={external} approverNames={approverNames} showDecision />}
        {!!conditions?.unchanged && <p class="secondary">{conditions.unchanged} {conditions.unchanged === 1 ? 'condition' : 'conditions'} unchanged</p>}
      </section>
    )];
  });

  return <div class="operation-rule-changes">{changes.length ? changes : <p>No rules {previous ? 'removed' : 'added'}.</p>}</div>;
}

function ChangedConditions({ clauses, external, previous }: {
  clauses: EdictNode[];
  external: Set<string>;
  previous: boolean;
}) {
  return (
    <div class="operation-rule-conditions" data-previous={previous}>
      {clauses.map((clause) => <Condition key={clause.from} value={explainEdictExpression(clause, 0, external)} />)}
      {!clauses.length && <p>No conditions {previous ? 'removed' : 'added'}</p>}
    </div>
  );
}

function AuthorityReference({ reference, label }: { reference: string; label?: string }) {
  const copy = useCopy(reference, 'Could not copy the authority reference.');

  return (
    <div class="operation-policy-reference">
      <span class="secondary">Authority reference</span>
      <bdi title={reference}>{reference}</bdi>
      <button type="button" class="text-button operation-copy-action" aria-label={label ? `Copy ${label} authority reference` : 'Copy authority reference'}
        data-copied={copy.copied} onClick={copy.copy}>
        <Icon name={copy.copied ? 'check' : 'copy'} size={16} />{copy.copied ? 'Copied' : 'Copy'}
      </button>
      <span role="status" class={copy.error ? undefined : 'sr-only'}>{copy.copied ? 'Copied' : copy.error?.message}</span>
    </div>
  );
}
