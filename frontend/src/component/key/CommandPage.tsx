import { requiresTransactionReview } from '../../util/transaction-review.ts';
import { TransactionReview, useTransactionPreview } from '../operation/TransactionReview.tsx';
import { ReviewNavigation } from '../common/ReviewNavigation.tsx';
import { ReviewData } from '../operation/ReviewData.tsx';
import { REQUEST_REVIEW_VIEWS, RESULT_VIEWS } from '../../constant/review.ts';
import { reviewDocuments } from '../../util/review.ts';
import { operationActionReason, operationClusterReason } from '../../util/operation.ts';
import { ActionButton } from '../common/ActionButton.tsx';
import { permissionReason } from '../../constant/permissions.ts';
import { checkAuthorityAvailability } from '../../util/access.ts';
import { Select } from '../common/Select.tsx';
import { confirmDiscard } from '../../util/confirmation.ts';
import { useEffect, useRef, useState } from 'preact/hooks';
import { ACTION_DESCRIPTIONS, ARBITRARY_AUTHORITY } from '../../constant/command.ts';
import { ACTION_LABELS } from '../../constant/ui.ts';
import type { CommandDraft, PreparedCommand } from '../../model/command.ts';
import type { ApiResult, Hub, Identity, KeyAction, Operation } from '../../model/hub.ts';
import { operation, pretty } from '../../util/json.ts';
import { prepareCommand, currentKeyGeneration, currentKeySettings, lastDeletableGeneration } from '../../util/commands.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { RequestSummary } from '../operation/RequestSummary.tsx';
import { KeyPolicyReview } from '../operation/KeyPolicyReview.tsx';
import { AuthorityFields } from './AuthorityFields.tsx';
import { AuthorityCommand } from './AuthorityCommand.tsx';
import { KeyPolicyFields } from './KeyPolicyFields.tsx';
import { signedCommandFile } from '../../util/signature-file.ts';
import { downloadJson } from '../../util/download.ts';
import { SessionRequired } from '../../exception/SessionRequired.ts';
import { useAccess } from '../../util/useAccess.ts';
import { usePanelEntrance } from '../../util/usePanelEntrance.ts';
import { useResource } from '../../util/useResource.ts';
import { assignedKey } from '../../util/key-authority.ts';
import { ClusterAvailabilityNotice } from '../common/ClusterAvailabilityNotice.tsx';
import { DestroyGenerationFields } from './DestroyGenerationFields.tsx';
import { RefreshKeySettings } from './RefreshKeySettings.tsx';

