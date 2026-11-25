import type { CreatedApproverInvitation } from '../../model/approval.ts';
import { text } from '../../util/json.ts';
import { dateTime } from '../../util/operation.ts';
import { remainingApprovalTime } from '../../util/approval.ts';
import { useServerClock } from '../../util/useServerClock.ts';
import { useCopy } from '../../util/useCopy.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';

export function InvitationReady({ value, onBack }: { value: CreatedApproverInvitation; onBack: () => void }) {
  const now = useServerClock(value.serverTime);
  const expiresAt = Date.parse(value.expiresAt);
  const expired = expiresAt <= now;

  const url = `${window.location.origin}/invite#${encodeURIComponent(value.token)}`;

  const clipboard = useCopy(expired ? '' : url, 'Could not copy the link. Select it and copy manually.');

  return (
    <>
      <button class="back-link" onClick={onBack}>
        Approvers
      </button>
      <header class="page-head">
        <div>
          <h1>{expired ? 'Invitation expired' : 'Invitation ready'}</h1>
          {!expired && <p>Send this link to {text(value.metadata.displayName, 'your approver')}.</p>}
        </div>
      </header>
      <section class="panel">
        <div class="panel-body">
          {expired ? (
            <Notice>Create a new invitation to register this person’s passkey.</Notice>
          ) : (
            <>
              <p>They’ll register their own passkey before they can approve requests.</p>
              <label class="field invitation-link">
                Invitation link
                <input value={url} readOnly onFocus={(event) => event.currentTarget.select()} />
              </label>
              <p class="field-note">
                <span role="timer" aria-live="off">
                  Use within {remainingApprovalTime(expiresAt, now)}
                </span>{' '}
                · expires {dateTime(value.expiresAt)}. The link can be used once.
              </p>
            </>
          )}
          <ErrorNotice error={clipboard.error} />
          {!expired && (
            <div class="task-actions">
              <a class="button" href={url}>
                Open invitation
              </a>
              <button type="button" class="button primary" onClick={clipboard.copy}>
                {clipboard.copied ? 'Copied' : 'Copy invitation link'}
              </button>
            </div>
          )}
        </div>
      </section>
    </>
  );
}
