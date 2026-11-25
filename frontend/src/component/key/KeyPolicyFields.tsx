import { Select } from '../common/Select.tsx';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { APPROVER_REFERENCE, MAX_KEY_APPROVERS } from '../../constant/key-policy.ts';
import type { Hub, JsonObject } from '../../model/hub.ts';
import type { KeyPolicyDraft } from '../../model/key-policy.ts';
import { object, pretty, text } from '../../util/json.ts';
import { readKeyPolicy, writeKeyPolicy } from '../../util/key-policy.ts';
import { useResource } from '../../util/useResource.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { useAccess } from '../../util/useAccess.ts';

export function KeyPolicyFields({
  hub,
  choice,
  policy,
  replacing = false,
  onChoice,
  onPolicy
}: {
  hub: Hub;
  choice: string;
  policy: string;
  replacing?: boolean;
  onChoice: (value: string) => void;
  onPolicy: (value: string) => void;
}) {
  const canReadApprovers = useAccess().actions.readApprovers === true;

  const initial = readKeyPolicy(policy);

  const [draft, setDraft] = useState<KeyPolicyDraft | null>(initial.draft);
  const [mode, setMode] = useState<'form' | 'json'>(initial.draft ? 'form' : 'json');
  const [error, setError] = useState<Error | null>(null);

  const emitted = useRef(policy);

  const [manualRef, setManualRef] = useState('');
  const [cursor, setCursor] = useState('');
  const [allApprovers, setAllApprovers] = useState<JsonObject[]>([]);

  const approvers = useResource(
    hub,
    canReadApprovers && draft?.approvalsEnabled
      ? `/v1/approvers?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
      : '',
    (value) => {
      const page = object(value);

      if (!Array.isArray(page.items)) throw new Error('Could not read the approver list.');

      return { items: page.items.map(object), nextCursor: text(page.nextCursor, '') };
    }
  );

  useEffect(() => {
    const page = approvers.data;

    if (!page) return;

    setAllApprovers((previous) => {
      const rowsByReference = new Map([...previous, ...page.items].map((row) => [text(row.ref), row]));

      return [...rowsByReference.values()];
    });
  }, [approvers.data]);

  useLayoutEffect(() => {
    if (policy === emitted.current) return;

    emitted.current = policy;

    const next = readKeyPolicy(policy);

    setDraft(next.draft);
    setMode(next.draft ? 'form' : 'json');
    setError(null);
  }, [policy]);

  function change(next: KeyPolicyDraft) {
    setDraft(next);

    try {
      const value = pretty(writeKeyPolicy(next));

      emitted.current = value;
      onPolicy(value);
      setError(null);
    } catch (failure) {
      emitted.current = '';
      onPolicy('');
      setError(failure instanceof Error ? failure : new Error('Review these settings.'));
    }
  }

  function setChoice(value: string) {
    onChoice(value);
    setError(null);

    if (value === 'json' && !policy.trim()) {
      const value = '{}';

      emitted.current = value;
      onPolicy(value);
      setDraft(readKeyPolicy(value).draft);
      setMode('form');
    }
  }

  function showForm() {
    if (mode === 'form') return;

    const next = readKeyPolicy(policy);

    if (!next.draft) {
      setError(new Error(next.reason ?? 'Use JSON to preserve this policy.'));

      return;
    }

    setDraft(next.draft);
    setMode('form');
    setError(null);
  }

  function update<K extends keyof KeyPolicyDraft>(key: K, value: KeyPolicyDraft[K]) {
    if (draft) change({ ...draft, [key]: value });
  }

  const nameOf = (row: JsonObject) =>
    text(
      row.metadata && typeof row.metadata === 'object' ? object(row.metadata).displayName : null,
      text(row.id, 'Approver')
    );

  const selectedRefs = new Set(draft?.keys.map((key) => text(key.ref, '')).filter(Boolean));
  const available = allApprovers.filter((row) => !selectedRefs.has(text(row.ref)));

  return (
    <div class="key-policy-fields">
      <div class="section-heading">
        <h3>Key protection</h3>
      </div>
      <label class="field">
        Approval and expiration rules
        <Select value={choice} onChange={(event) => setChoice(event.currentTarget.value)} required>
          <option value="">Choose key protection</option>
          <option value="none">No key approval or expiration rules</option>
          <option value="json">Configure key protection</option>
        </Select>
      </label>
      {choice === 'none' && replacing && (
        <Notice tone="danger">
          The current approval rules and expiration dates will be removed. Use current settings to preserve them.
        </Notice>
      )}
      {choice === 'json' && (
        <>
          <div class="policy-builder-toolbar">
            <div class="segmented-control" aria-label="Key protection editor">
              <button
                type="button"
                class={mode === 'form' ? 'selected' : ''}
                aria-pressed={mode === 'form'}
                onClick={showForm}
              >
                Settings
              </button>
              <button
                type="button"
                class={mode === 'json' ? 'selected' : ''}
                aria-pressed={mode === 'json'}
                disabled={mode === 'form' && Boolean(error)}
                onClick={() => {
                  setMode('json');
                  setError(null);
                }}
              >
                JSON
              </button>
            </div>
          </div>
          {mode === 'form' && draft ? (
            <div class="key-protection-form">
              <section>
                <h4>Expiration</h4>
                <p class="field-note">
                  Dates use your local time zone: {Intl.DateTimeFormat().resolvedOptions().timeZone}. Leave a deadline
                  off to keep that use available.
                </p>
                <label class="checkbox">
                  <input
                    type="checkbox"
                    checked={draft.applyEnabled}
                    onChange={(event) => update('applyEnabled', event.currentTarget.checked)}
                  />
                  Set a deadline for new actions
                </label>
                {draft.applyEnabled && (
                  <label class="field">
                    New actions allowed until
                    <input
                      type="datetime-local"
                      step="0.001"
                      required
                      value={draft.applyDate}
                      onInput={(event) => update('applyDate', event.currentTarget.value)}
                    />
                    <span class="field-note">After this time, the key cannot create new effects, such as signing.</span>
                  </label>
                )}
                <label class="checkbox">
                  <input
                    type="checkbox"
                    checked={draft.processEnabled}
                    onChange={(event) => update('processEnabled', event.currentTarget.checked)}
                  />
                  Set a deadline for processing existing data
                </label>
                {draft.processEnabled && (
                  <label class="field">
                    Existing data can be processed until
                    <input
                      type="datetime-local"
                      step="0.001"
                      required
                      value={draft.processDate}
                      onInput={(event) => update('processDate', event.currentTarget.value)}
                    />
                    <span class="field-note">This date must be later than the new-action deadline.</span>
                  </label>
                )}
                <label class="checkbox">
                  <input
                    type="checkbox"
                    checked={draft.allowHistoricalProcess}
                    onChange={(event) => update('allowHistoricalProcess', event.currentTarget.checked)}
                  />
                  Allow processing with older key generations
                </label>
                <p class="field-note">
                  Older generations must still exist and remain within their processing deadline.
                </p>
              </section>
              <section>
                <h4>Approvals</h4>
                <label class="checkbox">
                  <input
                    type="checkbox"
                    checked={draft.approvalsEnabled}
                    onChange={(event) => update('approvalsEnabled', event.currentTarget.checked)}
                  />
                  Require approval for key operations
                </label>
                {draft.approvalsEnabled && (
                  <>
                    <label class="field">
                      Require approvals for
                      <Select
                        value={draft.mode}
                        onChange={(event) => update('mode', event.currentTarget.value as 'STRICT' | 'LENIENT')}
                      >
                        <option value="STRICT">All protected key operations</option>
                        <option value="LENIENT">Key changes only</option>
                      </Select>
                      <span class="field-note">
                        {draft.mode === 'STRICT'
                          ? 'Includes rotating, refreshing and destroying a generation.'
                          : 'Rotating, refreshing and destroying a generation. Signing does not require this key-level group.'}
                      </span>
                    </label>
                    <div class="key-policy-approvers">
                      {draft.keys.map((key, index) => {
                        const row = allApprovers.find((row) => row.ref === key.ref);

                        return (
                          <div class="authority-row" key={index}>
                            <div>
                              <strong>
                                {key.ref
                                  ? row
                                    ? nameOf(row)
                                    : text(key.ref).split('@')[0]
                                  : `${text(key.algorithm, 'External')} verification key`}
                              </strong>
                              <details>
                                <summary>Credential details</summary>
                                <p class="break-word">{key.ref ? text(key.ref) : text(key.publicKey64)}</p>
                              </details>
                            </div>
                            <button
                              class="text-button danger-text"
                              type="button"
                              onClick={() =>
                                update(
                                  'keys',
                                  draft.keys.filter((_key, item) => item !== index)
                                )
                              }
                            >
                              Remove
                            </button>
                          </div>
                        );
                      })}
                    </div>
                    {canReadApprovers ? (
                      <label class="field">
                        Add registered approver
                        <Select
                          value=""
                          disabled={draft.keys.length >= MAX_KEY_APPROVERS || approvers.loading}
                          onChange={(event) => {
                            if (event.currentTarget.value)
                              update('keys', [...draft.keys, { ref: event.currentTarget.value }]);
                          }}
                        >
                          <option value="">
                            {approvers.loading ? 'Loading approvers…' : 'Choose a person or machine'}
                          </option>
                          {available.map((row) => (
                            <option value={text(row.ref)} key={text(row.ref)}>
                              {nameOf(row)} ·{' '}
                              {text(object(row.credential).type) === 'WEBAUTHN'
                                ? 'Person · Passkey'
                                : `Machine · ${text(object(row.credential).algorithm, 'Signing key')}`}
                            </option>
                          ))}
                        </Select>
                      </label>
                    ) : (
                      <div>
                        <label class="field">
                          Approver reference
                          <input
                            value={manualRef}
                            onInput={(event) => setManualRef(event.currentTarget.value)}
                            placeholder="alice@sha256:…"
                            autoComplete="off"
                            spellcheck={false}
                          />
                          <span class="field-note">
                            Ask the operator who registered this approver for their reference.
                          </span>
                        </label>
                        <button
                          class="button"
                          type="button"
                          disabled={
                            !APPROVER_REFERENCE.test(manualRef) ||
                            selectedRefs.has(manualRef) ||
                            draft.keys.length >= MAX_KEY_APPROVERS
                          }
                          onClick={() => {
                            update('keys', [...draft.keys, { ref: manualRef }]);
                            setManualRef('');
                          }}
                        >
                          Add approver
                        </button>
                      </div>
                    )}
                    <ErrorNotice error={approvers.error} />
                    {approvers.data?.nextCursor && (
                      <button class="text-button" type="button" onClick={() => setCursor(approvers.data!.nextCursor)}>
                        Load more approvers
                      </button>
                    )}
                    {canReadApprovers && !approvers.loading && !approvers.error && !allApprovers.length && (
                      <p class="field-note">Invite a person or register a machine in Approvers first.</p>
                    )}
                    <label class="field">
                      Approvals needed
                      <input
                        type="number"
                        min="1"
                        max={Math.max(1, draft.keys.length)}
                        step="1"
                        required
                        value={draft.threshold}
                        onInput={(event) => update('threshold', event.currentTarget.value)}
                      />
                      <span class="field-note">
                        {draft.keys.length
                          ? `${draft.threshold || 'Choose a count'} of ${draft.keys.length} selected approvers must approve.`
                          : 'Select at least one approver.'}{' '}
                        Signing policies may request additional approval groups.
                      </span>
                    </label>
                  </>
                )}
              </section>
              <ErrorNotice error={error} />
            </div>
          ) : (
            <>
              <label class="field">
                Key policy JSON
                <textarea
                  class="editor"
                  rows={10}
                  value={policy}
                  onInput={(event) => {
                    emitted.current = event.currentTarget.value;
                    onPolicy(event.currentTarget.value);
                    setError(null);
                  }}
                  required
                  spellcheck={false}
                  placeholder={'{\n  "allowHistoricalProcess": false\n}'}
                />
                <span class="field-note">
                  Use JSON for external credentials or settings the form cannot represent. Switching to Settings keeps
                  the document until you change a field.
                </span>
              </label>
              <ErrorNotice error={error} />
            </>
          )}
          <p class="field-note">These rules protect the key. Request-specific signing rules live in Authorities.</p>
        </>
      )}
    </div>
  );
}
