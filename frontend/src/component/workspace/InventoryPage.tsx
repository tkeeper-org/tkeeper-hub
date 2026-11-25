import { Select } from '../common/Select.tsx';
import { useState } from 'preact/hooks';
import type { Hub, JsonObject } from '../../model/hub.ts';
import { downloadJson } from '../../util/download.ts';
import { number, object, text } from '../../util/json.ts';
import { useListResource } from '../../util/useResource.ts';
import { useAccess } from '../../util/useAccess.ts';
import { Empty, ErrorNotice, Notice } from '../common/Feedback.tsx';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { Icon } from '../common/Icon.tsx';
import { JsonView } from '../common/JsonView.tsx';
import { timestamp } from '../../util/time.ts';
import { RecordFields } from '../common/RecordFields.tsx';
import { StateLabel } from '../common/Status.tsx';
import { WorkspaceTabs } from '../common/WorkspaceTabs.tsx';
import { RequestSummary } from '../operation/RequestSummary.tsx';

export function InventoryPage({ hub }: { hub: Hub }) {
  const access = useAccess();

  const tabs = [
    { id: 'inventory', label: 'Identity Keys', permission: 'inventory' },
    { id: 'expiration', label: 'Expiration', permission: 'expiredInventory' }
  ].filter((item) => access.actions[item.permission]);

  const [selectedTab, setTab] = useState('inventory');

  const tab = tabs.some((item) => item.id === selectedTab) ? selectedTab : tabs[0]?.id;

  return (
    <>
      <header class="page-head">
        <div>
          <h1>Inventory</h1>
          <p>Keys, generations and expiration dates.</p>
        </div>
      </header>
      {tabs.length ? (
        <>
          <WorkspaceTabs value={tab!} items={tabs} onChange={setTab} label="Inventory views" />
          {tab === 'inventory' ? <Inventory hub={hub} /> : <Expirations hub={hub} />}
        </>
      ) : (
        <Empty title="No inventory views available">Choose another section from the navigation.</Empty>
      )}
    </>
  );
}

