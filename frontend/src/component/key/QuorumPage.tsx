import { SessionRequired } from '../../exception/SessionRequired.ts';
import { confirmDiscard } from '../../util/confirmation.ts';
import { useRef, useState } from 'preact/hooks';
import type { ApiResult, Hub, JsonObject } from '../../model/hub.ts';
import { number, object } from '../../util/json.ts';
import { useResource } from '../../util/useResource.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { JsonView } from '../common/JsonView.tsx';
import { prepareQuorum } from '../../util/commands.ts';

export function QuorumPage({
  hub,
  peerName,
  onBack,
  onComplete
}: {
  hub: Hub;
  peerName?: string;
  onBack: () => void;
  onComplete: () => void;
}) {
  const resource = useResource(hub, '/v1/system/config', object);

  const [threshold, setThreshold] = useState('');
  const [total, setTotal] = useState('');

  const [review, setReview] = useState<JsonObject | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [completed, setCompleted] = useState<ApiResult | null>(null);

  const pending = useRef(false);

  const configuredPeers = resource.data?.totalPeers ?? resource.data?.total;
  const mono = resource.data?.threshold === 1 && configuredPeers === 1;

  const resultBody =
    completed?.body && typeof completed.body === 'object' && !Array.isArray(completed.body)
      ? object(completed.body)
      : {};

  useUnsavedChanges(Boolean(threshold || total) && !attempted && !completed);

  async function leave() {
    if (busy) return;

    const discardRejected =
      !attempted &&
      (threshold || total) &&
      !(await confirmDiscard('The quorum request has not been submitted. Your changes will be lost.'));

    if (discardRejected) return;

    onBack();
  }

  function check(event: SubmitEvent) {
    event.preventDefault();

    try {
      if (!mono) throw new Error('Only a single-peer setup can be promoted to threshold signing.');

      setReview(prepareQuorum(threshold, total));
      setError(null);
    } catch (failure) {
      setError(failure as Error);
    }
  }

  async function submit() {
    if (!review || !confirmed) return;

    if (pending.current || attempted) return;

    pending.current = true;
    setBusy(true);
    setAttempted(true);
    setError(null);

    try {
      setCompleted(await hub.request('/v1/keys/quorum/promote', { method: 'POST', body: review }));
    } catch (failure) {
      if (failure instanceof SessionRequired) setAttempted(false);

      setError(failure as Error);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (completed) {
    return (
      <div class="flow-page">
        <header class="page-head">
          <h1>Quorum promoted</h1>
        </header>
        <section class="panel">
          <div class="panel-body">
            <Notice tone="success">
              This peer now uses {threshold} of {total} peers for threshold signing.
            </Notice>
            <dl class="review-list">
              <div>
                <dt>Peer ID</dt>
                <dd>{number(resultBody.peerId, 1)}</dd>
              </div>
              <div>
                <dt>Keys promoted</dt>
                <dd>{number(resultBody.promotedKeys)}</dd>
              </div>
            </dl>
            {resultBody.restartRequired === true && <Notice>Restart this peer before normal key operations resume.</Notice>}
            {completed.warnings.map((warning, index) => (
              <Notice key={index} tone="danger">
                {warning}
              </Notice>
            ))}
            {completed.body !== null && <JsonView value={completed.body} label="Quorum result" />}
          </div>
        </section>
        <div class="flow-actions">
          <button class="button primary" onClick={onComplete}>
            {peerName ? `Back to ${peerName}` : 'Back to system'}
          </button>
        </div>
      </div>
    );
  }

  return (
    <div class="flow-page">
      <button class="back-link" disabled={busy} onClick={leave}>
        <Icon name="back" size={16} />
        {peerName ?? 'System'}
      </button>
      <header class="page-head">
        <div>
          <h1>Promote to a peer quorum</h1>
          <p>{peerName ? `${peerName} · ` : ''}Move a single-peer setup to threshold signing.</p>
        </div>
      </header>
      <section class="panel">
        <div class="panel-head">
          <h2>{review ? 'Review quorum' : 'Peer requirements'}</h2>
        </div>
        <div class="panel-body">
          {resource.loading && <Loading />}
          <ErrorNotice error={resource.error} />
          {resource.data && (
            <p class="section-description">
              Current quorum: {String(resource.data.threshold ?? '—')} of{' '}
              {String(resource.data.totalPeers ?? resource.data.total ?? '—')} peers.
            </p>
          )}
          {resource.data && !mono && (
            <Notice>This peer already uses threshold signing. Promotion applies only to a single-peer setup.</Notice>
          )}
          <form id="quorum-form" onSubmit={check} hidden={Boolean(review) || !mono}>
            <p class="form-intro">
              Initialize and unseal every target peer first. Their required and total peer counts must match the values
              below.
            </p>
            <div class="form-grid">
              <label class="field">
                Peers required
                <input
                  type="number"
                  min="2"
                  max="255"
                  step="1"
                  value={threshold}
                  required
                  onInput={(event) => setThreshold(event.currentTarget.value)}
                />
              </label>
              <label class="field">
                Total peers
                <input
                  type="number"
                  min="2"
                  max="255"
                  step="1"
                  value={total}
                  required
                  onInput={(event) => setTotal(event.currentTarget.value)}
                />
              </label>
            </div>
          </form>
          {review && (
            <>
              <dl class="review-list">
                <div>
                  <dt>New quorum</dt>
                  <dd>
                    {threshold} of {total} peers
                  </dd>
                </div>
                <div>
                  <dt>Affected keys</dt>
                  <dd>All keys on this Keeper</dd>
                </div>
              </dl>
              <Notice tone="danger">
                This distributes existing keys to the target peers and permanently removes the single-peer key history.
                This peer becomes peer 1 and must restart. You cannot return to single-peer mode.
              </Notice>
              <label class="check-field">
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={busy || attempted}
                  onChange={(event) => setConfirmed(event.currentTarget.checked)}
                />
                <span>I reviewed the new quorum and am ready to update the keys.</span>
              </label>
            </>
          )}
          <ErrorNotice error={error} />
          {error && attempted && (
            <Notice tone="danger">
              Keeper may have applied this change. Check the system before submitting another request.
            </Notice>
          )}
        </div>
      </section>
      <div class="flow-actions">
        {!review ? (
          <>
            <button class="button" onClick={leave}>
              Cancel
            </button>
            <button class="button primary" form="quorum-form" type="submit" disabled={!mono}>
              Review promotion
            </button>
          </>
        ) : (
          <>
            <button
              class="button"
              disabled={busy || attempted}
              onClick={() => {
                setReview(null);
                setConfirmed(false);
              }}
            >
              Edit details
            </button>
            {error && attempted ? (
              <button class="button primary" onClick={onBack}>
                {peerName ? `Back to ${peerName}` : 'Back to system'}
              </button>
            ) : (
              <button class="button primary" disabled={!confirmed || busy || attempted} onClick={() => void submit()}>
                {busy ? 'Promoting…' : 'Promote quorum'}
              </button>
            )}
          </>
        )}
      </div>
    </div>
  );
}
