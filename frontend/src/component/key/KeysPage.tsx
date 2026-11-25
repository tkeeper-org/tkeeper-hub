import { useState } from 'preact/hooks';
import type { Hub, Identity, KeyAction, Operation } from '../../model/hub.ts';
import { identityPage } from '../../util/json.ts';
import { operationActionReason } from '../../util/operation.ts';
import { useAccess } from '../../util/useAccess.ts';
import { useListResource } from '../../util/useResource.ts';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { ActionButton } from '../common/ActionButton.tsx';
import { ClusterAvailabilityNotice } from '../common/ClusterAvailabilityNotice.tsx';
import { ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { Select } from '../common/Select.tsx';
import { CommandPage } from './CommandPage.tsx';
import { ImportKeyPage } from './ImportKeyPage.tsx';
import { KeyDetail } from './KeyDetail.tsx';
import { KeySearch, KeySearchEmpty } from './KeySearch.tsx';

export { KeyAuthorities, KeyDetail } from './KeyDetail.tsx';
export { KeySearch, KeySearchEmpty } from './KeySearch.tsx';

export function KeysPage({
  hub,
  onOperation,
  initialKeyId,
  onSelectKey,
  onOpenAuthority
}: {
  hub: Hub;
  onOperation: (operation: Operation) => void;
  initialKeyId?: string;
  onSelectKey?: (keyId: string | null) => void;
  onOpenAuthority?: (authority: string, keyId?: string) => void;
}) {
  const access = useAccess();

  const [cursor, setCursor] = useState('');
  const [search, setSearch] = useState('');
  const [algorithm, setAlgorithm] = useState('');

  const [localSelected, setLocalSelected] = useState<Identity | string | null>(initialKeyId ?? null);
  const [action, setAction] = useState<KeyAction | 'import' | null>(null);
  const [completed, setCompleted] = useState('');

  const selected = onSelectKey ? (initialKeyId ?? null) : localSelected;

  function setSelected(value: Identity | string | null) {
    if (onSelectKey) {
      onSelectKey(typeof value === 'string' ? value : (value?.keyId ?? null));
    } else {
      setLocalSelected(value);
    }
  }

  const canOpen = ['readPublicKey', 'refreshKey', 'rotateKey', 'destroyKey', 'sign'].some(
    (action) => access.actions[action]
  );

  const resource = useListResource(
    hub,
    access.actions.identityList
      ? `/v1/identities?limit=100${cursor ? `&lastSeen=${encodeURIComponent(cursor)}` : ''}`
      : '',
    identityPage
  );

  const query = search.trim().toLowerCase();
  const rows = (resource.data?.items ?? []).filter((row) =>
    row.keyId.toLowerCase().includes(query) && (!algorithm || row.algorithm === algorithm)
  );
  const selectedIdentity = typeof selected === 'string' ? resource.data?.items.find((row) => row.keyId === selected) : selected ?? undefined;

  function finish(operation: Operation | null) {
    const label = action === 'create' ? 'Key created.' : action === 'import' ? 'Key imported.' : 'Request completed.';

    setAction(null);

    if (operation) {
      setSelected(null);
      onOperation(operation);
    } else {
      setCompleted(label);
      setSelected(null);
      resource.reload();
    }
  }

  if (action === 'import') {
    return <ImportKeyPage hub={hub} onBack={() => setAction(null)} onComplete={() => finish(null)} />;
  }

  if (action) {
    return (
      <CommandPage
        key={`${action}:${typeof selected === 'string' ? selected : (selected?.keyId ?? '')}`}
        hub={hub}
        action={action}
        identity={selectedIdentity}
        keyId={typeof selected === 'string' ? selected : undefined}
        onClose={() => setAction(null)}
        onComplete={finish}
      />
    );
  }

  if (selected) {
    return (
      <KeyDetail
        key={typeof selected === 'string' ? selected : selected.keyId}
        hub={hub}
        keyId={typeof selected === 'string' ? selected : selected.keyId}
        identity={selectedIdentity}
        onBack={() => setSelected(null)}
        onAction={setAction}
        onOpenAuthority={onOpenAuthority}
      />
    );
  }

  return (
    <>
      <header class="page-head">
        <div>
          <h1>Identity Keys</h1>
          <p>Create or import keys and assign signing authorities.</p>
        </div>
        <div class="head-actions">
          {access.actions.identityList && (
            <button
              class="icon-button bordered"
              title="Refresh keys"
              aria-label="Refresh keys"
              aria-busy={resource.refreshing || undefined}
              data-refreshing={resource.refreshing || undefined}
              disabled={resource.refreshing}
              onClick={resource.reload}
            >
              <Icon name="refresh" />
            </button>
          )}
          <ActionButton
            class="button"
            reason={operationActionReason(
              access.actions.importKey && access.platforms.length > 0,
              'import keys',
              access.cluster
            )}
            onClick={() => {
              setSelected(null);
              setAction('import');
            }}
          >
            Import key
          </ActionButton>
          <ActionButton
            class="button primary"
            reason={operationActionReason(
              access.actions.createKey && access.platforms.length > 0,
              'create keys',
              access.cluster
            )}
            onClick={() => {
              setSelected(null);
              setAction('create');
            }}
          >
            <Icon name="plus" />
            Create key
          </ActionButton>
        </div>
      </header>
      <ClusterAvailabilityNotice cluster={access.cluster} purpose="keys" />
      {completed && (
        <div class="inline-success" role="status">
          <Icon name="check" />
          {completed}
          <button class="text-button" onClick={() => setCompleted('')}>
            Dismiss
          </button>
        </div>
      )}
      {(access.actions.identityList || canOpen) && (
        <div class="table-surface">
          <KeySearch
            value={search}
            onChange={setSearch}
            onOpen={
              canOpen
                ? (keyId) => setSelected((!resource.stale && resource.data?.items.find((row) => row.keyId === keyId)) || keyId)
                : undefined
            }
          >
            {access.actions.identityList && (
              <Select
                class="filter-select"
                aria-label="Algorithm"
                value={algorithm}
                onChange={(event) => setAlgorithm(event.currentTarget.value)}
              >
                <option value="">All algorithms</option>
                {[...new Set(resource.data?.items.map((row) => row.algorithm) ?? [])].map((value) => (
                  <option key={value}>{value}</option>
                ))}
              </Select>
            )}
          </KeySearch>
          {access.actions.identityList ? (
            <>
              <ErrorNotice error={resource.error} />
              {resource.loading && !rows.length ? (
                <ListLoading label="Loading keys…" />
              ) : !resource.error && rows.length > 0 ? (
                <div class="table-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Key</th>
                        <th>Algorithm</th>
                        <th>Generation</th>
                        <th>Authorities</th>
                        <th>
                          <span class="sr-only">Open</span>
                        </th>
                      </tr>
                    </thead>
                    <ListRows batch={resource.data} stale={resource.stale}>
                      {rows.map((row) => (
                        <tr key={row.keyId}>
                          <td>
                            <button class="row-link key-label" onClick={() => setSelected(row)}>
                              <span class="key-icon">
                                <Icon name="key" size={18} />
                              </span>
                              <span>{row.keyId}</span>
                            </button>
                          </td>
                          <td class="secondary">{row.algorithm}</td>
                          <td>{row.generation}</td>
                          <td class="secondary">{row.authorities.join(', ') || 'None'}</td>
                          <td class="table-end">
                            <button
                              class="icon-button"
                              aria-label={`Open ${row.keyId}`}
                              onClick={() => setSelected(row)}
                            >
                              <Icon name="chevron" size={16} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </ListRows>
                  </table>
                </div>
              ) : (
                !resource.error && (
                  <KeySearchEmpty
                    value={search}
                    filtered={Boolean(algorithm)}
                    onOpen={canOpen ? (keyId) => setSelected(keyId) : undefined}
                  />
                )
              )}
              <div class="table-footer" hidden={!resource.data}>
                <span>
                  {rows.length} {rows.length === 1 ? 'key' : 'keys'}
                </span>
                <div>
                  {cursor && (
                    <button class="text-button" disabled={resource.loading} onClick={() => setCursor('')}>
                      First page
                    </button>
                  )}
                  {resource.data?.nextCursor && (
                    <button
                      class="text-button"
                      disabled={resource.loading}
                      onClick={() => {
                        setCursor(resource.data!.nextCursor!);
                        setSearch('');
                      }}
                    >
                      Next page
                      <Icon name="arrow" size={14} />
                    </button>
                  )}
                </div>
              </div>
            </>
          ) : (
            <KeySearchEmpty
              value={search}
              listUnavailable
              onOpen={canOpen ? (keyId) => setSelected(keyId) : undefined}
            />
          )}
        </div>
      )}
    </>
  );
}
