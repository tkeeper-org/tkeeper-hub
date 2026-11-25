import { ActionButton } from '../common/ActionButton.tsx';
import { POLICY_WRITE_REASON } from '../../constant/permissions.ts';
import { useState } from 'preact/hooks';
import type { Hub } from '../../model/hub.ts';
import type { PolicyCapabilities, PolicySource, PolicyVersion } from '../../model/policy.ts';
import { downloadPolicySource, policyDate, policyPage, policySource, policyVersion } from '../../util/policy.ts';
import { useListResource, useResource } from '../../util/useResource.ts';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { AuthorityIcon } from './AuthorityIcon.tsx';
import { Empty, ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';
import { PolicyExplanation } from './PolicyExplanation.tsx';
import { PolicySimulationPage } from './PolicySimulationPage.tsx';
import { PolicyUsage } from './PolicyUsage.tsx';
import { usePolicyContext } from '../../util/usePolicyContext.ts';
import { nextPolicyVersion, withPolicyVersion } from '../../util/policy-lifecycle.ts';

export function PolicyHistory({
  hub,
  id,
  capabilities,
  onBack,
  onEdit,
  onCreateVersion
}: {
  hub: Hub;
  id: string;
  capabilities: PolicyCapabilities;
  onBack: () => void;
  onEdit: () => void;
  onCreateVersion?: (source: PolicySource) => void;
}) {
  const [cursor, setCursor] = useState('');
  const [selected, setSelected] = useState<PolicyVersion | null>(null);

  const [simulationRelease, setSimulationRelease] = useState<string>();
  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  const versions = useListResource(
    hub,
    `/v1/policies/versions?id=${encodeURIComponent(id)}&limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
    policyPage(policyVersion),
    { scope: `policy-history:${id}` }
  );

  const release = selected ?? versions.data?.items[0] ?? null;

  const source = useResource(
    hub,
    release ? `/v1/policies/versions/${encodeURIComponent(release.releaseId)}/source` : '',
    policySource
  );

  const context = usePolicyContext(hub, id);

  const createVersion = () => {
    if (!source.data || !release) return;

    if (!context.data) return;

    try {
      if (onCreateVersion) {
        const label = nextPolicyVersion(context.data.versions, release.version);

        onCreateVersion(withPolicyVersion(source.data, label));
      }
    } catch (failure) {
      setError(failure as Error);
    }
  };

  const retry = async () => {
    if (!release || !capabilities.publish) return;

    setBusy(true);
    setError(null);

    try {
      const path = `/v1/policies/versions/${encodeURIComponent(release.releaseId)}/publish`;
      const response = await hub.request(path, { method: 'POST' });
      const published = policyVersion(response.body);

      setSelected(published);

      versions.reload();
      context.reload();
    } catch (failure) {
      setError(failure instanceof Error ? failure : new Error('Could not finish this publication.'));
    } finally {
      setBusy(false);
    }
  };

  const canSimulate = capabilities.write && !hub.example && release?.state === 'PUBLISHED' && source.data?.format === 'EDICT' && !source.loading;

  if (canSimulate && source.data && release.releaseId === simulationRelease) {
    return (
      <PolicySimulationPage
        hub={hub}
        id={id}
        version={release.version}
        source={source.data.source}
        onBack={() => setSimulationRelease(undefined)}
      />
    );
  }

  return (
    <>
      <button class="back-link" onClick={onBack}>
        <Icon name="back" size={16} />
        Authorities
      </button>
      <header class="page-head">
        <div>
          <h1 class="policy-history-title"><AuthorityIcon type={release?.type} />{id}</h1>
          <p>Publication history</p>
        </div>
        <button class="button" onClick={onEdit}>
          Open draft
        </button>
      </header>
      <ErrorNotice error={versions.error ?? error} />
      {versions.loading && !versions.data ? (
        <ListLoading label="Loading publications…" compact />
      ) : !versions.error && !versions.data?.items.length ? (
        <div class="table-surface">
          <Empty icon="clock" title="No publications yet">
            Save and publish the draft when it is ready.
          </Empty>
        </div>
      ) : (
        <div class="policy-history-layout">
          <aside class="policy-release-list" aria-label="Publications">
            <ListRows as="div" class="policy-release-rows" batch={versions.data} stale={versions.stale}>
              {versions.data?.items.map((version) => (
                <button
                  class={release?.releaseId === version.releaseId ? 'selected' : ''}
                  key={version.releaseId}
                  onClick={() => {
                    setSelected(version);
                    setError(null);
                  }}
                >
                  <span>
                    <strong>Version label {version.version}</strong>
                    <span class={`policy-publication-state ${version.state === 'PUBLISHED' ? 'is-published' : ''}`}>
                      {version.state === 'PUBLISHED' ? 'Published' : 'Pending'}
                    </span>
                  </span>
                  <small>{policyDate(version.createdAt)}</small>
                  {context.data?.keys && (
                    <small>
                      {context.data.keys.filter((key) => key.oci === version.oci).length} current{' '}
                      {context.data.keys.filter((key) => key.oci === version.oci).length === 1 ? 'key' : 'keys'}
                    </small>
                  )}
                </button>
              ))}
            </ListRows>
            <div class="policy-list-pagination">
              {cursor && (
                <button
                  class="text-button"
                  disabled={versions.loading}
                  onClick={() => {
                    setCursor('');
                    setSelected(null);
                  }}
                >
                  Newest publications
                </button>
              )}
              {versions.data?.nextCursor && (
                <button
                  class="text-button"
                  disabled={versions.loading}
                  onClick={() => {
                    setCursor(versions.data!.nextCursor!);
                    setSelected(null);
                  }}
                >
                  Older publications
                </button>
              )}
            </div>
          </aside>
          {release && (
            <section class="policy-release-detail" inert={versions.stale || undefined} aria-busy={versions.stale || undefined}>
              <div class="section-heading">
                <h2>Version label {release.version}</h2>
                <div class="head-actions">
                  {canSimulate && (
                    <button type="button" class="button" onClick={() => setSimulationRelease(release.releaseId)}>Simulate</button>
                  )}
                  {source.data && (
                    <button
                      class="button"
                      onClick={() => downloadPolicySource(source.data!, `${release.id}-${release.version}`)}
                    >
                      Download source
                    </button>
                  )}
                  {source.data && onCreateVersion && (
                    <ActionButton
                      class="button"
                      reason={!capabilities.write ? POLICY_WRITE_REASON : undefined}
                      disabled={busy || !context.data}
                      onClick={createVersion}
                    >
                      Create new version
                    </ActionButton>
                  )}
                  {release.state === 'PENDING' && (
                    <ActionButton
                      class="button primary"
                      reason={!capabilities.publish ? POLICY_WRITE_REASON : undefined}
                      disabled={busy || !capabilities.registryConfigured}
                      onClick={() => void retry()}
                    >
                      {busy ? 'Publishing…' : 'Retry publication'}
                    </ActionButton>
                  )}
                </div>
              </div>
              {release.state === 'PENDING' && (
                <Notice>Publication is incomplete. Retry publishes the same saved rules.</Notice>
              )}
              {release.state === 'PUBLISHED' && (
                <p class="field-note">Published rules are permanent. Create a new version to change them.</p>
              )}
              <dl class="review-list">
                <div>
                  <dt>Created</dt>
                  <dd>{policyDate(release.createdAt)}</dd>
                </div>
                <div>
                  <dt>Published</dt>
                  <dd>{release.publishedAt ? policyDate(release.publishedAt) : 'Waiting for publication'}</dd>
                </div>
                <div>
                  <dt>Published by</dt>
                  <dd>{release.createdBySubject || '—'}</dd>
                </div>
              </dl>

              <PolicyUsage
                keys={context.data?.keys ?? null}
                selected={release}
                loading={context.loading}
                error={context.error ?? context.data?.usageError ?? null}
                onRefresh={context.reload}
              />
              <p class="field-note">
                Keep registry artifacts available while any current or older key generation references them. Current key
                usage alone does not show whether an old version can be removed.
              </p>
              <ErrorNotice error={source.error} />
              {source.loading && <Loading />}
              {source.data && (
                <>
                  <PolicyExplanation hub={hub} source={source.data.source} format={source.data.format} />
                  <details class="policy-template-source">
                    <summary>View source</summary>
                    <PolicySourceEditor
                      source={source.data.source}
                      format={source.data.format}
                      onChange={() => undefined}
                      roots={[]}
                      issues={[]}
                      readOnly
                    />
                  </details>
                </>
              )}
            </section>
          )}
        </div>
      )}
    </>
  );
}
