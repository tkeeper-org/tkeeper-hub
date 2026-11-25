import { POLICY_WRITE_REASON } from '../../constant/permissions.ts';
import type { PolicyDraft } from '../../model/policy.ts';
import { ActionButton } from '../common/ActionButton.tsx';

export function PolicyDraftSummary({
  saved,
  versionLabel,
  dirty,
  matchesPublished,
  latestPublishedLabel,
  checkingPublication = false
}: {
  saved: boolean;
  versionLabel: string;
  dirty: boolean;
  matchesPublished: boolean;
  latestPublishedLabel: string | null;
  checkingPublication?: boolean;
}) {
  const published = !dirty && matchesPublished;
  const status = !saved ? 'Unsaved draft' : dirty ? 'Unsaved changes' : published ? 'Published' : 'Saved draft';

  return (
    <section class="policy-revision-summary" aria-label="Authority status">
      {(!saved || dirty || !checkingPublication) && (
        <h2 class="authority-revision-state" data-published={published || undefined}>
          {status}
        </h2>
      )}
      <dl>
        <div>
          <dt>Version label</dt>
          <dd>{versionLabel || '—'}</dd>
        </div>
        {latestPublishedLabel && (!published || latestPublishedLabel !== versionLabel) && (
          <div>
            <dt>Latest published label</dt>
            <dd>{latestPublishedLabel}</dd>
          </div>
        )}
      </dl>
    </section>
  );
}

export function PolicyDraftConflict({
  draft,
  busy,
  fieldsPending,
  canWrite,
  onUseNewer,
  onSaveEdits
}: {
  draft: PolicyDraft;
  busy: boolean;
  fieldsPending: boolean;
  canWrite: boolean;
  onUseNewer: () => void;
  onSaveEdits: () => void;
}) {
  return (
    <div class="policy-conflict">
      <h2>A newer draft is available</h2>
      <p>Someone saved this draft while you were editing. Review the newer draft before replacing it.</p>
      <details>
        <summary>View the newer source</summary>
        <pre class="policy-source-preview">{draft.source}</pre>
      </details>
      <div class="notice-actions">
        <button class="button" disabled={busy || fieldsPending} onClick={onUseNewer}>
          Use the newer draft
        </button>
        <ActionButton
          class="button primary"
          reason={!canWrite ? POLICY_WRITE_REASON : undefined}
          disabled={busy}
          onClick={onSaveEdits}
        >
          Save my edits
        </ActionButton>
      </div>
    </div>
  );
}
