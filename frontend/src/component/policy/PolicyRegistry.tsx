import { ActionButton } from '../common/ActionButton.tsx';
import { POLICY_WRITE_REASON } from '../../constant/permissions.ts';
import { useState } from 'preact/hooks';
import { ApiError } from '../../exception/ApiError.ts';
import type { Hub } from '../../model/hub.ts';
import type { PolicyCapabilities, PolicyDraft } from '../../model/policy.ts';
import { text } from '../../util/json.ts';
import { policyDraft, policyIdentity, policyPage, registryPolicy } from '../../util/policy.ts';
import { useListResource, useResource } from '../../util/useResource.ts';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { AuthorityIcon } from './AuthorityIcon.tsx';
import { Empty, ErrorNotice, Loading } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';
import { PolicyExplanation } from './PolicyExplanation.tsx';

export function PolicyRegistry({
  hub,
  capabilities,
  onImported
}: {
  hub: Hub;
  capabilities: PolicyCapabilities;
  onImported: (draft: PolicyDraft) => void;
}) {
  const [cursor, setCursor] = useState('');
  const [tag, setTag] = useState('');
  const [search, setSearch] = useState('');

  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);
  const [existing, setExisting] = useState<PolicyDraft | null>(null);

  const tags = useListResource(
    hub,
    capabilities.registryConfigured
      ? `/v1/policies/registry/tags?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`
      : '',
    policyPage((value) => text(value, ''))
  );

  const policy = useResource(
    hub,
    tag ? `/v1/policies/registry/policy?tag=${encodeURIComponent(tag)}` : '',
    registryPolicy
  );

  const query = search.toLowerCase();
  const rows = (tags.data?.items ?? []).filter((value) => value.toLowerCase().includes(query));
  const selectedAuthority = policy.data ? policyIdentity(policy.data.source.source, policy.data.source.format) : null;

  const importPolicy = async (replace = false) => {
    if (!policy.data || !capabilities.write) return;

    setBusy(true);
    setError(null);

    try {
      const identity = policyIdentity(policy.data.source.source, policy.data.source.format);

      if (!replace) {
        try {
          const response = await hub.request(`/v1/policies/draft?id=${encodeURIComponent(identity.id)}`);
          const current = policyDraft(response.body);

          setExisting(current);

          return;
        } catch (failure) {
          if (!(failure instanceof ApiError) || failure.status !== 404) throw failure;
        }
      }

      const response = await hub.request('/v1/policies/import', {
        method: 'POST',
        body: { digest: policy.data.digest, revision: replace ? existing!.revision : 0 }
      });
      const imported = policyDraft(response.body);

      onImported(imported);
    } catch (failure) {
      setError(failure instanceof Error ? failure : new Error('Could not import this authority.'));
      setExisting(null);
    } finally {
      setBusy(false);
    }
  };

  if (!capabilities.registryConfigured) {
    return (
      <div class="table-surface">
        <Empty icon="server" title="Registry unavailable">
          Configure a registry to browse and import authorities. Drafts remain available in the library.
        </Empty>
      </div>
    );
  }

  return (
    <>
      <ErrorNotice error={error} />
      <div class={`policy-registry-layout ${tag ? 'has-selection' : ''}`}>
        <aside class="policy-registry-list">
          <label class="search">
            <Icon name="search" size={17} />
            <input
              aria-label="Search tags on this page"
              placeholder="Search tags"
              value={search}
              onInput={(event) => setSearch(event.currentTarget.value)}
            />
          </label>
          <ErrorNotice error={tags.error} />
          {tags.loading && !rows.length ? (
            <ListLoading label="Loading registry tags…" compact />
          ) : rows.length ? (
            <ListRows as="div" class="policy-registry-rows" batch={tags.data} stale={tags.stale}>
              {rows.map((value) => (
                <RegistryTag
                  key={value}
                  value={value}
                  selected={tag === value}
                  disabled={busy}
                  onSelect={() => {
                    setTag(value);
                    setExisting(null);
                    setError(null);
                  }}
                />
              ))}
            </ListRows>
          ) : (
            !tags.error && (
              <Empty icon="file" title="No tags found">
                Try another search or publish an authority.
              </Empty>
            )
          )}
          <div class="policy-list-pagination">
            {cursor && (
              <button class="text-button" disabled={tags.loading} onClick={() => setCursor('')}>
                First page
              </button>
            )}
            {tags.data?.nextCursor && (
              <button class="text-button" disabled={tags.loading} onClick={() => setCursor(tags.data!.nextCursor!)}>
                Next tags
              </button>
            )}
          </div>
        </aside>
        <section class="policy-registry-detail">
          {tag && (
            <button
              type="button"
              class="text-button policy-registry-back"
              disabled={busy}
              onClick={() => {
                setTag('');
                setExisting(null);
                setError(null);
              }}
            >
              <Icon name="back" size={16} />
              Registry
            </button>
          )}
          {!tag ? (
            <Empty icon="file" title="Select an authority">
              Choose an authority to read its rules and approval requirements.
            </Empty>
          ) : (
            <>
              <div class="section-heading">
                <div>
                  <h2 class="policy-history-title"><AuthorityIcon type={selectedAuthority?.type} />{selectedAuthority?.id ?? tag}</h2>
                  {selectedAuthority && (
                    <p class="field-note">
                      Version label {selectedAuthority.version}
                    </p>
                  )}
                </div>
                <ActionButton
                  class="button primary"
                  reason={!capabilities.write ? POLICY_WRITE_REASON : undefined}
                  disabled={!policy.data || busy}
                  onClick={() => void importPolicy()}
                >
                  {busy ? 'Importing…' : 'Import as draft'}
                </ActionButton>
              </div>
              <ErrorNotice error={policy.error} />
              {policy.loading && <Loading />}
              {existing && (
                <div class="policy-conflict">
                  <h3>Replace the existing draft?</h3>
                  <p>
                    {existing.id} already has a saved draft.
                  </p>
                  <details>
                    <summary>Review the current draft</summary>
                    <pre class="policy-source-preview">{existing.source}</pre>
                  </details>
                  <div class="notice-actions">
                    <ActionButton
                      class="button primary"
                      reason={!capabilities.write ? POLICY_WRITE_REASON : undefined}
                      disabled={busy}
                      onClick={() => void importPolicy(true)}
                    >
                      Replace draft
                    </ActionButton>
                    <button class="button" disabled={busy} onClick={() => setExisting(null)}>
                      Cancel
                    </button>
                  </div>
                </div>
              )}
              {policy.data && (
                <>
                  <PolicyExplanation hub={hub} source={policy.data.source.source} format={policy.data.source.format} />
                  <details class="policy-template-source">
                    <summary>Source</summary>
                    <PolicySourceEditor
                      source={policy.data.source.source}
                      format={policy.data.source.format}
                      onChange={() => undefined}
                      roots={[]}
                      issues={[]}
                      readOnly
                    />
                  </details>
                </>
              )}
            </>
          )}
        </section>
      </div>
    </>
  );
}

export function RegistryTag({
  value,
  selected,
  disabled = false,
  onSelect
}: {
  value: string;
  selected: boolean;
  disabled?: boolean;
  onSelect: () => void;
}) {
  return (
    <button
      class={selected ? 'selected' : ''}
      aria-current={selected ? 'true' : undefined}
      disabled={disabled}
      onClick={onSelect}
    >
      <span>{value}</span>
      <Icon name="chevron" size={14} />
    </button>
  );
}
