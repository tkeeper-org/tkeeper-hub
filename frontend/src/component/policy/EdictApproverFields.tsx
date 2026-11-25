import { useRef, useState } from 'preact/hooks';
import type { EdictDeclaration } from '../../model/edict.ts';
import { EDICT_APPROVER_REFERENCE, EDICT_IDENTIFIER, EDICT_KEYWORDS } from '../../constant/edict.ts';
import { unquote } from '../../language/edict/parser.ts';
import { edictText } from '../../util/edict-document.ts';
import { edictRecordValues } from '../../util/edict-record.ts';
import { useFormPending } from '../../util/useFormPending.ts';
import { useAccess } from '../../util/useAccess.ts';
import { Select } from '../common/Select.tsx';
import type { Hub, JsonObject } from '../../model/hub.ts';
import { useApproverRegistry } from '../../util/useApproverRegistry.ts';
import { object, text } from '../../util/json.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { edictApproverName } from '../../util/approver-name.ts';
import { APPROVER_NAME_MAX_LENGTH } from '../../constant/approver.ts';

function registeredLabel(row: JsonObject): string {
  const id = text(row.id);
  const name = text(object(row.metadata ?? {}).displayName, id);

  const credential = object(row.credential ?? {});
  const kind = credential.type === 'WEBAUTHN' ? 'Passkey' : text(credential.algorithm, 'Signing key');

  return `${name} · ${kind}${name !== id ? ' · ' + id : ''}`;
}

