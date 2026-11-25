import { Select } from '../common/Select.tsx';
import { useEffect, useState } from 'preact/hooks';
import type { AuthorityDraft } from '../../model/command.ts';
import type { Hub } from '../../model/hub.ts';
import type { PolicySummary } from '../../model/policy.ts';
import { policyPage, policySummary, policyVersion } from '../../util/policy.ts';
import { useResource } from '../../util/useResource.ts';
import { Icon } from '../common/Icon.tsx';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { useAccess } from '../../util/useAccess.ts';
import { object, text } from '../../util/json.ts';
import { validateAuthorityReference } from '../../util/commands.ts';
import { POLICY_TYPE_LABELS } from '../../constant/policy.ts';
import { ARBITRARY_AUTHORITY, OCI_PLACEHOLDER } from '../../constant/command.ts';

export function AuthorityFields({
  hub,
  value,
  compact = false,
  onChange
}: {
  hub: Hub;
  value: AuthorityDraft[];
  compact?: boolean;
  onChange: (value: AuthorityDraft[]) => void;
}) {
  const access = useAccess();

  const [revision, setRevision] = useState(0);

  const policies = useResource(
    hub,
    access.actions.readAuthorities ? '/v1/policies?limit=100' : '',
    policyPage(policySummary)
  );

  const available = (policies.data?.items ?? []).filter((item) => access.authorityTypes.includes(item.type));

  function update(index: number, row: AuthorityDraft) {
    onChange(value.map((item, current) => (current === index ? row : item)));
  }

  return (
    <div class="authority-fields">
      <div class="section-heading">
        <h3>Authorities</h3>
        <button
          class="text-button"
          type="button"
          disabled={value.length >= 32}
          onClick={() => onChange([...value, { id: '', oci: '' }])}
        >
          <Icon name="plus" size={14} />
          Add authority
        </button>
      </div>
      {!compact && <p class="section-description">Choose a published authority for each kind of command this key can sign.</p>}
      {value.map((row, index) => (
        <AuthorityRow
          key={`${revision}:${index}`}
          hub={hub}
          value={row}
          policies={available}
          loading={policies.loading}
          index={index}
          compact={compact}
          removable={value.length > 1}
          onChange={(next) => update(index, next)}
          onRemove={() => {
            setRevision((previous) => previous + 1);
            onChange(value.filter((_, current) => current !== index));
          }}
        />
      ))}
      {policies.error && (
        <p class="field-note">
          Published authorities could not be loaded. You can enter an existing authority reference.
        </p>
      )}
      {value.some((row) => row.id.trim() === ARBITRARY_AUTHORITY) && (
        <Notice tone="danger">With “arbitrary”, this key can sign without request-specific policy checks.</Notice>
      )}
    </div>
  );
}

