import { useEffect, useRef, useState } from 'preact/hooks';
import { APPROVAL_REASONS, REGISTRATION_RETRY_STATUSES } from '../../constant/approval.ts';
import { ApiError } from '../../exception/ApiError.ts';
import type { Hub, JsonObject } from '../../model/hub.ts';
import { text } from '../../util/json.ts';
import { approverInvitation, enrollmentAction } from '../../util/approver.ts';
import { remainingApprovalTime } from '../../util/approval.ts';
import { POLL_INTERVAL_MS } from '../../constant/ui.ts';
import { useServerClock } from '../../util/useServerClock.ts';
import { useResource } from '../../util/useResource.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { finishSecurityKeyRegistration, registerSecurityKey } from '../../service/PasskeyService.ts';

export function InvitationEnrollment({ hub, token, onDone }: { hub: Hub; token: string; onDone: () => void }) {
  const path = `/v1/approvers/invitations/${encodeURIComponent(token)}`;

  const invitation = useResource(hub, path, approverInvitation, POLL_INTERVAL_MS);

  const [busy, setBusy] = useState(false);
  const [registered, setRegistered] = useState(false);

  const [unknown, setUnknown] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const pending = useRef(false);
  const finishBody = useRef<JsonObject | null>(null);
  const controller = useRef(new AbortController());

  const now = useServerClock(invitation.data?.serverTime, invitation.reload);

  const value = invitation.data;
  const action = value ? enrollmentAction(value, finishBody.current !== null, now) : null;
  const complete = registered || action === 'DONE';

  useEffect(() => () => controller.current.abort(), []);

  useUnsavedChanges(!complete && (busy || finishBody.current !== null));

  async function enroll() {
    if (pending.current || unknown) return;

    pending.current = true;
    setBusy(true);
    setError(null);

    try {
      const signal = controller.current.signal;

      if (finishBody.current) {
        await finishSecurityKeyRegistration(hub, finishBody.current, signal);
      } else {
        await registerSecurityKey(hub, { invitationToken: token }, signal, (body) => {
          finishBody.current = body;
        });
      }

      if (!controller.current.signal.aborted) setRegistered(true);
    } catch (failure) {
      if (!controller.current.signal.aborted) {
        setError(failure as Error);
        setUnknown(failure instanceof ApiError && (failure.unknownOutcome || finishBody.current !== null));
      }
    } finally {
      pending.current = false;

      if (!controller.current.signal.aborted) setBusy(false);
    }
  }

  async function checkRegistration() {
    if (pending.current) return;

    const rejectedCredential =
      error instanceof ApiError && !error.unknownOutcome && REGISTRATION_RETRY_STATUSES.includes(error.status);

    pending.current = true;
    setBusy(true);
    setError(null);

    try {
      const response = await hub.request(path, { signal: controller.current.signal });
      const fresh = approverInvitation(response.body);

      if (!controller.current.signal.aborted) {
        if (fresh.state === 'REGISTERED') setRegistered(true);

        const canRetryCredential =
          rejectedCredential &&
          fresh.state === 'PENDING' &&
          fresh.reason === null &&
          Date.parse(fresh.expiresAt) > Date.parse(fresh.serverTime);

        if (canRetryCredential) finishBody.current = null;

        setUnknown(false);
        invitation.reload();
      }
    } catch (failure) {
      if (!controller.current.signal.aborted) setError(failure as Error);
    } finally {
      pending.current = false;

      if (!controller.current.signal.aborted) setBusy(false);
    }
  }

  if (complete) {
    return (
      <section class="panel invitation-page">
        <div class="panel-body">
          <Icon name="check" size={28} />
          <h1>Passkey registered</h1>
          <p>You can now approve requests that include you.</p>
          <button class="button primary" onClick={onDone}>
            View operations
          </button>
        </div>
      </section>
    );
  }

  return (
    <div class="invitation-page">
      <header class="page-head">
        <div>
          <h1>Register your passkey</h1>
          <p>Your administrator invited you to be an approver.</p>
        </div>
      </header>
      <ErrorNotice error={invitation.error} />
      {!value && !invitation.error && <Loading />}
      {value && (
        <section class="panel">
          <div class="panel-body">
            <h2>{text(value.metadata.displayName, 'Approver invitation')}</h2>
            <p class="invitation-copy">Use a passkey or security key to confirm future requests.</p>
            {action === 'REGISTER' && (
              <p class="field-note" role="timer" aria-live="off">
                Register within {remainingApprovalTime(Date.parse(value.expiresAt), now)}.
              </p>
            )}
            {action === 'EXPIRED' && <Notice>This invitation expired. Ask your administrator for a new link.</Notice>}
            {typeof value.reason === 'string' && APPROVAL_REASONS[value.reason] && (
              <Notice>{APPROVAL_REASONS[value.reason]}</Notice>
            )}
            <ErrorNotice error={error} />
            <div class="task-actions">
              {['REGISTER', 'COMPLETE'].includes(action!) && (
                <button class="button primary" disabled={busy || unknown} onClick={() => void enroll()}>
                  {busy
                    ? finishBody.current
                      ? 'Completing registration…'
                      : 'Waiting for your passkey…'
                    : action === 'COMPLETE'
                      ? 'Complete registration'
                      : 'Register passkey'}
                </button>
              )}
              {(unknown || action === 'CHECK') && (
                <button class="button" disabled={busy} onClick={() => void checkRegistration()}>
                  {busy ? 'Checking…' : 'Check registration'}
                </button>
              )}
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
