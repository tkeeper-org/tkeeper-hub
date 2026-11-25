import { operationActionReason, operationClusterReason } from '../../util/operation.ts';
import { ActionButton } from '../common/ActionButton.tsx';
import { checkAuthorityAvailability } from '../../util/access.ts';
import { useAccess } from '../../util/useAccess.ts';
import { SessionRequired } from '../../exception/SessionRequired.ts';
import { Select } from '../common/Select.tsx';
import { confirmDiscard } from '../../util/confirmation.ts';
import { useRef, useState } from 'preact/hooks';
import type { CommandDraft } from '../../model/command.ts';
import type { ApiResult, Hub, JsonObject } from '../../model/hub.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { JsonView } from '../common/JsonView.tsx';
import { RequestSummary } from '../operation/RequestSummary.tsx';
import { AuthorityFields } from './AuthorityFields.tsx';
import { KeyPolicyFields } from './KeyPolicyFields.tsx';
import { prepareImport } from '../../util/commands.ts';
import { ClusterAvailabilityNotice } from '../common/ClusterAvailabilityNotice.tsx';

export function ImportKeyPage({ hub, onBack, onComplete }: { hub: Hub; onBack: () => void; onComplete: () => void }) {
  const access = useAccess();

  const allowed =
    access.actions.importKey === true && (!access.cluster || !operationClusterReason('dkg', access.cluster));

  const [draft, setDraft] = useState<CommandDraft>({
    action: 'create',
    keyId: '',
    algorithm: '',
    generation: '',
    authorities: [{ id: '', oci: '' }],
    policyChoice: '',
    policy: '',
    command: ''
  });
  const [material, setMaterial] = useState('');
  const [assetOwner, setAssetOwner] = useState('');

  const [review, setReview] = useState<JsonObject | null>(null);
  const [confirmed, setConfirmed] = useState(false);

  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [completed, setCompleted] = useState<ApiResult | null>(null);

  const pending = useRef(false);

  useUnsavedChanges(dirty && !attempted && !completed);

  const update = (key: keyof CommandDraft, value: string) => {
    setDirty(true);
    setDraft((previous) => ({ ...previous, [key]: value }));
  };

  const safeReview = review
    ? (Object.fromEntries(Object.entries(review).filter(([name]) => name !== 'value64')) as JsonObject)
    : null;

  async function leave() {
    if (busy) return;

    const discardRejected =
      dirty &&
      !attempted &&
      !(await confirmDiscard(
        'The key import has not been submitted. Your entered key material and settings will be cleared.'
      ));

    if (discardRejected) return;

    setMaterial('');
    setReview(null);
    onBack();
  }

  function check(event: SubmitEvent) {
    event.preventDefault();

    if (!allowed) return;

    try {
      if (!access.platforms.includes(draft.algorithm)) {
        throw new Error('Choose an algorithm available on every Keeper.');
      }

      checkAuthorityAvailability(draft.authorities, access);

      const prepared = prepareImport(draft, material, assetOwner);

      setReview(prepared);
      setError(null);
    } catch (failure) {
      setError(failure as Error);
    }
  }

  async function submit() {
    if (!allowed || !review) return;

    if (!confirmed || attempted) return;

    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setAttempted(true);
    setError(null);

    let sessionRequired = false;

    try {
      setCompleted(await hub.request('/v1/keys/import', { method: 'POST', body: review }));
    } catch (failure) {
      sessionRequired = failure instanceof SessionRequired;

      if (sessionRequired) setAttempted(false);

      setError(failure as Error);
    } finally {
      if (!sessionRequired) {
        setMaterial('');
        setReview((previous) => (previous ? { ...previous, value64: '' } : null));
      }

      pending.current = false;
      setBusy(false);
    }
  }

  if (completed) {
    return (
      <div class="flow-page">
        <header class="page-head">
          <h1>Key imported</h1>
        </header>
        <section class="panel">
          <div class="panel-body">
            <Notice tone="success">{draft.keyId} is ready to use.</Notice>
            {completed.warnings.map((warning, index) => (
              <Notice key={index} tone="danger">
                {warning}
              </Notice>
            ))}
            {completed.body !== null && <JsonView value={completed.body} label="Import result" />}
          </div>
        </section>
        <div class="flow-actions">
          <button class="button primary" onClick={onComplete}>
            Back to keys
          </button>
        </div>
      </div>
    );
  }

  return (
    <div class="flow-page">
      <button class="back-link" disabled={busy} onClick={leave}>
        <Icon name="back" size={16} />
        Identity Keys
      </button>
      <header class="page-head">
        <div>
          <h1>Import key</h1>
          <p>Distribute an existing private key across Keeper's peers.</p>
        </div>
      </header>
      <ClusterAvailabilityNotice cluster={access.cluster} purpose="keys" />
      <ol class="flow-steps" aria-label="Import progress">
        <li class={!review ? 'current' : ''}>1. Details</li>
        <li class={review ? 'current' : ''}>2. Review</li>
      </ol>
      <form onSubmit={check} hidden={Boolean(review)}>
        <section class="panel">
          <div class="panel-head">
            <h2>Key details</h2>
          </div>
          <div class="panel-body">
            <label class="field">
              Key name
              <input
                value={draft.keyId}
                required
                maxLength={255}
                autoComplete="off"
                spellcheck={false}
                onInput={(event) => update('keyId', event.currentTarget.value)}
              />
            </label>
            <label class="field">
              Algorithm
              <Select
                value={draft.algorithm}
                required
                onChange={(event) => update('algorithm', event.currentTarget.value)}
              >
                <option value="">Choose an algorithm</option>
                {access.platforms.map((name) => (
                  <option key={name}>{name}</option>
                ))}
              </Select>
            </label>
            <label class="field">
              Private key in Base64
              <textarea
                value={material}
                required
                rows={4}
                maxLength={65536}
                autoComplete="off"
                spellcheck={false}
                onInput={(event) => {
                  setDirty(true);
                  setMaterial(event.currentTarget.value);
                }}
              />
              <span class="field-note">
                Use Keeper's supported binary key format encoded as Base64. This value is cleared after submission.
              </span>
            </label>
            <AuthorityFields
              hub={hub}
              value={draft.authorities}
              onChange={(authorities) => {
                setDirty(true);
                setDraft((previous) => ({ ...previous, authorities }));
              }}
            />
            <KeyPolicyFields
              hub={hub}
              choice={draft.policyChoice}
              policy={draft.policy}
              onChoice={(value) => update('policyChoice', value)}
              onPolicy={(value) => update('policy', value)}
            />
            <details class="advanced-options">
              <summary>Asset ownership</summary>
              <label class="field">
                <span class="field-label">
                  Asset owner <span class="optional">Optional</span>
                </span>
                <input
                  value={assetOwner}
                  onInput={(event) => {
                    setDirty(true);
                    setAssetOwner(event.currentTarget.value);
                  }}
                  autoComplete="off"
                  spellcheck={false}
                />
              </label>
            </details>
            <ErrorNotice error={error} />
          </div>
        </section>
        <div class="flow-actions">
          <button class="button" type="button" onClick={leave}>
            Cancel
          </button>
          <ActionButton
            type="submit"
            class="button primary"
            reason={operationActionReason(allowed, 'import keys', access.cluster)}
          >
            Review import
            <Icon name="arrow" size={16} />
          </ActionButton>
        </div>
      </form>
      {review && safeReview && (
        <>
          <section class="panel">
            <div class="panel-head">
              <h2>Review import</h2>
            </div>
            <div class="panel-body">
              <RequestSummary value={safeReview} />
              <Notice tone="danger">
                Importing sends the private key to Keeper. Anyone who already has a copy can still use that key outside
                Keeper.
              </Notice>
              <JsonView value={safeReview} label="Import settings" />
              <label class="check-field">
                <input
                  type="checkbox"
                  checked={confirmed}
                  disabled={busy || attempted}
                  onChange={(event) => setConfirmed(event.currentTarget.checked)}
                />
                <span>I am authorized to import and distribute this private key.</span>
              </label>
              <ErrorNotice error={error} />
              {error && attempted && (
                <Notice tone="danger">
                  The import may have reached Keeper. Check the key list before trying again.
                </Notice>
              )}
            </div>
          </section>
          <div class="flow-actions">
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
              <button class="button primary" onClick={leave}>
                Back to keys
              </button>
            ) : (
              <ActionButton
                class="button primary"
                reason={operationActionReason(allowed, 'import keys', access.cluster)}
                disabled={!confirmed || busy || attempted}
                onClick={() => void submit()}
              >
                {busy ? 'Importing…' : 'Import key'}
              </ActionButton>
            )}
          </div>
        </>
      )}
    </div>
  );
}