function AuthorityRow({
  hub,
  value,
  policies,
  loading,
  index,
  compact,
  removable,
  onChange,
  onRemove
}: {
  hub: Hub;
  value: AuthorityDraft;
  policies: PolicySummary[];
  loading: boolean;
  index: number;
  compact: boolean;
  removable: boolean;
  onChange: (value: AuthorityDraft) => void;
  onRemove: () => void;
}) {
  const access = useAccess();

  const canRead = access.actions.readAuthorities === true;

  const [mode, setMode] = useState(
    access.builtinAuthorities.includes(value.id) ? 'builtin' : value.id || !canRead ? 'manual' : 'published'
  );
  const [policyId, setPolicyId] = useState('');
  const [showSource, setShowSource] = useState(false);

  const versions = useResource(
    hub,
    canRead && mode === 'published' && policyId
      ? `/v1/policies/versions?id=${encodeURIComponent(policyId)}&limit=100`
      : '',
    policyPage(policyVersion)
  );

  let reference = '';
  const manualReference = value.oci.trim();
  const isArbitrary = value.id.trim() === ARBITRARY_AUTHORITY;
  const shouldResolveManualAuthority = mode === 'manual' && !isArbitrary && manualReference;

  if (shouldResolveManualAuthority) {
    try {
      validateAuthorityReference(manualReference);
      reference = manualReference;
    } catch {}
  }

  const resolved = useResource(
    hub,
    reference ? `/v1/keys/authorities/resolve?oci=${encodeURIComponent(reference)}` : '',
    (data) => {
      const row = object(data);

      if (typeof row.id !== 'string' || typeof row.type !== 'string')
        throw new Error('This authority reference could not be checked.');

      return { id: row.id, type: row.type };
    }
  );

  const supported = resolved.data && access.authorityTypes.includes(resolved.data.type);

  useEffect(() => {
    const authority = resolved.data;
    const resolvedTypeChanged =
      authority && value.type !== authority.type && value.id.trim() === authority.id && supported;

    if (resolvedTypeChanged) onChange({ ...value, type: authority.type });
  }, [resolved.data, value.id, value.oci, value.type, supported]);

  const published =
    versions.data?.items.filter((item) => item.state === 'PUBLISHED' && access.authorityTypes.includes(item.type)) ??
    [];

  return (
    <fieldset class={`authority-entry${compact ? ' compact' : ''}`}>
      <legend class={compact ? 'sr-only' : undefined}>Authority {index + 1}</legend>
      <div class="authority-entry-head">
        {(!compact || showSource) && (
          <label class="field">
            Source
            <Select
              value={mode}
              onChange={(event) => {
                setMode(event.currentTarget.value);
                setPolicyId('');
                setShowSource(false);
                onChange({ id: '', oci: '' });
              }}
            >
              {canRead && <option value="published">Published authority</option>}
              <option value="manual">Existing authority reference</option>
              {access.builtinAuthorities.length > 0 && <option value="builtin">Built-in authority</option>}
            </Select>
          </label>
        )}
        {(!compact || removable) && (
          <button
            type="button"
            class="icon-button authority-remove"
            aria-label={`Remove authority ${index + 1}`}
            disabled={!removable}
            onClick={onRemove}
          >
            <Icon name="close" size={16} />
          </button>
        )}
      </div>
      {mode === 'builtin' ? (
        <label class="field">
          Built-in authority
          <Select value={value.id} required onChange={(event) => onChange({ id: event.currentTarget.value, oci: '' })}>
            <option value="">Choose an authority</option>
            {access.builtinAuthorities.map((id) => (
              <option key={id} value={id}>
                {id === ARBITRARY_AUTHORITY ? 'Arbitrary signing' : id}
              </option>
            ))}
          </Select>
        </label>
      ) : mode === 'published' ? (
        <>
          <div class="form-grid">
            <label class="field">
              Authority
              <Select
                value={policyId}
                required
                disabled={loading}
                onChange={(event) => {
                  setPolicyId(event.currentTarget.value);
                  onChange({ id: '', oci: '' });
                }}
              >
                <option value="">{loading ? 'Loading authorities…' : 'Choose an authority'}</option>
                {policies.map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.id}
                  </option>
                ))}
              </Select>
            </label>
            {policyId && (
              <label class="field">
                Published version
                <Select
                  value={value.oci}
                  required
                  disabled={versions.loading}
                  onChange={(event) => {
                    const selected = published.find((item) => item.oci === event.currentTarget.value);

                    onChange(
                      selected ? { id: selected.id, oci: selected.oci, type: selected.type, version: selected.version } : { id: '', oci: '' }
                    );
                  }}
                >
                  <option value="">{versions.loading ? 'Loading versions…' : 'Choose a published version'}</option>
                  {published.map((item) => (
                    <option key={item.releaseId} value={item.oci}>
                      {item.version}
                    </option>
                  ))}
                </Select>
              </label>
            )}
          </div>
          {!loading && !policies.length && (
            <p class="field-note">Publish an authority first, or choose an existing authority reference.</p>
          )}
          {policyId && !versions.loading && !versions.error && !published.length && (
            <p class="field-note">This authority has no published versions yet.</p>
          )}
          <ErrorNotice error={versions.error} />
        </>
      ) : (
        <div class="form-grid">
          <label class="field">
            Authority identifier
            <input
              value={value.id}
              onInput={(event) =>
                onChange({
                  ...value,
                  id: event.currentTarget.value,
                  type: undefined,
                  ...(event.currentTarget.value.trim() === ARBITRARY_AUTHORITY ? { oci: '' } : {})
                })
              }
              required
              maxLength={128}
              autoComplete="off"
              spellcheck={false}
            />
          </label>
          <label class="field">
            Published reference
            <input
              value={value.oci}
              placeholder={OCI_PLACEHOLDER}
              onInput={(event) => onChange({ ...value, oci: event.currentTarget.value, type: undefined, version: undefined })}
              required={!isArbitrary}
              disabled={isArbitrary}
              maxLength={2048}
              autoComplete="off"
              spellcheck={false}
            />
            <span class="field-note">Enter the reference supplied for this authority.</span>
          </label>
        </div>
      )}
      {compact && (canRead || access.builtinAuthorities.length > 0) && (
        <button class="text-button authority-source-toggle" type="button" aria-expanded={showSource} onClick={() => setShowSource(!showSource)}>
          {showSource ? 'Hide sources' : mode === 'published' ? 'Other sources' : 'Change source'}
        </button>
      )}
      {mode === 'manual' && reference && (
        <>
          {resolved.loading && (
            <p class="field-note" role="status">
              Checking authority…
            </p>
          )}
          <ErrorNotice error={resolved.error} />
          {resolved.data &&
            (resolved.data.id !== value.id.trim() ? (
              <p class="field-error">This reference belongs to {resolved.data.id}. Check the authority identifier.</p>
            ) : !supported ? (
              <p class="field-error">This authority needs a module that is unavailable on one or more Keepers.</p>
            ) : (
              <p class="field-note">{POLICY_TYPE_LABELS[resolved.data.type] ?? text(resolved.data.type)}</p>
            ))}
        </>
      )}
      {isArbitrary && !access.builtinAuthorities.includes(ARBITRARY_AUTHORITY) && (
        <p class="field-note">
          Keeper has not confirmed that arbitrary signing is enabled. Choose a published authority.
        </p>
      )}
    </fieldset>
  );
}