function Inventory({ hub }: { hub: Hub }) {
  const [key, setKey] = useState('');
  const [owner, setOwner] = useState('');
  const [historical, setHistorical] = useState(false);

  const [path, setPath] = useState('/v1/compliance/inventory?limit=100');
  const [selected, setSelected] = useState<JsonObject | null>(null);

  const resource = useListResource(hub, path, (value) => {
    const page = object(value);
    const inventory = object(page.inventory);

    if (!Array.isArray(inventory.items)) throw new Error('Keeper did not return an inventory.');

    return { page, inventory, items: inventory.items.map(object), nextCursor: text(page.nextCursor, '') };
  });

  function query(after = '') {
    const params = new URLSearchParams({ limit: '100' });

    const keyId = key.trim();
    const assetOwner = owner.trim();

    if (keyId) params.set('logicalId', keyId);

    if (assetOwner) params.set('assetOwner', assetOwner);

    if (historical) params.set('historical', 'true');

    if (after) params.set('lastSeen', after);

    setPath(`/v1/compliance/inventory?${params}`);
  }

  if (selected) {
    return (
      <>
        <button class="back-link" onClick={() => setSelected(null)}>
          <Icon name="back" size={16} />
          Inventory
        </button>
        <header class="page-head">
          <div>
            <h1>{text(selected.logicalId)}</h1>
            <p>Generation {number(selected.currentGeneration)}</p>
          </div>
          <button
            class="button"
            onClick={() => downloadJson(selected, `${text(selected.logicalId, 'key')}-inventory.json`)}
          >
            Export record
          </button>
        </header>
        <section class="panel record-detail">
          <div class="panel-head">
            <h2>Key information</h2>
          </div>
          <div class="panel-body">
            <RecordFields
              value={{
                Status: text(selected.status).toLowerCase().replaceAll('_', ' '),
                Algorithm: text(selected.algorithm),
                Generation: number(selected.currentGeneration),
                Owner: text(selected.assetOwner),
                'Active key': selected.hasActiveKey ?? false,
                'Integrity verified': selected.tampered !== true,
                Created: timestamp(selected.createdAt),
                Updated: timestamp(selected.updatedAt)
              }}
            />
            {selected.tampered === true && <Notice tone="danger">This key failed its integrity check.</Notice>}
            {selected.lastPendingGeneration != null && (
              <RecordFields value={{ 'Pending generation': selected.lastPendingGeneration }} />
            )}
          </div>
        </section>
        <section class="panel flow-section">
          <div class="panel-head">
            <h2>Protection</h2>
          </div>
          <div class="panel-body">
            <RequestSummary value={{ policy: selected.policy ?? null }} />
          </div>
        </section>
        <section class="panel flow-section">
          <div class="panel-head">
            <h2>Authorities</h2>
          </div>
          <div class="panel-body">
            {Array.isArray(selected.authorities) && selected.authorities.length ? (
              selected.authorities.map((authority, index) => {
                const row = object(authority);

                return (
                  <div class="inventory-authority" key={index}>
                    <h3>{text(row.id, 'Authority')}</h3>
                  </div>
                );
              })
            ) : (
              <p class="secondary">No authorities assigned.</p>
            )}
            <JsonView value={selected} label="Inventory record" />
          </div>
        </section>
      </>
    );
  }

  return (
    <section class="table-surface">
      <form
        class="table-toolbar inventory-filters"
        onSubmit={(event) => {
          event.preventDefault();
          query();
        }}
      >
        <label class="field">
          Key
          <input placeholder="All keys" value={key} onInput={(event) => setKey(event.currentTarget.value)} />
        </label>
        <label class="field">
          Owner
          <input placeholder="All owners" value={owner} onInput={(event) => setOwner(event.currentTarget.value)} />
        </label>
        <label class="checkbox-field">
          <input
            type="checkbox"
            checked={historical}
            onChange={(event) => setHistorical(event.currentTarget.checked)}
          />
          Include history
        </label>
        <button class="button">Apply filters</button>
        <button type="button" class="icon-button bordered" aria-label="Refresh inventory" aria-busy={resource.refreshing || undefined}
          data-refreshing={resource.refreshing || undefined} disabled={resource.refreshing} onClick={resource.reload}>
          <Icon name="refresh" />
        </button>
      </form>
      <ErrorNotice error={resource.error} />
      {resource.loading && !resource.data?.items.length ? (
        <ListLoading label="Loading inventory…" />
      ) : resource.data && resource.data.items.length ? (
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Key</th>
                <th>Algorithm</th>
                <th>Generation</th>
                <th>Owner</th>
                <th>Status</th>
                <th>
                  <span class="sr-only">Details</span>
                </th>
              </tr>
            </thead>
            <ListRows batch={resource.data} stale={resource.stale}>
              {resource.data.items.map((row, index) => (
                <tr key={`${text(row.logicalId, String(index))}:${number(row.currentGeneration)}`}>
                  <td>
                    <button class="row-link" onClick={() => setSelected(row)}>
                      <span class="key-icon">
                        <Icon name="key" size={18} />
                      </span>
                      <span class="cell-title">{text(row.logicalId)}</span>
                    </button>
                  </td>
                  <td class="secondary">{text(row.algorithm)}</td>
                  <td>{number(row.currentGeneration)}</td>
                  <td>{text(row.assetOwner)}</td>
                  <td>
                    <StateLabel value={row.status} />
                    {row.tampered === true && <span class="cell-subtitle danger-text">Integrity check failed</span>}
                  </td>
                  <td class="table-end">
                    <button
                      class="icon-button"
                      aria-label={`Open ${text(row.logicalId)} inventory`}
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
        !resource.error && <Empty title="No keys found">Try a different key or owner.</Empty>
      )}
      {resource.data && (
        <div class="table-footer">
          <span>
            {resource.data.items.length} keys · Updated {timestamp(resource.data.inventory.generatedAt)}
          </span>
          <div>
            <button class="text-button" disabled={resource.stale} onClick={() => downloadJson(resource.data!.page, 'key-inventory.json')}>
              Export inventory
            </button>
            {resource.data.nextCursor && (
              <button class="text-button" disabled={resource.loading} onClick={() => query(resource.data!.nextCursor)}>
                Next keys
                <Icon name="arrow" size={14} />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}

function Expirations({ hub }: { hub: Hub }) {
  const [view, setView] = useState('upcoming');
  const [type, setType] = useState('apply');
  const [period, setPeriod] = useState('2592000');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const [path, setPath] = useState('/v1/expirations?type=apply&windowSec=2592000&limit=100');
  const [error, setError] = useState<Error | null>(null);

  const resource = useListResource(hub, path, (value) => {
    const page = object(value);

    if (!Array.isArray(page.items)) throw new Error('Keeper did not return an expiration list.');

    return { items: page.items.map(object), nextCursor: text(page.next, '') };
  });

  function query(cursor = '') {
    try {
      const params = new URLSearchParams({ limit: '100' });

      if (view === 'upcoming' || view === 'expired') params.set('type', type);

      if (view !== 'expired') {
        if (view === 'upcoming' && period === 'range') {
          if (!to) throw new Error('Choose an end date.');

          const end = Math.floor(new Date(to).getTime() / 1000);
          const start = from ? Math.floor(new Date(from).getTime() / 1000) : 0;

          if (!Number.isFinite(start) || !Number.isFinite(end)) {
            throw new Error('Choose a date range with the start before the end.');
          }

          if (start > end) throw new Error('Choose a date range with the start before the end.');

          if (from) params.set('from', String(start));

          params.set('to', String(end));
        } else {
          params.set('windowSec', period === 'range' ? '2592000' : period);
        }
      }

      if (cursor) params.set('cursor', cursor);

      setPath(`/v1/expirations${view === 'upcoming' ? '' : `/${view}`}?${params}`);
      setError(null);
    } catch (failure) {
      setError(failure as Error);
    }
  }

  return (
    <section class="table-surface">
      <form
        class="table-toolbar expiration-filters"
        onSubmit={(event) => {
          event.preventDefault();
          query();
        }}
      >
        <label class="field">
          View
          <Select value={view} onChange={(event) => setView(event.currentTarget.value)}>
            <option value="upcoming">Upcoming</option>
            <option value="expired">Expired</option>
            <option value="apply">New action window</option>
            <option value="process">Data processing window</option>
          </Select>
        </label>
        {(view === 'upcoming' || view === 'expired') && (
          <label class="field">
            Key use
            <Select value={type} onChange={(event) => setType(event.currentTarget.value)}>
              <option value="apply">New actions</option>
              <option value="process">Processing existing data</option>
            </Select>
          </label>
        )}
        {view !== 'expired' && (
          <label class="field">
            Within
            <Select value={period} onChange={(event) => setPeriod(event.currentTarget.value)}>
              <option value="86400">24 hours</option>
              <option value="604800">7 days</option>
              <option value="2592000">30 days</option>
              <option value="7776000">90 days</option>
              {view === 'upcoming' && <option value="range">Date range</option>}
            </Select>
          </label>
        )}
        {view === 'upcoming' && period === 'range' && (
          <>
            <label class="field">
              From
              <input type="datetime-local" value={from} onInput={(event) => setFrom(event.currentTarget.value)} />
            </label>
            <label class="field">
              Until
              <input type="datetime-local" value={to} required onInput={(event) => setTo(event.currentTarget.value)} />
            </label>
          </>
        )}
        <button class="button">Show keys</button>
      </form>
      <ErrorNotice error={error || resource.error} />
      {resource.loading && !resource.data?.items.length ? (
        <ListLoading label="Loading expirations…" />
      ) : resource.data?.items.length ? (
        <div class="table-scroll">
          <table>
            <thead>
              <tr>
                <th>Key</th>
                <th>Generation</th>
                <th>Key use</th>
                <th>Expiration</th>
              </tr>
            </thead>
            <ListRows batch={resource.data} stale={resource.stale}>
              {resource.data.items.map((row, index) => (
                <tr key={`${text(row.logicalId, String(index))}:${number(row.generation)}:${text(row.type)}`}>
                  <td>{text(row.logicalId)}</td>
                  <td>{number(row.generation)}</td>
                  <td>
                    {row.type === 'apply' || row.type === 'APPLY' ? (
                      'New actions'
                    ) : row.type === 'process' || row.type === 'PROCESS' ? (
                      'Processing existing data'
                    ) : (
                      <StateLabel value={row.type} />
                    )}
                  </td>
                  <td>{timestamp(row.expiresAt)}</td>
                </tr>
              ))}
            </ListRows>
          </table>
        </div>
      ) : (
        !resource.error && (
          <Empty icon="clock" title="No keys in this period">
            Try another view or date range.
          </Empty>
        )
      )}
      {resource.data && (
        <div class="table-footer">
          <span>{resource.data.items.length} keys</span>
          <div>
            <button class="text-button" disabled={resource.stale} onClick={() => downloadJson(resource.data!.items, 'key-expiration.json')}>
              Export list
            </button>
            {resource.data.nextCursor && (
              <button class="text-button" disabled={resource.loading} onClick={() => query(resource.data!.nextCursor)}>
                Next keys
                <Icon name="arrow" size={14} />
              </button>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