export function EdictApproverFields({
  hub,
  declaration,
  onApply,
  onCancel,
  onPendingChange,
  usedNames = []
}: {
  hub: Hub;
  declaration?: EdictDeclaration;
  onApply: (source: string) => void;
  onCancel: () => void;
  onPendingChange?: (pending: boolean) => void;
  usedNames?: string[];
}) {
  const properties = edictRecordValues(declaration?.node);

  const read = (name: string, fallback = '') => String(unquote(properties[name] ?? edictText(fallback)));

  const [name, setName] = useState(declaration?.name ?? '');

  const automaticName = useRef('');

  const [value, setValue] = useState({
    type: read('type', 'reference'),
    id: read('id'),
    ref: read('ref'),
    algorithm: read('algorithm', 'ED25519'),
    publicKey64: read('publicKey64')
  });

  const changed = useFormPending({ name, value }, onPendingChange);

  const access = useAccess();

  const canRead = access.actions.readApprovers === true;

  const registry = useApproverRegistry(hub, value.type === 'reference');
  const registered = registry.rows.filter((row) => EDICT_APPROVER_REFERENCE.test(text(row.ref, '')));

  const choose = (ref: string) => {
    const row = registered.find((item) => item.ref === ref);

    if (!row) return;

    const id = text(row.id);

    if (!name || name === automaticName.current) {
      const displayName = text(object(row.metadata ?? {}).displayName, id);

      automaticName.current = edictApproverName(
        displayName,
        usedNames.filter((name) => name !== declaration?.name)
      );
      setName(automaticName.current);
    }

    setValue({ ...value, ref, id });
  };

  const field = (key: keyof typeof value, next: string) => setValue({ ...value, [key]: next });

  const referenceValid = EDICT_APPROVER_REFERENCE.test(value.ref);
  const nameProblem =
    !EDICT_IDENTIFIER.test(name) || name.length > APPROVER_NAME_MAX_LENGTH || EDICT_KEYWORDS.has(name)
      ? 'Use up to 64 letters, numbers or underscores. Start with a letter or underscore.'
      : usedNames.includes(name) && name !== declaration?.name
        ? 'This name is already used in the policy.'
        : null;
  const valid =
    !nameProblem &&
    value.id.trim() &&
    (value.type === 'reference' ? referenceValid : Boolean(value.publicKey64.trim()));

  const apply = () => {
    const fields =
      value.type === 'reference'
        ? { type: value.type, id: value.id, ref: value.ref }
        : { type: value.type, id: value.id, algorithm: value.algorithm, publicKey64: value.publicKey64 };

    onApply(
      `approver ${name} {\n${Object.entries(fields)
        .map(([name, value]) => `        ${name} = ${edictText(value)}`)
        .join('\n')}\n    }`
    );
  };

  return (
    <section class="edict-detail">
      <header>
        <h2>{declaration ? 'Edit approver' : 'Add approver'}</h2>
      </header>
      <label class="field">
        Credential
        <Select value={value.type} onChange={(event) => field('type', event.currentTarget.value)}>
          <option value="reference">Registered credential</option>
          <option value="public-key">Public key</option>
        </Select>
      </label>
      {value.type === 'reference' ? (
        <div class="edict-registry-reference">
          {canRead ? (
            <>
              <label class="field">
                Choose approver
                <Select
                  value={value.ref}
                  searchable
                  disabled={registry.loading}
                  onChange={(event) => choose(event.currentTarget.value)}
                >
                  <option value="">{registry.loading ? 'Loading approvers…' : 'Choose a person or machine'}</option>
                  {value.ref && !registered.some((row) => row.ref === value.ref) && (
                    <option value={value.ref}>{value.ref}</option>
                  )}
                  {registered.map((row) => (
                    <option key={text(row.ref)} value={text(row.ref)}>
                      {registeredLabel(row)}
                    </option>
                  ))}
                </Select>
              </label>
              {value.ref && <p class="field-note edict-selected-reference">{value.ref}</p>}
              <ErrorNotice error={registry.error} />
              {!registry.loading && !registry.error && !registered.length && (
                <p class="field-note">No registered approvers.</p>
              )}
              <div class="edict-inline-actions">
                <button type="button" class="text-button" disabled={registry.loading} onClick={registry.reload}>
                  Refresh list
                </button>
                <a class="text-button" href="/approvers" target="_blank" rel="noopener noreferrer">
                  Open Approvers in a new tab ↗
                </a>
              </div>
            </>
          ) : (
            <>
              <label class="field">
                Registry reference
                <input
                  value={value.ref}
                  aria-invalid={Boolean(value.ref && !referenceValid) || undefined}
                  placeholder="reviewer@sha256:…"
                  onInput={(event) => field('ref', event.currentTarget.value.trim())}
                />
                {value.ref && !referenceValid && (
                  <span class="field-error">Copy the complete reference, including its SHA-256 fingerprint.</span>
                )}
              </label>
              <p class="field-note">Ask the credential owner for its complete registry reference.</p>
            </>
          )}
        </div>
      ) : (
        <>
          <label class="field">
            Algorithm
            <Select value={value.algorithm} onChange={(event) => field('algorithm', event.currentTarget.value)}>
              {['ED25519', 'SECP256K1', 'P256', 'P384', 'P521'].map((algorithm) => (
                <option value={algorithm} key={algorithm}>
                  {algorithm}
                </option>
              ))}
            </Select>
          </label>
          <label class="field">
            Public key in Base64
            <textarea
              value={value.publicKey64}
              onInput={(event) => field('publicKey64', event.currentTarget.value)}
              rows={3}
            />
          </label>
        </>
      )}
      <div class="edict-field-grid">
        <label class="field">
          Name in policy
          <input
            value={name}
            maxLength={APPROVER_NAME_MAX_LENGTH}
            placeholder="reviewer"
            aria-invalid={Boolean(name && nameProblem) || undefined}
            onInput={(event) => {
              const next = event.currentTarget.value;
              const canRenameLocalApprover =
                (!canRead || value.type !== 'reference' || !value.ref) && (!value.id || value.id === name);

              if (canRenameLocalApprover) field('id', next);

              setName(next);
            }}
          />
          {name && nameProblem && <span class="field-error">{nameProblem}</span>}
        </label>
        <label class="field">
          Approver identity
          <input value={value.id} placeholder="reviewer" onInput={(event) => field('id', event.currentTarget.value)} />
        </label>
      </div>
      <div class="flow-actions">
        <button type="button" class="button" onClick={onCancel}>
          Cancel
        </button>
        <button type="button" class="button primary" disabled={!valid || !changed} onClick={apply}>
          Apply approver
        </button>
      </div>
    </section>
  );
}
