import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { OPERATION_STATES, PAGE_SIZE, POLL_INTERVAL_MS, STATE_LABELS } from '../../constant/ui.ts';
import { APPROVAL_REASON } from '../../constant/permissions.ts';
import { ApiError } from '../../exception/ApiError.ts';
import type { Hub, OperationSummary } from '../../model/hub.ts';
import { dateTime, operationBlocked, operationTitle, operationTypeOptions, shortId } from '../../util/operation.ts';
import { operationPage, operationStats } from '../../util/json.ts';
import { useListResource } from '../../util/useResource.ts';
import { useAccess } from '../../util/useAccess.ts';
import { Empty, ErrorNotice } from '../common/Feedback.tsx';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { ActionButton } from '../common/ActionButton.tsx';
import { Icon } from '../common/Icon.tsx';
import { Select } from '../common/Select.tsx';
import { Status } from '../common/Status.tsx';
import { OperationDetail } from './OperationDetail.tsx';
import { PasskeySetup } from '../approver/PasskeySetup.tsx';
import { OperationCounters } from './OperationCounters.tsx';
import { OperationIcon } from './OperationIcon.tsx';
import { OperationTypeFilter } from './OperationTypeFilter.tsx';

export function OperationsPage({
  hub,
  reload,
  selected,
  onSelect
}: {
  hub: Hub;
  reload: () => void;
  selected: string | null;
  onSelect: (id: string | null) => void;
}) {
  const [view, setView] = useState('all');
  const [filter, setFilter] = useState('');
  const [selectedKind, setKind] = useState('');
  const [search, setSearch] = useState('');
  const [query, setQuery] = useState('');
  const [savedCursors, setCursors] = useState<string[]>([]);
  const journal = useRef<HTMLElement>(null);
  const lastOpened = useRef<string | null>(null);

  const types = operationTypeOptions(useAccess());
  const kind = types.some((option) => option.value === selectedKind) ? selectedKind : '';
  const invalidKind = selectedKind !== kind;
  const cursors = invalidKind ? [] : savedCursors;
  const cursor = cursors.at(-1);
  const params = new URLSearchParams({ limit: String(PAGE_SIZE), view, search: query });

  if (filter) params.set('state', filter);
  if (kind) params.set('kind', kind);

  if (cursor) params.set('cursor', cursor);

  const resource = useListResource(hub, selected ? '' : `/v1/operations?${params}`, operationPage, { interval: POLL_INTERVAL_MS });
  const stats = useListResource(hub, selected ? '' : '/v1/operations/stats', operationStats, { interval: POLL_INTERVAL_MS });

  const value = resource.data;
  const scoped = value?.canReadAll === false;
  const unavailable = resource.error instanceof ApiError && resource.error.status === 403;
  const emptyJournal = stats.data?.total === 0 && !value?.items.length && !query && !kind && !filter && !cursor;

  useEffect(() => {
    if (!invalidKind) return;

    setKind('');
    setCursors([]);
  }, [invalidKind]);

  useLayoutEffect(() => {
    const previous = !selected && lastOpened.current;

    if (!previous || resource.stale || (!value && !resource.error)) return;

    const row = journal.current?.querySelector<HTMLButtonElement>(`[data-operation-id="${CSS.escape(previous)}"]`);
    const destination = row ?? journal.current;

    lastOpened.current = null;
    destination?.focus();
  }, [selected, value, resource.error, resource.stale]);

  function changed() {
    resource.reload();
    stats.reload();
    reload();
  }

  function changeView(next: string) {
    setView(next);
    setFilter('');
    setCursors([]);
  }

  function searchOperations() {
    setQuery(search.trim());
    setCursors([]);
  }

  function changeSearch(value: string) {
    setSearch(value);

    if (!value.trim()) {
      setQuery('');
      setCursors([]);
    }
  }

  useEffect(() => {
    if (search.trim() === query) return;

    const timer = setTimeout(searchOperations, 250);

    return () => clearTimeout(timer);
  }, [search, query]);

  if (selected) {
    return (
      <OperationDetail
        key={selected}
        hub={hub}
        id={selected}
        onBack={() => onSelect(null)}
        onChange={changed}
      />
    );
  }

  return (
    <>
      <header class="page-head operations-head">
        <div>
          <h1>Overview</h1>
        </div>
        <div class="head-actions">
          <button class="icon-button bordered" aria-label="Refresh operations" aria-busy={resource.refreshing || undefined}
            data-refreshing={resource.refreshing || undefined} disabled={resource.refreshing} onClick={changed}>
            <Icon name="refresh" />
          </button>
        </div>
      </header>
      <OperationCounters value={stats.data} />
      <ErrorNotice error={stats.error} />
      {hub.example && (
        <PasskeySetup
          hub={hub}
          onOperation={(operation) => {
            changed();
            onSelect(operation.operationId);
          }}
        />
      )}
      {scoped && (
        <p class="operation-scope">
          {!emptyJournal && 'Showing your requests and assigned reviews. '}Full history requires additional access.
        </p>
      )}
      <section class="table-surface operations-journal" aria-label="Operations" ref={journal} tabIndex={-1}>
        <div class="table-toolbar operations-toolbar" hidden={unavailable || emptyJournal}>
          <OperationSearch value={search} onChange={changeSearch} onSearch={searchOperations} />
          <div class="operation-filters">
            <div class="operation-views segmented" role="group" aria-label="Operation view">
              <button
                type="button"
                class={view === 'all' ? 'active' : ''}
                aria-pressed={view === 'all'}
                onClick={() => changeView('all')}
              >
                {scoped ? 'Available operations' : 'All operations'}
              </button>
              <ActionButton
                class={view === 'needs_approval' ? 'active' : ''}
                aria-pressed={view === 'needs_approval'}
                reason={value && !value.approvalParticipant ? APPROVAL_REASON : undefined}
                onClick={() => changeView('needs_approval')}
              >
                Needs my approval{value && value.pendingCount > 0 ? ` (${value.pendingCount})` : ''}
              </ActionButton>
            </div>
            <OperationTypeFilter options={types} value={kind} onChange={(next) => {
              setKind(next);
              setCursors([]);
            }} />
            <Select
              class="filter-select"
              aria-label="Operation status"
              value={filter}
              onChange={(event) => {
                setFilter(event.currentTarget.value);
                setCursors([]);
              }}
            >
              <option value="">All statuses</option>
              {OPERATION_STATES.map((state) => (
                <option key={state} value={state}>
                  {STATE_LABELS[state]}
                </option>
              ))}
            </Select>
          </div>
        </div>
        {!unavailable && <ErrorNotice error={resource.error} />}
        {unavailable ? (
          <Empty icon="lock" title="Operation history unavailable">Your account can’t view the operation history.</Empty>
        ) : resource.loading && !value?.items.length ? (
          <ListLoading label="Loading operations…" />
        ) : value?.items.length ? (
          <OperationsTable items={value.items} stale={resource.stale} onSelect={(id) => {
            lastOpened.current = id;
            onSelect(id);
          }} />
        ) : (
          !resource.error && (
            <Empty
              icon="activity"
              title={
                query || filter || kind
                  ? 'No matching operations'
                  : view === 'needs_approval'
                    ? 'No requests need your approval'
                    : scoped ? 'No operations available to you' : 'No operations yet'
              }
            >
              {query || filter || kind
                ? 'Try another filter or search.'
                : emptyJournal && scoped ? 'Your requests and assigned reviews will appear here.' : undefined}
            </Empty>
          )
        )}
        {!unavailable && (Boolean(value?.items.length) || cursors.length > 0) && (
          <OperationPagination
            count={value?.items.length ?? 0}
            page={cursors.length + 1}
            loading={resource.loading}
            nextCursor={value?.nextCursor ?? null}
            onPrevious={() => setCursors((previous) => previous.slice(0, -1))}
            onNext={(next) => setCursors((previous) => [...previous, next])}
          />
        )}
      </section>
    </>
  );
}

