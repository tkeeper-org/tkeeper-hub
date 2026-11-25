import { useEffect, useRef, useState } from 'preact/hooks';
import { ApiError } from '../../exception/ApiError.ts';
import type { CreatedApproverInvitation } from '../../model/approval.ts';
import type { Hub, JsonObject } from '../../model/hub.ts';
import { cleanMetadata, createdApproverInvitation } from '../../util/approver.ts';
import { confirmDiscard } from '../../util/confirmation.ts';
import { object, text } from '../../util/json.ts';
import { operationActionReason, operationClusterReason } from '../../util/operation.ts';
import { useAccess } from '../../util/useAccess.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ActionButton } from '../common/ActionButton.tsx';
import { ClusterAvailabilityNotice } from '../common/ClusterAvailabilityNotice.tsx';
import { ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { Select } from '../common/Select.tsx';
import { ApproverNameField } from './ApproverNameField.tsx';
import { InvitationReady } from './InvitationReady.tsx';

export function RegisterApprover({
  hub,
  onBack,
  onComplete,
  backLabel = 'Approvers'
}: {
  hub: Hub;
  onBack: () => void;
  onComplete: (row: JsonObject) => void;
  backLabel?: string;
}) {
  const access = useAccess();

  const allowed =
    access.actions.registerApprover === true && (!access.cluster || !operationClusterReason('dkg', access.cluster));

  const [type, setType] = useState('WEBAUTHN');
  const [id] = useState(() => `machine-${crypto.randomUUID()}`);
  const [algorithm, setAlgorithm] = useState('ED25519');
  const [publicKey, setPublicKey] = useState('');
  const [metadata, setMetadata] = useState<JsonObject>({});

  const [busy, setBusy] = useState(false);
  const [invitation, setInvitation] = useState<CreatedApproverInvitation | null>(null);
  const [unknown, setUnknown] = useState(false);
  const [error, setError] = useState<Error | null>(null);

  const pending = useRef(false);
  const completed = useRef(false);

  const controller = useRef(new AbortController());

  const dirty = Boolean(publicKey || Object.values(metadata).some(Boolean));

  useUnsavedChanges(!completed.current && (dirty || busy));

  useEffect(() => () => controller.current.abort(), []);

  function edit(action: () => void) {
    action();

    setError(null);
  }

  async function submit(event: SubmitEvent) {
    event.preventDefault();

    if (!allowed || pending.current) return;

    if (unknown) return;

    pending.current = true;
    setBusy(true);
    setError(null);

    try {
      const details = { metadata: cleanMetadata(metadata) };

      if (!text(metadata.displayName, '').trim()) throw new Error('Enter a name.');

      const signal = controller.current.signal;
      const result =
        type === 'SIGNATURE'
          ? await hub.request('/v1/approvers', {
              method: 'POST',
              body: { ...details, id, credential: { type, algorithm, publicKey64: publicKey.trim() } },
              signal
            })
          : await hub.request('/v1/approvers/invitations', {
              method: 'POST',
              body: details,
              signal
            });

      if (signal.aborted) return;

      if (type === 'WEBAUTHN') {
        try {
          setInvitation(createdApproverInvitation(result.body));
        } catch {
          throw new ApiError(
            'The invitation could not be read. Check Invitations before creating another.',
            result.status,
            'INVALID_RESPONSE',
            true
          );
        }
      } else {
        onComplete(object(result.body));
      }

      completed.current = true;
    } catch (failure) {
      if (!controller.current.signal.aborted) {
        setError(failure as Error);
        setUnknown(failure instanceof ApiError && failure.unknownOutcome);
      }
    } finally {
      pending.current = false;

      if (!controller.current.signal.aborted) setBusy(false);
    }
  }

  if (invitation) return <InvitationReady value={invitation} onBack={onBack} />;

  return (
    <>
      <button
        class="text-button back-link"
        disabled={busy}
        onClick={async () => {
          const discardCreationAllowed =
            !dirty || unknown || (await confirmDiscard('The unfinished approver will be discarded.'));

          if (discardCreationAllowed) onBack();
        }}
      >
        <Icon name="back" size={16} />
        {backLabel}
      </button>
      <header class="page-head">
        <div>
          <h1>Add approver</h1>
          <p>
            {type === 'WEBAUTHN'
              ? 'Invite a person to register their passkey.'
              : 'Register the public key used by your service.'}
          </p>
        </div>
      </header>
      <ClusterAvailabilityNotice cluster={access.cluster} purpose="approvers" />
      <section class="panel workspace-form approver-form">
        <form onSubmit={submit}>
          <div class="panel-body">
            <fieldset disabled={busy || unknown}>
              <label class="field">
                Type
                <Select value={type} onChange={(event) => edit(() => setType(event.currentTarget.value))}>
                  <option value="WEBAUTHN">Person</option>
                  <option value="SIGNATURE">Machine</option>
                </Select>
              </label>
              <ApproverNameField
                label={type === 'WEBAUTHN' ? 'Person’s name' : 'Machine name'}
                value={text(metadata.displayName, '')}
                onChange={(displayName) => edit(() => setMetadata({ ...metadata, displayName }))}
              />
              {type === 'SIGNATURE' && (
                <>
                  <label class="field">
                    Algorithm
                    <Select value={algorithm} onChange={(event) => edit(() => setAlgorithm(event.currentTarget.value))}>
                      <option value="ED25519">Ed25519</option>
                      <option value="SECP256K1">secp256k1</option>
                      <option value="P256">P-256</option>
                    </Select>
                  </label>
                  <label class="field">
                    Public key · Base64
                    <textarea
                      rows={4}
                      value={publicKey}
                      required
                      spellcheck={false}
                      onInput={(event) => edit(() => setPublicKey(event.currentTarget.value))}
                    />
                    <span class="field-note">The machine submits approvals through the API.</span>
                  </label>
                </>
              )}
              <details class="form-disclosure">
                <summary>Contact details</summary>
                <div class="approver-contact">
                  <label class="field">
                    <span class="field-label">
                      Email <span class="optional">Optional</span>
                    </span>
                    <input
                      type="email"
                      value={text(metadata.email, '')}
                      maxLength={512}
                      autoComplete={type === 'WEBAUTHN' ? 'email' : 'off'}
                      onInput={(event) => edit(() => setMetadata({ ...metadata, email: event.currentTarget.value }))}
                    />
                  </label>
                  <label class="field">
                    <span class="field-label">
                      Team <span class="optional">Optional</span>
                    </span>
                    <input
                      value={text(metadata.team, '')}
                      maxLength={512}
                      onInput={(event) => edit(() => setMetadata({ ...metadata, team: event.currentTarget.value }))}
                    />
                  </label>
                </div>
              </details>
            </fieldset>
            <ErrorNotice error={error} />
            {unknown && (
              <p class="field-note">
                Return to Approvers and check whether registration completed before trying again.
              </p>
            )}
          </div>
          <div class="task-actions">
            <button
              class="button"
              type="button"
              disabled={busy}
              onClick={async () => {
                const discardChangesAllowed = !dirty || unknown || (await confirmDiscard());

                if (discardChangesAllowed) onBack();
              }}
            >
              Cancel
            </button>
            <ActionButton
              type="submit"
              class="button primary"
              reason={operationActionReason(allowed, 'add approvers', access.cluster)}
              disabled={busy || unknown}
            >
              {busy
                ? type === 'WEBAUTHN'
                  ? 'Creating invitation…'
                  : 'Registering…'
                : type === 'WEBAUTHN'
                  ? 'Create invitation'
                  : 'Register machine'}
            </ActionButton>
          </div>
        </form>
      </section>
    </>
  );
}
