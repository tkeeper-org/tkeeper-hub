import { useState } from 'preact/hooks';
import { INTENT_LIST_THRESHOLD } from '../../constant/transaction-preview.ts';
import type { Hub, OperationPolicy, OperationPolicyBaseline } from '../../model/hub.ts';
import type { PolicyChangeKind, SigningPolicyChange } from '../../model/review.ts';
import { policyName, signingPolicyChanges } from '../../util/signing-policy-changes.ts';
import { Icon } from '../common/Icon.tsx';
import { ListRows } from '../common/ListRows.tsx';
import { MotionRegion } from '../common/MotionRegion.tsx';
import { AuthorityIcon } from '../policy/AuthorityIcon.tsx';
import { IntentListReview } from './IntentListReview.tsx';
import { PolicyChangeViewer } from './PolicyChangeViewer.tsx';

const POLICY_CHANGE_LABELS: Record<PolicyChangeKind, string> = {
  added: 'Added',
  updated: 'Updated',
  removed: 'Removed',
  unchanged: 'Unchanged',
  proposed: 'Proposed'
};

export function OperationPolicies({ hub, policies, replacement = false, baseline, loading = false }: {
  hub: Hub;
  policies: OperationPolicy[];
  replacement?: boolean;
  baseline?: OperationPolicyBaseline | null;
  loading?: boolean;
}) {
  const [selected, setSelected] = useState<SigningPolicyChange | null>(null);
  const [showUnchanged, setShowUnchanged] = useState(false);
  const before = replacement ? baseline?.policies ?? null : [];
  const changes = signingPolicyChanges(before, policies);
  const changed = changes.filter(({ kind }) => kind !== 'unchanged');
  const unchanged = changes.filter(({ kind }) => kind === 'unchanged');
  const visible = changed.length && !showUnchanged ? changed : [...changed, ...unchanged];
  const list = (rows: SigningPolicyChange[]) => (
    <ListRows as="ul" class="operation-policy-list" role="list">
      {rows.map((change) => (
        <PolicyRow key={(change.after ?? change.before)!.reference} change={change} showStatus={replacement} onSelect={setSelected} />
      ))}
    </ListRows>
  );

  return (
    <section class="operation-policies" aria-label="Authorities">
      <div class="operation-policy-intro">
        <span class="operation-policy-symbol"><Icon name="signature" size={20} /></span>
        <div>
          <h2>Authorities</h2>
          <p>{summary(replacement, baseline, changed, unchanged.length, loading, policies.length)}</p>
        </div>
      </div>
      {visible.length > 0 && (
        <MotionRegion observe>
          <IntentListReview title="Authorities" count={visible.length}
            summary={list(visible.slice(0, INTENT_LIST_THRESHOLD - 2))}>
            {() => list(visible)}
          </IntentListReview>
        </MotionRegion>
      )}
      {changed.length > 0 && unchanged.length > 0 && (
        <button class="text-button operation-policy-more" type="button" aria-expanded={showUnchanged} onClick={() => setShowUnchanged(!showUnchanged)}>
          {showUnchanged ? 'Hide unchanged authorities' : `Show ${unchanged.length} unchanged`}
        </button>
      )}
      {selected && <PolicyChangeViewer hub={hub} change={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}

function summary(
  replacement: boolean, baseline: OperationPolicyBaseline | null | undefined, changes: SigningPolicyChange[],
  unchanged: number, loading: boolean, count: number
): string {
  if (!replacement) return count === 1 ? '1 authority for this key' : `${count} authorities for this key`;
  if (loading) return 'Loading authorities…';
  if (!baseline) return 'Previous authorities are unavailable for this request.';
  if (!changes.length) return 'No authority changes';

  const totals = (['added', 'updated', 'removed'] as const).flatMap((kind) => {
    const count = changes.filter((change) => change.kind === kind).length;

    return count ? [`${count} ${kind}`] : [];
  });

  if (unchanged) totals.push(`${unchanged} unchanged`);

  return totals.join(' · ');
}

function PolicyRow({ change, showStatus, onSelect }: {
  change: SigningPolicyChange;
  showStatus: boolean;
  onSelect: (change: SigningPolicyChange) => void;
}) {
  const policy = (change.after ?? change.before)!;
  const version = change.kind === 'updated'
    ? `${policyVersion(change.before!)} → ${policyVersion(policy)}` : policyVersion(policy);
  const content = (
    <>
      <AuthorityIcon type={policy.reference === 'arbitrary' ? 'arbitrary' : policy.type} />
      <span class="operation-policy-name">
        <strong><bdi>{policyName(policy)}</bdi></strong>
        {version && <span class="secondary" title={policy.reference}>{version}</span>}
      </span>
      {showStatus && <span class="operation-policy-status" data-change={change.kind}>{POLICY_CHANGE_LABELS[change.kind]}</span>}
    </>
  );

  return (
    <li>
      {policy.reference === 'arbitrary' ? <div class="operation-policy-row">{content}</div> : (
        <button
          class="operation-policy-row"
          type="button"
          aria-haspopup="dialog"
          onClick={(event) => {
            event.currentTarget.focus();
            onSelect(change);
          }}
        >
          {content}
          <Icon name="chevron" size={16} />
        </button>
      )}
    </li>
  );
}

function policyVersion(policy: OperationPolicy): string {
  if (policy.version) return `Version ${policy.version}`;
  if (policy.reference === 'arbitrary') return '';

  const digest = policy.reference.slice(policy.reference.lastIndexOf(':') + 1);

  return `${digest.slice(0, 8)}…${digest.slice(-4)}`;
}