export function OperationSearch({
  value,
  onChange,
  onSearch
}: {
  value: string;
  onChange: (value: string) => void;
  onSearch: () => void;
}) {
  return (
    <form
      class="search operation-search"
      role="search"
      aria-label="Operations"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch();
      }}
    >
      <Icon name="search" />
      <input
        type="search"
        aria-label="Search operations"
        placeholder="Operation, key or requester"
        value={value}
        maxLength={256}
        autoComplete="off"
        spellcheck={false}
        onInput={(event) => onChange(event.currentTarget.value)}
        onKeyDown={(event) => {
          if (event.key === 'Escape') {
            event.preventDefault();
            onChange('');
          }
        }}
      />
      {value && (
        <button
          type="button"
          class="icon-button"
          aria-label="Clear search"
          onClick={(event) => {
            onChange('');
            event.currentTarget.form?.querySelector('input')?.focus();
          }}
        >
          <Icon name="close" size={14} />
        </button>
      )}
    </form>
  );
}

export function OperationPagination({
  count,
  page,
  loading,
  nextCursor,
  onPrevious,
  onNext
}: {
  count: number;
  page: number;
  loading: boolean;
  nextCursor: string | null;
  onPrevious: () => void;
  onNext: (cursor: string) => void;
}) {
  return (
    <div class="table-footer">
      <span>
        {count} on this page · Page {page}
      </span>
      <div>
        <button type="button" class="text-button" disabled={page === 1 || loading} onClick={onPrevious}>
          Previous
        </button>
        <button
          type="button"
          class="text-button"
          disabled={!nextCursor || loading}
          onClick={() => {
            if (nextCursor) onNext(nextCursor);
          }}
        >
          Next
        </button>
      </div>
    </div>
  );
}

export function OperationsTable({ items, stale, onSelect }: {
  items: OperationSummary[];
  stale?: boolean;
  onSelect: (id: string) => void;
}) {
  return (
    <div class="table-scroll operations-table">
      <table role="table" aria-label="Operations">
        <thead role="rowgroup">
          <tr role="row">
            <th role="columnheader" scope="col">
              Operation
            </th>
            <th role="columnheader" scope="col">
              Requester
            </th>
            <th role="columnheader" scope="col">
              Status
            </th>
            <th role="columnheader" scope="col">
              Created
            </th>
          </tr>
        </thead>
        <ListRows role="rowgroup" batch={items} stale={stale}>
          {items.map((item) => (
            <tr key={item.operationId} role="row">
              <td role="cell" class="operation-name">
                <button type="button" class="row-link" data-operation-id={item.operationId} onClick={() => onSelect(item.operationId)}>
                  <OperationIcon operation={item} />
                  <span>
                    <span class="cell-title">{operationTitle(item)}</span>
                    <span class="cell-subtitle">{item.keyId ?? shortId(item.operationId)}</span>
                  </span>
                </button>
              </td>
              <td role="cell" class="operation-requester">
                {item.owner?.subject ?? '—'}
                {item.receivedByMe && <span class="cell-subtitle">Your confirmation received</span>}
              </td>
              <td role="cell" class="operation-state">
                <Status state={item.state} blocked={operationBlocked(item)} />
              </td>
              <td role="cell" class="secondary operation-created">
                <time dateTime={item.createdAt}>{dateTime(item.createdAt)}</time>
              </td>
            </tr>
          ))}
        </ListRows>
      </table>
    </div>
  );
}