export function CommandPage({
  action,
  identity,
  keyId,
  hub,
  onClose,
  onComplete
}: {
  action: KeyAction;
  identity?: Identity;
  keyId?: string;
  hub: Hub;
  onClose: () => void;
  onComplete: (value: Operation | null) => void;
}) {
  const access = useAccess();

  const [draft, setDraft] = useState<CommandDraft>({
    action,
    keyId: identity?.keyId ?? keyId ?? '',
    algorithm: identity?.algorithm ?? '',
    generation: action === 'destroy' ? '' : String(identity?.generation ?? ''),
    authorities: [{ id: '', oci: '' }],
    policyChoice: '',
    policy: '',
    command: ''
  });
  const [assetOwner, setAssetOwner] = useState('');

  const [review, setReview] = useState<PreparedCommand | null>(null);
  const [view, setView] = useState('overview');
  const [confirmation, setConfirmation] = useState('');

  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [completed, setCompleted] = useState<ApiResult | null>(null);

  const [loadingCurrent, setLoadingCurrent] = useState(false);
  const [settingsRevision, setSettingsRevision] = useState(0);
  const [customizeRefresh, setCustomizeRefresh] = useState(false);
  const [reviewedSettings, setReviewedSettings] = useState<ReturnType<typeof currentKeySettings> | null>(null);

  const pending = useRef(false);
  const settingsRequest = useRef<AbortController | null>(null);

  const lifecycle = ['create', 'refresh', 'rotate'].includes(action);
  const replacement = action === 'refresh' || action === 'rotate';
  const refresh = action === 'refresh';
  const destroy = action === 'destroy';
  const inventoryPath = draft.keyId && access.actions.inventory && (refresh || destroy)
    ? `/v1/compliance/inventory?logicalId=${encodeURIComponent(draft.keyId)}&historical=false&limit=1` : '';
  const refreshSettings = useResource(hub, refresh ? inventoryPath : '', (value) => currentKeySettings(value, draft.keyId));
  const generationState = useResource(hub, destroy ? inventoryPath : '', (value) => currentKeyGeneration(value, draft.keyId));
  const preservingRefresh = refresh && Boolean(inventoryPath) && !customizeRefresh;
  const activeGeneration = generationState.data?.generation ?? identity?.generation;
  const threshold = generationState.data?.threshold ?? access.cluster?.threshold;
  const lastDeletable = lastDeletableGeneration(activeGeneration, threshold);
  const destroyPending = generationState.data?.pending === true;
  const destroyUnavailable = destroy && (generationState.loading || destroyPending || lastDeletable === 0);
  const refreshAlgorithm = refresh ? refreshSettings.data?.algorithm ?? identity?.algorithm : undefined;
  const currentKeyId = typeof review?.body.keyId === 'string' ? review.body.keyId : '';
  const currentKey = useResource(
    hub,
    replacement && currentKeyId && access.actions.inventory
      ? `/v1/compliance/inventory?logicalId=${encodeURIComponent(currentKeyId)}&historical=false&limit=1` : '',
    (value) => assignedKey(value, currentKeyId)
  );
  const baseline = currentKey.data && {
    generation: currentKey.data.generation,
    policies: currentKey.data.authorities.map(({ id, oci }) => ({ id, reference: oci ?? id, version: null }))
  };
  const references = review?.body.authorities;
  const signingPolicies = lifecycle && Array.isArray(references) ? references.flatMap((reference) => {
    if (typeof reference !== 'string') return [];

    const authority = (reviewedSettings?.authorities ?? draft.authorities).find(({ id, oci }) =>
      id.trim() === ARBITRARY_AUTHORITY ? reference === ARBITRARY_AUTHORITY : oci.trim() === reference
    );

    return [{ reference, id: authority?.id.trim() ?? null, version: authority?.version ?? null, type: authority?.type }];
  }) : null;
  const policyReview = signingPolicies && (
    <KeyPolicyReview hub={hub} kind={`key.${action}`} policies={signingPolicies} baseline={baseline} loading={currentKey.loading} />
  );

  const previewRequest = requiresTransactionReview(review?.body) ? review.body : null;
  const preview = useTransactionPreview(hub, previewRequest);
  const previewReady = !previewRequest || Boolean(preview.value);

  const allowed =
    access.actions[action === 'sign' ? 'sign' : `${action}Key`] === true &&
    (!access.cluster || !operationClusterReason(action === 'sign' ? 'sign' : 'dkg', access.cluster));

  const unavailableReason = operationActionReason(
    allowed,
    ACTION_LABELS[action].toLowerCase(),
    access.cluster,
    action === 'sign' ? 'sign' : 'dkg'
  );

  useUnsavedChanges(dirty && !attempted && !completed);

  useEffect(() => () => settingsRequest.current?.abort(), []);

  const update = (key: keyof CommandDraft, value: string) => {
    if (draft[key] === value) return;

    setDirty(true);
    setDraft((previous) => ({ ...previous, [key]: value }));
  };

  async function leave() {
    if (busy) return;

    const discardRejected =
      dirty &&
      !attempted &&
      !(await confirmDiscard('This key request has not been submitted. Your changes will be lost.'));

    if (discardRejected) return;

    onClose();
  }

  function check(event: SubmitEvent) {
    event.preventDefault();

    if (!allowed || destroyUnavailable) return;

    const settings = preservingRefresh ? refreshSettings.data : null;

    if (preservingRefresh && !settings) return;

    const requestDraft = settings ? { ...draft, ...settings } : refreshAlgorithm ? { ...draft, algorithm: refreshAlgorithm } : draft;

    try {
      if (lifecycle && !access.platforms.includes(requestDraft.algorithm)) {
        throw new Error('Choose an algorithm available on every Keeper.');
      }

      if (lifecycle && !settings) checkAuthorityAvailability(draft.authorities, access);

      if (destroy && lastDeletable !== undefined && Number(draft.generation) > lastDeletable) {
        throw new Error(`Choose generation ${lastDeletable} or earlier.`);
      }

      const command = prepareCommand(requestDraft);

      const owner = settings?.assetOwner ?? assetOwner.trim();

      if (lifecycle && owner) command.body.assetOwner = owner;

      setView('overview');
      setReview(command);
      setReviewedSettings(settings);
      setError(null);
    } catch (failure) {
      setError(failure as Error);
    }
  }

  function applyCurrentSettings({ assetOwner: owner, ...settings }: ReturnType<typeof currentKeySettings>) {
    setDraft((previous) => ({ ...previous, ...settings }));
    setAssetOwner(owner);
    setSettingsRevision((value) => value + 1);
  }

  function editRefreshSettings() {
    if (refreshSettings.data && !dirty) applyCurrentSettings(refreshSettings.data);

    setCustomizeRefresh(true);
    setError(null);
  }

  async function loadCurrent() {
    if (!draft.keyId || settingsRequest.current) return;

    const controller = new AbortController();

    settingsRequest.current = controller;
    setLoadingCurrent(true);
    setError(null);

    try {
      const response = await hub.request(
        `/v1/compliance/inventory?logicalId=${encodeURIComponent(draft.keyId)}&historical=false&limit=1`,
        { signal: controller.signal }
      );

      const settings = currentKeySettings(response.body, draft.keyId);

      if (!controller.signal.aborted) {
        applyCurrentSettings(settings);
        setDirty(true);
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure as Error);
    } finally {
      settingsRequest.current = null;

      if (!controller.signal.aborted) setLoadingCurrent(false);
    }
  }

  async function submit() {
    if (!allowed || !review || destroyUnavailable) return;

    if (!previewReady || pending.current) return;

    if (attempted) return;

    if (destroy && (confirmation !== draft.keyId || (lastDeletable !== undefined && Number(draft.generation) > lastDeletable))) return;

    pending.current = true;
    setBusy(true);
    setError(null);

    const settingsCheck = reviewedSettings ? new AbortController() : null;

    if (settingsCheck) settingsRequest.current = settingsCheck;

    try {
      if (reviewedSettings && settingsCheck) {
        if (!inventoryPath) throw new Error('Current key settings are unavailable.');

        const response = await hub.request(inventoryPath, { signal: settingsCheck.signal });

        if (settingsCheck.signal.aborted) return;

        const current = currentKeySettings(response.body, draft.keyId);

        if (pretty(current) !== pretty(reviewedSettings)) {
          refreshSettings.reload();

          throw new Error('Key settings changed. Go back and review the current settings.');
        }
      }

      setAttempted(true);
      const result = await hub.request(review.path, {
        method: 'POST',
        body: review.body,
        idempotencyKey: review.idempotencyKey
      });

      if (result.status === 202) {
        onComplete(operation(result.body));

        return;
      }

      setView('overview');
      setCompleted(result);
    } catch (failure) {
      if (settingsCheck?.signal.aborted) return;

      if (failure instanceof SessionRequired) setAttempted(false);

      setError(failure as Error);
    } finally {
      if (settingsRequest.current === settingsCheck) settingsRequest.current = null;

      pending.current = false;
      setBusy(false);
    }
  }

  const signedFile = completed && action === 'sign' && review ? signedCommandFile(review.body, completed.body) : null;
  const summary = usePanelEntrance<HTMLDivElement>(view === 'overview' && (completed || review) ?
    (completed ? 'completed' : 'review') : null, ':scope > :is(.key-policy-review, .request-summary)');

  if (completed) {
    const documents = reviewDocuments(review?.body, preview.value, completed.body);

    return (
      <div class={`flow-page${lifecycle ? ' key-lifecycle-flow' : ''}`}>
        <header class="page-head">
          <h1>{action === 'create' ? 'Key created' : action === 'sign' ? 'Signature ready' : 'Request completed'}</h1>
        </header>
        <section class="panel command-review">
          {documents.length > 0 && <ReviewNavigation items={RESULT_VIEWS} current={view} onChange={setView} />}
          {view === 'data' && <ReviewData documents={documents} />}
          {view === 'overview' && (
            <div class="panel-body review-overview" ref={summary}>
              {policyReview}
              {review && <RequestSummary value={review.body} showPolicies={!signingPolicies} />}
              {completed.warnings.map((warning, index) => (
                <Notice key={index} tone="danger">
                  {warning}
                </Notice>
              ))}
              <div class="task-actions">
                {signedFile && (
                  <button class="button" onClick={() => downloadJson(signedFile, 'signed-request.json')}>
                    Download signed request
                  </button>
                )}
                <button class="button primary" onClick={() => onComplete(null)}>
                  Back to keys
                </button>
              </div>
            </div>
          )}
        </section>
      </div>
    );
  }

  return (
    <div class={`flow-page${lifecycle ? ' key-lifecycle-flow' : ''}`}>
      <button class="back-link" disabled={busy} onClick={leave}>
        <Icon name="back" size={16} />
        {identity?.keyId ?? keyId ?? 'Identity Keys'}
      </button>
      <header class="page-head">
        <div>
          <h1>{ACTION_LABELS[action]}</h1>
          {!review && action !== 'create' && <p>{ACTION_DESCRIPTIONS[action]}</p>}
        </div>
      </header>
      <ClusterAvailabilityNotice cluster={access.cluster} purpose={action === 'sign' ? 'signing' : 'keys'} />
      {action !== 'create' && !refresh && <ol class="flow-steps" aria-label="Request progress">
        <li class={!review ? 'current' : ''} aria-current={!review ? 'step' : undefined}>
          1. Details
        </li>
        <li class={review ? 'current' : ''} aria-current={review ? 'step' : undefined}>
          2. Review
        </li>
      </ol>}
      <form class={lifecycle ? 'key-setup' : undefined} onSubmit={check} hidden={Boolean(review)}>
        <section class="panel">
          <div class="panel-head">
            <h2>{action === 'sign' ? 'Signing request' : preservingRefresh ? 'Current settings' : destroy ? 'Key generation' : 'Key identity'}</h2>
            {refresh && refreshSettings.data && (
              <button class="text-button" type="button" onClick={() => {
                if (preservingRefresh) editRefreshSettings();
                else setCustomizeRefresh(false);
              }}>
                {preservingRefresh ? 'Change settings' : 'Use current settings'}
              </button>
            )}
            {action === 'rotate' && draft.keyId && (
              <ActionButton
                class="text-button"
                reason={permissionReason(access.actions.inventory, 'read current key settings')}
                type="button"
                disabled={loadingCurrent}
                onClick={() => void loadCurrent()}
              >
                {loadingCurrent ? 'Loading settings…' : 'Use current settings'}
              </ActionButton>
            )}
          </div>
          <div class="panel-body">
            {preservingRefresh ? (
              refreshSettings.data ? <RefreshKeySettings keyId={draft.keyId} settings={refreshSettings.data} /> : (
                <>
                  <p><bdi>{draft.keyId}</bdi></p>
                  {refreshSettings.loading && <Loading label="Reading current key settings…" />}
                  <ErrorNotice error={refreshSettings.error} />
                  {!refreshSettings.loading && (
                    <div class="notice-actions">
                      <button class="button" type="button" onClick={refreshSettings.reload}>Try again</button>
                      <button class="text-button" type="button" onClick={editRefreshSettings}>Enter settings manually</button>
                    </div>
                  )}
                </>
              )
            ) : <div class="form-grid">
              <label class="field">
                Key name
                <input
                  value={draft.keyId}
                  placeholder="treasury-production"
                  onInput={(event) => update('keyId', event.currentTarget.value)}
                  required
                  maxLength={255}
                  readOnly={Boolean(identity || keyId)}
                  autoComplete="off"
                  spellcheck={false}
                />
              </label>
              {lifecycle && (
                <label class="field">
                  Algorithm
                  {refreshAlgorithm ? <input value={refreshAlgorithm} readOnly /> : <Select
                    value={draft.algorithm}
                    required
                    onChange={(event) => update('algorithm', event.currentTarget.value)}
                  >
                    <option value="">Choose an algorithm</option>
                    {[...new Set(access.platforms)].map((name) => (
                      <option key={name} value={name}>
                        {name}
                      </option>
                    ))}
                  </Select>}
                </label>
              )}
              {destroy && (
                <DestroyGenerationFields
                  key={draft.keyId}
                  hub={hub}
                  keyId={draft.keyId}
                  canReadHistory={Boolean(generationState.data) && !hub.example}
                  generation={draft.generation}
                  active={activeGeneration}
                  threshold={threshold}
                  maximum={lastDeletable}
                  loading={generationState.loading}
                  pending={destroyPending}
                  onChange={(value) => update('generation', value)}
                />
              )}
            </div>}
            {action === 'sign' && (
              <AuthorityCommand
                hub={hub}
                identity={identity}
                keyId={draft.keyId}
                onChange={(command) => update('command', command)}
              />
            )}
          </div>
        </section>
        {lifecycle && !preservingRefresh && (
          <>
            <section class="panel key-setup-section">
              <div class="panel-body">
                <AuthorityFields
                  key={settingsRevision}
                  hub={hub}
                  value={draft.authorities}
                  compact={action !== 'rotate'}
                  onChange={(authorities) => {
                    setDirty(true);
                    setDraft((previous) => ({ ...previous, authorities }));
                  }}
                />
              </div>
            </section>
            <section class="panel key-setup-section">
              <div class="panel-body">
                <KeyPolicyFields
                  hub={hub}
                  choice={draft.policyChoice}
                  policy={draft.policy}
                  replacing={action !== 'create'}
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
              </div>
            </section>
          </>
        )}
        <ErrorNotice error={error} />
        <div class="flow-actions">
          <button class="button" type="button" onClick={leave}>
            Cancel
          </button>
          <ActionButton
            class="button primary"
            type="submit"
            reason={unavailableReason}
            disabled={loadingCurrent || destroyUnavailable || (destroy && !draft.generation) || (preservingRefresh && !refreshSettings.data)}
          >
            Review request
            <Icon name="arrow" size={16} />
          </ActionButton>
        </div>
      </form>
      {review && (
        <>
          <section class="panel command-review">
            <div class="panel-head">
              <h2>Review request</h2>
            </div>
            <ReviewNavigation items={REQUEST_REVIEW_VIEWS} current={view} onChange={setView} />
            {view === 'data' && <ReviewData documents={reviewDocuments(review.body, preview.value)} />}
            {view === 'overview' && (
              <div class="panel-body review-overview" ref={summary}>
                {previewRequest && <TransactionReview {...preview} />}
                {policyReview}
                <RequestSummary value={review.body} showPolicies={!signingPolicies} />
                {action === 'destroy' && (
                  <>
                    <Notice tone="danger">
                      Generation {draft.generation} will be permanently deleted. You cannot recover it.
                    </Notice>
                    <label class="field">
                      Type {draft.keyId} to confirm
                      <input
                        value={confirmation}
                        onInput={(event) => setConfirmation(event.currentTarget.value)}
                        autoComplete="off"
                        spellcheck={false}
                      />
                    </label>
                  </>
                )}
                <ErrorNotice error={error} />
                {attempted && error && (
                  <Notice tone="danger">
                    The request may have reached Keeper. Check the key and operation history before starting another
                    request.
                  </Notice>
                )}
              </div>
            )}
          </section>
          {view === 'overview' && (
            <div class="flow-actions">
              <button
                class="button"
                onClick={() => {
                  setReview(null);
                  setConfirmation('');
                }}
                disabled={busy || attempted}
              >
                Edit details
              </button>
              {attempted && error ? (
                <button class="button primary" onClick={onClose}>
                  Back to key
                </button>
              ) : (
                <ActionButton
                  reason={unavailableReason}
                  class={`button ${action === 'destroy' ? 'danger' : 'primary'}`}
                  onClick={() => void submit()}
                  disabled={busy || attempted || !previewReady || destroyUnavailable || (destroy && confirmation !== draft.keyId)}
                >
                  {busy ? 'Submitting…' : ACTION_LABELS[action]}
                </ActionButton>
              )}
            </div>
          )}
        </>
      )}
    </div>
  );
}
