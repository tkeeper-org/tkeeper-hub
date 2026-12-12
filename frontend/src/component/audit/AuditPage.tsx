import { AUDIT_FILENAME_UNSAFE, AUDIT_PAGE_SIZE, exampleAuditLines, MAX_AUDIT_BYTES } from '../../constant/audit.ts';
import { useEffect, useRef, useState } from 'preact/hooks';
import type { AuditGroup, AuditProgress, AuditResult } from '../../model/audit.ts';
import type { Hub, Json } from '../../model/hub.ts';
import type { KeeperPeer } from '../../model/system.ts';
import { auditRequestChunks, groupAuditRecords, verifyAuditGroups } from '../../util/audit.ts';
import { downloadJson } from '../../util/download.ts';
import { object } from '../../util/json.ts';
import { parseAuditInput } from '../../util/parseAuditInput.ts';
import { keeperPeerList } from '../../util/system.ts';
import { useListResource } from '../../util/useResource.ts';
import { ListRows } from '../common/ListRows.tsx';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { Empty, ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { JsonView } from '../common/JsonView.tsx';
import { Select } from '../common/Select.tsx';
import { RecordFields } from '../common/RecordFields.tsx';
import { timestamp } from '../../util/time.ts';

function auditResultLabel(row: AuditResult): string {
  if (row.valid === null) return 'Unavailable';
  if (!row.valid && row.record.keyVersion === null) return 'Unsigned';

  return row.valid ? 'Valid' : 'Invalid';
}

export function AuditPage({ hub }: { hub: Hub }) {
  return (
    <>
      <header class="page-head">
        <div>
          <h1>Audit</h1>
          <p>Verify records with the Keeper peer that wrote them.</p>
        </div>
      </header>
      <AuditForm hub={hub} />
    </>
  );
}

function AuditForm({ hub }: { hub: Hub }) {
  const [input, setInput] = useState('');
  const [filename, setFilename] = useState('');
  const [groups, setGroups] = useState<AuditGroup[] | null>(null);

  const [results, setResults] = useState<AuditResult[] | null>(null);
  const [progress, setProgress] = useState<AuditProgress | null>(null);

  const [error, setError] = useState<Error | null>(null);
  const [parsing, setParsing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [stopping, setStopping] = useState(false);

  const pending = useRef(false);
  const parser = useRef<AbortController | null>(null);
  const run = useRef<AbortController | null>(null);

  const mounted = useRef(true);

  const peers = useListResource(hub, '/v1/system/peers', (value) =>
    hub.example ? (object(value).items as unknown as KeeperPeer[]) : keeperPeerList(value).items
  );

  useUnsavedChanges(parsing || busy || ((Boolean(input.trim()) || Boolean(groups)) && !results));

  useEffect(
    () => () => {
      mounted.current = false;
      parser.current?.abort();
      run.current?.abort();
    },
    []
  );

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [Boolean(results), Boolean(groups)]);

  async function load(contents: string, name = '') {
    if (pending.current || parsing) return;

    const controller = new AbortController();

    parser.current?.abort();
    parser.current = controller;

    setFilename(name);
    setParsing(true);
    setError(null);

    try {
      if (!peers.data) throw new Error('Keeper identities are unavailable. Refresh the peers before loading records.');

      const records = await parseAuditInput(contents, controller.signal);

      const next = groupAuditRecords(records, peers.data);

      auditRequestChunks(next);

      if (!controller.signal.aborted) {
        setGroups(next);
        setInput('');
      }
    } catch (failure) {
      if (!controller.signal.aborted) setError(failure as Error);
    } finally {
      if (!controller.signal.aborted) setParsing(false);
    }
  }

  async function upload(file?: File) {
    if (!file) return;

    try {
      if (file.size > MAX_AUDIT_BYTES) throw new Error('Choose an audit file smaller than 20 MB.');

      await load(await file.text(), file.name);
    } catch (failure) {
      setError(failure as Error);
    }
  }

  async function verify() {
    if (!groups || pending.current) return;

    pending.current = true;
    setBusy(true);
    setStopping(false);
    setResults([]);
    setError(null);

    const controller = new AbortController();

    run.current = controller;

    try {
      await verifyAuditGroups(hub, groups, {
        signal: controller.signal,
        onProgress: (value, rows) => {
          if (!mounted.current) return;

          setProgress(value);

          if (rows.length) setResults((previous) => [...(previous ?? []), ...rows]);
        }
      });
    } catch (failure) {
      if (mounted.current) setError(failure as Error);
    } finally {
      pending.current = false;

      if (mounted.current) setBusy(false);
    }
  }

  if (results) {
    return (
      <AuditResults
        results={results}
        progress={progress}
        busy={busy}
        stopping={stopping}
        example={hub.example}
        error={error}
        onStop={() => {
          run.current?.abort();
          setStopping(true);
        }}
        onAgain={() => {
          setResults(null);
          setGroups(null);
          setProgress(null);
          setFilename('');
          setInput('');
          setError(null);
        }}
      />
    );
  }

  if (groups) {
    const records = groups.flatMap((group) => group.records);
    const times = records.map((record) => record.timestamp);
    const first = Math.min(...times);
    const last = Math.max(...times);

    return (
      <section class="panel">
        <div class="panel-head">
          <h2>
            {records.length.toLocaleString()} {records.length === 1 ? 'record ready' : 'records ready'}
          </h2>
          <button
            class="text-button"
            onClick={() => {
              setGroups(null);
              setError(null);
            }}
          >
            Choose other records
          </button>
        </div>
        <div class="panel-body">
          {filename && <p class="audit-filename">{filename}</p>}
          <RecordFields
            value={{
              Keepers: groups.length,
              Recorded: first === last ? timestamp(first) : `${timestamp(first)} – ${timestamp(last)}`
            }}
          />
          <div class="audit-peer-summary">
            {groups.map((group) => (
              <div key={group.peer.id}>
                <span>
                  {group.peer.name}
                  <small>Peer ID {group.records[0].peerId}</small>
                </span>
                <strong>
                  {group.records.length.toLocaleString()} {group.records.length === 1 ? 'record' : 'records'}
                </strong>
              </div>
            ))}
          </div>
          <details class="audit-sample">
            <summary>Preview {Math.min(records.length, 5)} records</summary>
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Record</th>
                    <th>Peer ID</th>
                    <th>Integrity key version</th>
                    <th>Recorded</th>
                  </tr>
                </thead>
                <tbody>
                  {records.slice(0, 5).map((record) => (
                    <tr key={record.id}>
                      <td>{record.id}</td>
                      <td>{record.peerId}</td>
                      <td>{record.keyVersion ?? '—'}</td>
                      <td>{timestamp(record.timestamp)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
          <ErrorNotice error={error} />
          <div class="task-actions">
            <button class="button primary" onClick={() => void verify()}>
              Verify {records.length.toLocaleString()} {records.length === 1 ? 'record' : 'records'}
              <Icon name="arrow" size={15} />
            </button>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section class="panel">
      <div class="panel-head">
        <h2>Verify audit records</h2>
      </div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void load(input);
        }}
      >
        <fieldset class="audit-input-fieldset" disabled={parsing || peers.loading}>
          <div class="panel-body">
            <div class="audit-file-actions">
              <label class="file-button button primary">
                <Icon name="upload" size={16} />
                Choose file
                <input
                  type="file"
                  accept=".json,.jsonl,application/json"
                  onChange={(event) => void upload(event.currentTarget.files?.[0])}
                />
              </label>
              {hub.example && (
                <button
                  type="button"
                  class="text-button"
                  onClick={() => void load(JSON.stringify(exampleAuditLines(true)))}
                >
                  Use example records
                </button>
              )}
            </div>
            <p class="audit-upload-note">One or more records · JSON or JSON Lines · Up to 25,000 records and 20 MB</p>
            <label class="field">
              Or paste records
              <textarea
                class="editor"
                required
                rows={7}
                spellcheck={false}
                value={input}
                onInput={(event) => {
                  setInput(event.currentTarget.value);
                  setFilename('');
                  setError(null);
                }}
              />
            </label>
            <ErrorNotice error={error || peers.error} />
            {peers.error && (
              <button type="button" class="text-button" onClick={peers.reload}>
                Refresh peers
              </button>
            )}
            <div class="task-actions">
              <button class="button" disabled={!input.trim() || parsing}>
                {parsing ? 'Reading records…' : 'Load records'}
              </button>
            </div>
          </div>
        </fieldset>
        {parsing && (
          <p class="audit-reading" role="status">
            Reading records…
          </p>
        )}
      </form>
    </section>
  );
}

function AuditResults({
  results,
  progress,
  busy,
  stopping,
  example,
  error,
  onStop,
  onAgain
}: {
  results: AuditResult[];
  progress: AuditProgress | null;
  busy: boolean;
  stopping: boolean;
  example: boolean;
  error: Error | null;
  onStop: () => void;
  onAgain: () => void;
}) {
  const [filter, setFilter] = useState('all');
  const [peerId, setPeerId] = useState('');
  const [query, setQuery] = useState('');
  const [page, setPage] = useState(0);
  const [selected, setSelected] = useState<AuditResult | null>(null);

  const table = useRef<HTMLDivElement>(null);

  useEffect(() => {
    window.scrollTo({ top: 0 });
  }, [selected?.record.id]);

  useEffect(() => {
    if (table.current) table.current.scrollTop = 0;
  }, [page, query, peerId, filter]);

  const counts = {
    passed: results.filter((row) => row.valid === true).length,
    failed: results.filter((row) => row.valid === false).length,
    unavailable: results.filter((row) => row.valid === null).length
  };

  const search = query.trim().toLocaleLowerCase();
  const filtered = results.filter((row) => {
    if (peerId && row.peer.id !== peerId) return false;

    const match = !search || `${row.record.id} ${row.record.event} ${row.record.requestId ?? ''}`.toLocaleLowerCase().includes(search);

    if (!match) return false;

    return filter === 'all' ||
      (filter === 'passed' && row.valid === true) ||
      (filter === 'failed' && row.valid === false) ||
      (filter === 'unavailable' && row.valid === null);
  });

  const pages = Math.max(1, Math.ceil(filtered.length / AUDIT_PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = filtered.slice(current * AUDIT_PAGE_SIZE, (current + 1) * AUDIT_PAGE_SIZE);
  const peers = [...new Map(results.map((row) => [row.peer.id, row.peer])).values()];

  const total = progress?.total ?? results.length;
  const remaining = total - results.length;
  const title = busy
    ? stopping
      ? 'Finishing current requests'
      : 'Verifying records'
    : remaining
      ? 'Verification stopped'
      : 'Verification results';

  const exportRows = (rows: AuditResult[]): Json =>
    rows.map((row) => ({
      id: row.record.id,
      peerId: row.record.peerId,
      ...(row.record.line.signature !== undefined
        ? { integrityKeyVersion: row.record.keyVersion }
        : { macKeyVersion: row.record.keyVersion }),
      ...(row.record.requestId ? { requestId: row.record.requestId } : {}),
      valid: row.valid,
      error: row.error ?? null
    }));

  if (selected) {
    return (
      <>
        <button class="back-link" onClick={() => setSelected(null)}>
          <Icon name="back" size={16} />
          Results
        </button>
        <header class="page-head">
          <div>
            <h2>{selected.record.id}</h2>
            <p>
              {selected.peer.name} ·{' '}
              {auditResultLabel(selected)}
            </p>
          </div>
        </header>
        <section class="panel">
          <div class="panel-body">
            <RecordFields
              value={{
                Keeper: selected.peer.name,
                'Peer ID': selected.record.peerId,
                ...(selected.record.keyVersion === null ? {} : { 'Integrity key version': selected.record.keyVersion }),
                ...(selected.record.requestId ? { 'Request ID': selected.record.requestId } : {}),
                Recorded: timestamp(selected.record.timestamp),
                Event: selected.record.event.toLowerCase().replaceAll('_', ' ')
              }}
            />
            {selected.error && <p class="field-error">{selected.error}</p>}
            <JsonView value={selected.record.line} label="Audit record" />
            <div class="task-actions">
              <button
                class="button"
                onClick={() =>
                  downloadJson(
                    selected.record.line,
                    `${selected.record.id.replaceAll(AUDIT_FILENAME_UNSAFE, '_')}.json`
                  )
                }
              >
                Download record
              </button>
            </div>
          </div>
        </section>
      </>
    );
  }

  return (
    <>
      <section class="panel audit-progress">
        <div class="panel-head">
          <h2>{title}</h2>
          {busy && (
            <button class="text-button" disabled={stopping} onClick={onStop}>
              {stopping ? 'Stopping…' : 'Stop verification'}
            </button>
          )}
          {example && <span class="secondary small">Demo results</span>}
        </div>
        <div class="panel-body">
          <div class="audit-progress-label" aria-live="polite">
            <span>
              {results.length.toLocaleString()} of {total.toLocaleString()} checked
            </span>
            <span>{Math.round((results.length / Math.max(1, total)) * 100)}%</span>
          </div>
          <progress value={results.length} max={Math.max(1, total)} aria-label="Audit verification progress" />
          {!busy && remaining > 0 && (
            <p class="field-note">
              {remaining.toLocaleString()} records were not sent. Download the completed results before starting another
              file.
            </p>
          )}
          {busy && stopping && (
            <p class="field-note">Requests already sent will finish. No more records will be sent.</p>
          )}
          <div class="audit-result-counts">
            {[
              { id: 'all', label: 'Checked', count: results.length },
              { id: 'passed', label: 'Valid', count: counts.passed },
              { id: 'failed', label: 'Invalid', count: counts.failed },
              { id: 'unavailable', label: 'Unavailable', count: counts.unavailable }
            ].map((item) => (
              <button
                key={item.id}
                type="button"
                class={filter === item.id ? 'active' : ''}
                aria-pressed={filter === item.id}
                onClick={() => {
                  setFilter(item.id);
                  setPage(0);
                }}
              >
                <strong>{item.count.toLocaleString()}</strong>
                <span>{item.label}</span>
              </button>
            ))}
          </div>
          <ErrorNotice error={error} />
        </div>
      </section>
      <section class="table-surface audit-results-table">
        <div class="table-toolbar">
          <label class="search">
            <Icon name="search" size={16} />
            <input
              aria-label="Search audit results"
              placeholder="Record ID, request ID or event"
              value={query}
              onInput={(event) => {
                setQuery(event.currentTarget.value);
                setPage(0);
              }}
            />
          </label>
          <Select
            class="filter-select"
            aria-label="Keeper"
            value={peerId}
            onChange={(event) => {
              setPeerId(event.currentTarget.value);
              setPage(0);
            }}
          >
            <option value="">All Keepers</option>
            {peers.map((peer) => (
              <option value={peer.id} key={peer.id}>
                {peer.name}
              </option>
            ))}
          </Select>
        </div>
        {visible.length ? (
          <div class="table-scroll audit-records" ref={table}>
            <table>
              <thead>
                <tr>
                  <th>Record</th>
                  <th>Keeper</th>
                  <th>Integrity key version</th>
                  <th>Result</th>
                  <th>
                    <span class="sr-only">Details</span>
                  </th>
                </tr>
              </thead>
              <ListRows batch={results}>
                {visible.map((row) => (
                  <tr key={row.record.id}>
                    <td>
                      <button class="row-link" onClick={() => setSelected(row)}>
                        <span class="cell-title">{row.record.id}</span>
                      </button>
                      <span class="cell-subtitle">{row.record.event.toLowerCase().replaceAll('_', ' ')}</span>
                    </td>
                    <td>{row.peer.name}</td>
                    <td>{row.record.keyVersion ?? '—'}</td>
                    <td class={row.valid === false ? 'danger-text' : ''}>
                      {auditResultLabel(row)}
                    </td>
                    <td>
                      <button class="icon-button" aria-label={`Open ${row.record.id}`} onClick={() => setSelected(row)}>
                        <Icon name="chevron" size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </ListRows>
            </table>
          </div>
        ) : (
          <Empty title={busy && !results.length ? 'Waiting for the first results' : 'No matching records'}>
            {busy && !results.length
              ? 'Results will appear as each request finishes.'
              : 'Choose another filter or search.'}
          </Empty>
        )}
        <div class="table-footer">
          <span>
            {filtered.length.toLocaleString()} {filtered.length === 1 ? 'record' : 'records'} · Page {current + 1} of{' '}
            {pages}
          </span>
          <div>
            <button class="text-button" disabled={current === 0} onClick={() => setPage(current - 1)}>
              Previous
            </button>
            <button class="text-button" disabled={current + 1 >= pages} onClick={() => setPage(current + 1)}>
              Next
            </button>
          </div>
        </div>
      </section>
      <div class="flow-actions">
        <button class="button" disabled={busy} onClick={onAgain}>
          Check another file
        </button>
        <div class="head-actions">
          <button
            class="button"
            disabled={!filtered.length}
            onClick={() => downloadJson(exportRows(filtered), 'filtered-audit-results.json')}
          >
            Export filtered results
          </button>
          <button
            class="button primary"
            disabled={!results.length}
            onClick={() => downloadJson(exportRows(results), 'audit-verification.json')}
          >
            Export all results
          </button>
        </div>
      </div>
    </>
  );
}
