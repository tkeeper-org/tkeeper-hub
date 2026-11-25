import { useEffect, useRef, useState } from 'preact/hooks';
import { APPROVER_PROFILE_FIELDS } from '../../constant/approver.ts';
import { permissionReason } from '../../constant/permissions.ts';
import type { ApiResult, Hub, JsonObject } from '../../model/hub.ts';
import { approverName, cleanMetadata, credentialName, metadataOf } from '../../util/approver.ts';
import { confirmDiscard } from '../../util/confirmation.ts';
import { object, parseJson, pretty, text } from '../../util/json.ts';
import { timestamp } from '../../util/time.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { usePanelEntrance } from '../../util/usePanelEntrance.ts';
import { ActionButton } from '../common/ActionButton.tsx';
import { ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { JsonView } from '../common/JsonView.tsx';
import { RecordFields } from '../common/RecordFields.tsx';
import { ApproverNameField } from './ApproverNameField.tsx';

export function ApproverDetail({
  hub,
  reference,
  canEdit,
  onBack
}: {
  hub: Hub;
  reference: string;
  canEdit: boolean;
  onBack: () => void;
}) {
  const [record, setRecord] = useState<ApiResult | null>(null);
  const [draft, setDraft] = useState<JsonObject>({});

  const [error, setError] = useState<Error | null>(null);
  const [editing, setEditing] = useState(false);
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const pending = useRef(false);

  const path = `/v1/approvers/${encodeURIComponent(reference)}`;
  const canCompare = editing && !busy && record !== null;
  const dirty = canCompare && pretty(draft) !== pretty(metadataOf(object(record.body)));

  useUnsavedChanges(dirty);

  useEffect(() => {
    const controller = new AbortController();

    void hub
      .request(path, { signal: controller.signal })
      .then((result) => {
        if (!controller.signal.aborted) {
          setRecord(result);
          setDraft(metadataOf(object(result.body)));
        }
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure as Error);
      });

    return () => controller.abort();
  }, [hub, reference]);

  async function save(event: SubmitEvent) {
    event.preventDefault();

    if (!record?.etag || pending.current) return;

    if (!canEdit) return;

    pending.current = true;
    setBusy(true);
    setError(null);

    try {
      const result = await hub.request(`${path}/metadata`, {
        method: 'PUT',
        body: { metadata: cleanMetadata(draft) },
        headers: { 'If-Match': record.etag }
      });

      setRecord(result);
      setDraft(metadataOf(object(result.body)));
      setEditing(false);
      setSaved(true);
    } catch (failure) {
      setError(failure as Error);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  const row = record ? object(record.body) : null;
  const metadata = row ? metadataOf(row) : {};
  const panel = usePanelEntrance(row ? reference : null);

  return (
    <>
      <button
        class="text-button back-link"
        disabled={busy}
        onClick={async () => {
          if (!editing || (await confirmDiscard())) onBack();
        }}
      >
        <Icon name="arrow" size={16} />
        Approvers
      </button>
      <header class="page-head">
        <div>
          <h1>{row ? approverName(row) : 'Approver'}</h1>
          {row && <p>{credentialName(row)}</p>}
        </div>
        {row && !editing && (
          <ActionButton
            class="button"
            reason={permissionReason(canEdit, 'edit approver details')}
            onClick={() => {
              setEditing(true);
              setSaved(false);
            }}
          >
            Edit details
          </ActionButton>
        )}
      </header>
      <ErrorNotice error={error} />
      {!record && !error && <Loading />}
      {saved && <Notice tone="success">Approver details saved.</Notice>}
      {row && (
        <section class="panel" ref={panel}>
          <div class="panel-body">
            {editing ? (
              <form onSubmit={save}>
                <MetadataFields value={draft} onChange={setDraft} />
                {!record!.etag && (
                  <Notice tone="danger">Reload this approver to get the latest revision before editing.</Notice>
                )}
                <div class="task-actions">
                  <button
                    type="button"
                    class="button"
                    disabled={busy}
                    onClick={() => {
                      setDraft(metadataOf(row));
                      setEditing(false);
                      setError(null);
                    }}
                  >
                    Cancel
                  </button>
                  <ActionButton
                    type="submit"
                    class="button primary"
                    reason={permissionReason(canEdit, 'edit approver details')}
                    disabled={busy || !record!.etag}
                  >
                    {busy ? 'Saving…' : 'Save details'}
                  </ActionButton>
                </div>
              </form>
            ) : (
              <>
                <RecordFields
                  value={{
                    Name: text(metadata.displayName),
                    Email: text(metadata.email),
                    Team: text(metadata.team),
                    ID: text(row.id),
                    Reference: text(row.ref),
                    Registered: timestamp(row.createdAt),
                    Updated: timestamp(row.updatedAt)
                  }}
                />
                <JsonView value={row.credential ?? null} label="Credential details" />
                {Object.keys(metadata).some((key) => !APPROVER_PROFILE_FIELDS.has(key)) && (
                  <JsonView value={metadata} label="Additional details" />
                )}
              </>
            )}
          </div>
        </section>
      )}
    </>
  );
}

function MetadataFields({ value, onChange }: { value: JsonObject; onChange: (value: JsonObject) => void }) {
  const extras = Object.fromEntries(
    Object.entries(value).filter(([key]) => !APPROVER_PROFILE_FIELDS.has(key))
  );

  const [extraText, setExtraText] = useState(Object.keys(extras).length ? pretty(extras) : '');
  const [extraError, setExtraError] = useState<Error | null>(null);

  function updateExtras(input: string) {
    setExtraText(input);

    try {
      const parsed = input.trim() ? cleanMetadata(object(parseJson(input))) : {};

      onChange({
        displayName: text(value.displayName, ''),
        email: text(value.email, ''),
        team: text(value.team, ''),
        ...parsed
      });
      setExtraError(null);
    } catch (failure) {
      setExtraError(failure as Error);
    }
  }

  return (
    <>
      <ApproverNameField
        label="Name"
        value={text(value.displayName, '')}
        onChange={(displayName) => onChange({ ...value, displayName })}
      />
      <div class="form-grid">
        <label class="field">
          <span class="field-label">
            Email <span class="optional">Optional</span>
          </span>
          <input
            type="email"
            value={text(value.email, '')}
            maxLength={512}
            onInput={(event) => onChange({ ...value, email: event.currentTarget.value })}
            autoComplete="email"
          />
        </label>
        <label class="field">
          <span class="field-label">
            Team <span class="optional">Optional</span>
          </span>
          <input
            value={text(value.team, '')}
            maxLength={512}
            onInput={(event) => onChange({ ...value, team: event.currentTarget.value })}
          />
        </label>
      </div>
      <details class="form-disclosure">
        <summary>Additional details</summary>
        <label class="field">
          Metadata · JSON
          <textarea
            class="editor"
            rows={5}
            value={extraText}
            onInput={(event) => updateExtras(event.currentTarget.value)}
            ref={(element) => element?.setCustomValidity(extraError ? 'Enter valid metadata.' : '')}
            spellcheck={false}
          />
        </label>
        <ErrorNotice error={extraError} />
      </details>
    </>
  );
}
