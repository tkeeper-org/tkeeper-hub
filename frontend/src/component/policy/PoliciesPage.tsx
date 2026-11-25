import type { ComponentChildren } from 'preact';
import { EDICT_TEMPLATES } from '../../constant/edict-templates.ts';
import { analyzeEdict } from '../../util/edict-language.ts';
import { createEdict, setEdictProperty } from '../../util/edict-document.ts';
import { EDICT_INTENTS } from '../../constant/edict.ts';
import { ActionButton } from '../common/ActionButton.tsx';
import { POLICY_WRITE_REASON } from '../../constant/permissions.ts';
import { useEffect, useRef, useState } from 'preact/hooks';
import { POLICY_TEMPLATE_LABELS, POLICY_TYPE_LABELS } from '../../constant/policy.ts';
import type { Hub } from '../../model/hub.ts';
import type { PolicyDraft, PolicyTemplate, PolicyView } from '../../model/policy.ts';
import {
  policyCapabilities,
  policyDate,
  policyDraft,
  policyHelp,
  policyPage,
  policySummary,
  policyTemplates,
  authorityNameProblem
} from '../../util/policy.ts';
import { useListResource, useResource } from '../../util/useResource.ts';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { AuthorityIcon } from './AuthorityIcon.tsx';
import { useAccess } from '../../util/useAccess.ts';
import { Empty, ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { PolicyEditor } from './PolicyEditor.tsx';
import { PolicyHistory } from './PolicyHistory.tsx';
import { PolicyRegistry } from './PolicyRegistry.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';
import { PolicyExplanation } from './PolicyExplanation.tsx';
import { Select } from '../common/Select.tsx';
import { PolicyTypePicker } from './PolicyTypePicker.tsx';
import { PolicyNameStep } from './PolicyNameStep.tsx';
import { MotionRegion } from '../common/MotionRegion.tsx';

const AUTHORITY_CREATION_STEPS = { library: 0, 'choose-type': 1, 'name-authority': 2, new: 3 } as const;
const AUTHORITY_SECTIONS = [
  { page: 'library', label: 'Library' },
  { page: 'registry', label: 'Registry' },
  { page: 'templates', label: 'Templates' }
] as const;

export function PoliciesPage({
  hub,
  onConnect,
  initialHistoryId,
  initialAuthorityId,
  onLibrary
}: {
  hub: Hub;
  onConnect: () => void;
  initialHistoryId?: string;
  initialAuthorityId?: string;
  onLibrary?: () => void;
}) {
  const access = useAccess();

  const [view, setView] = useState<PolicyView>(
    initialHistoryId
      ? { page: 'history', id: initialHistoryId }
      : initialAuthorityId
        ? { page: 'edit', id: initialAuthorityId }
        : { page: 'library' }
  );

  const [cursor, setCursor] = useState('');
  const [search, setSearch] = useState('');
  const [selectedType, setType] = useState('');
  const [status, setStatus] = useState('');

  const [authorityName, setAuthorityName] = useState('');
  const libraryShown = useRef(false);

  const capabilities = useListResource(hub, '/v1/policies/capabilities', policyCapabilities);

  const cap = capabilities.data
    ? {
        ...capabilities.data,
        read: capabilities.data.read && access.actions.readAuthorities === true,
        write: capabilities.data.write && access.actions.writeAuthorities === true,
        authorityTypes: capabilities.data.authorityTypes.filter((type) => access.authorityTypes.includes(type))
      }
    : null;

  const catalogState = view.page === 'library' ? status : '';
  const catalogCursor = view.page === 'library' ? cursor : '';
  const catalogQuery = new URLSearchParams({ limit: '100' });

  if (catalogState) catalogQuery.set('state', catalogState);
  if (catalogCursor) catalogQuery.set('cursor', catalogCursor);

  const catalog = useListResource(
    hub,
    cap?.read && ['library', 'templates', 'template', 'choose-type', 'name-authority', 'new'].includes(view.page)
      ? `/v1/policies?${catalogQuery}`
      : '',
    policyPage(policySummary),
    { scope: `authority-catalog:${catalogState}` }
  );

  const templates = useResource(
    hub,
    cap?.read && view.page === 'templates' ? '/v1/policies/templates' : '',
    policyTemplates
  );
  const help = useResource(
    hub,
    cap?.read && ['edit', 'next', 'new'].includes(view.page) ? '/v1/policies/help' : '',
    policyHelp
  );

  const draft = useResource(
    hub,
    cap?.read && (view.page === 'edit' || view.page === 'next')
      ? `/v1/policies/draft?id=${encodeURIComponent(view.id)}`
      : '',
    policyDraft
  );

  const catalogItems = catalog.data?.items ?? [];
  const filterTypes = [...new Set(catalogItems.map((row) => row.type))].filter((type) => cap?.authorityTypes.includes(type));
  const type = filterTypes.includes(selectedType) ? selectedType : '';
  const query = search.toLowerCase();
  const emptyTitle = search || type ? 'No authorities found'
    : status === 'DRAFT' ? 'No saved drafts'
      : status === 'PUBLISHED' ? 'No published authorities' : 'No authorities yet';
  const rows = catalogItems.filter((row) => row.id.toLowerCase().includes(query) && (!type || row.type === type));

  useEffect(() => {
    if (selectedType && !type) setType('');
  }, [selectedType, type]);

  useEffect(() => {
    if (view.page === 'library' && rows.length) libraryShown.current = true;
  }, [view.page, rows.length]);

  function screen(content: ComponentChildren) {
    const step = AUTHORITY_CREATION_STEPS[view.page as keyof typeof AUTHORITY_CREATION_STEPS];

    return <MotionRegion class="authority-flow" step={step} page>{content}</MotionRegion>;
  }

  const library = () => {
    if (initialAuthorityId && onLibrary) {
      onLibrary();

      return;
    }

    setView({ page: 'library' });
    catalog.reload();
  };

  const create = () => {
    if (cap?.write) {
      setAuthorityName('');
      setView({ page: 'choose-type' });
    }
  };

  const chooseType = (type: string) => {
    if (!cap?.write || !cap.authorityTypes.includes(type)) return;

    if (!EDICT_INTENTS.some((item) => item.id === type)) return;

    setView({ page: 'name-authority', type });
  };

  const startAuthority = (type: string, name: string) => {
    if (!cap?.write || !cap.authorityTypes.includes(type)) return;

    if (authorityNameProblem(name)) return;

    setView({ page: 'new', source: { source: createEdict(type, name), format: 'EDICT' } });
  };

  const saved = (_draft: PolicyDraft) => catalog.reload();

  const availableTemplates = (templates.data ?? (cap && !cap.read ? EDICT_TEMPLATES : [])).filter((template) =>
    cap?.authorityTypes.includes(template.type)
  );

  const useTemplate = (template: PolicyTemplate) => {
    if (!cap?.write || !cap.authorityTypes.includes(template.type)) return;

    const existing = new Set(catalog.data?.items.map((item) => item.id) ?? []);

    let id = `${template.id}-copy`;
    let suffix = 2;

    while (existing.has(id)) id = `${template.id}-copy-${suffix++}`;

    let source = template.source;
    const edict = analyzeEdict(source).document;

    if (edict) source = setEdictProperty(source, edict, 'id', id);

    const renamed = analyzeEdict(source).document;

    if (renamed) source = setEdictProperty(source, renamed, 'version', '1');

    setView({ page: 'new', source: { source, format: 'EDICT' }, template: template.id });
  };

  if (capabilities.loading && !cap)
    return (
      <>
        <header class="page-head">
          <h1>Authorities</h1>
        </header>
        <Loading />
      </>
    );
  if (!cap)
    return (
      <>
        <header class="page-head">
          <h1>Authorities</h1>
        </header>
        <ErrorNotice error={capabilities.error} />
        <button class="button" onClick={capabilities.reload}>
          Try again
        </button>
      </>
    );
  if (view.page === 'choose-type')
    return screen(
      <PolicyTypePicker allowedTypes={cap.write ? cap.authorityTypes : []} onChoose={chooseType} onBack={library} />
    );
  if (view.page === 'name-authority')
    return screen(
      <PolicyNameStep
        type={view.type}
        name={authorityName}
        onChange={setAuthorityName}
        onContinue={(name) => startAuthority(view.type, name)}
        onBack={() => setView({ page: 'choose-type' })}
      />
    );
  if (view.page === 'new')
    return screen(
      <PolicyEditor
        key="new-policy"
        hub={hub}
        initial={view.source}
        capabilities={cap}
        help={help.data}
        onBack={library}
        onSaved={saved}
        onHistory={(id) => setView({ page: 'history', id })}
        onConnect={onConnect}
        fromTemplate={Boolean(view.template)}
      />
    );
  if (view.page === 'edit' || view.page === 'next')
    return (
      <>
        {draft.data ? (
          <PolicyEditor
            key={`${draft.data.id}-${view.page}`}
            hub={hub}
            initial={draft.data}
            startingSource={view.page === 'next' ? view.source : undefined}
            capabilities={cap}
            help={help.data}
            onBack={library}
            onSaved={saved}
            onHistory={(id) => setView({ page: 'history', id })}
            onConnect={onConnect}
            editing={view.page === 'edit' && view.editing}
          />
        ) : (
          <>
            <button class="back-link" onClick={library}>
              <Icon name="back" size={16} />
              Authorities
            </button>
            <header class="page-head">
              <h1>{view.id}</h1>
            </header>
            <ErrorNotice error={draft.error} />
            {draft.loading ? (
              <Loading />
            ) : (
              <button class="button" onClick={draft.reload}>
                Try again
              </button>
            )}
          </>
        )}
      </>
    );
  if (view.page === 'history')
    return (
      <PolicyHistory
        hub={hub}
        id={view.id}
        capabilities={cap}
        onBack={library}
        onEdit={() => setView({ page: 'edit', id: view.id })}
        onCreateVersion={(source) => setView({ page: 'next', id: view.id, source })}
      />
    );
  if (view.page === 'template')
    return (
      <>
        <button class="back-link" onClick={() => setView({ page: 'templates' })}>
          <Icon name="back" size={16} />
          Templates
        </button>
        <header class="page-head">
          <div>
            <h1>{POLICY_TEMPLATE_LABELS[view.template.id]?.title ?? view.template.id}</h1>
            <p>{POLICY_TEMPLATE_LABELS[view.template.id]?.description ?? POLICY_TYPE_LABELS[view.template.type]}</p>
          </div>
          <ActionButton
            class="button primary"
            reason={!cap.write ? POLICY_WRITE_REASON : !cap.authorityTypes.includes(view.template.type)
              ? 'This template needs a Keeper module that is unavailable.' : undefined}
            onClick={() => useTemplate(view.template)}
          >
            Use template
          </ActionButton>
        </header>
        <Notice>Replace example recipients, network values and demonstration public keys before publishing.</Notice>
        <PolicyExplanation hub={hub} source={view.template.source} format="EDICT" />
        <details class="policy-template-source">
          <summary>View source</summary>
          <PolicySourceEditor
            source={view.template.source}
            format="EDICT"
            onChange={() => undefined}
            roots={[]}
            issues={[]}
            readOnly
          />
        </details>
      </>
    );

  return screen(
    <>
      <header class="page-head">
        <div>
          <h1>Authorities</h1>
          <p>Define signing policies and publish authority versions.</p>
        </div>
        <div class="head-actions">
          <button
            class="icon-button bordered"
            title="Refresh authorities"
            aria-label="Refresh authorities"
            aria-busy={catalog.refreshing || capabilities.refreshing || undefined}
            data-refreshing={catalog.refreshing || capabilities.refreshing || undefined}
            disabled={catalog.refreshing || capabilities.refreshing}
            onClick={() => {
              catalog.reload();
              capabilities.reload();
            }}
          >
            <Icon name="refresh" />
          </button>
          <ActionButton class="button primary" reason={!cap.write ? POLICY_WRITE_REASON : undefined} onClick={create}>
            <Icon name="plus" size={17} />
            New authority
          </ActionButton>
        </div>
      </header>
      <nav class="page-tabs" aria-label="Authority sections">
        {AUTHORITY_SECTIONS.map(({ page, label }) => (
          <button
            key={page}
            aria-current={view.page === page ? 'page' : undefined}
            class={view.page === page ? 'active' : ''}
            onClick={() => setView({ page })}
          >
            {label}
          </button>
        ))}
      </nav>
      {!cap.read && view.page !== 'templates' ? (
        <Notice>
          Your account cannot browse authorities.{cap.write && ' You can create a new authority.'}
          <div class="notice-actions">
            <button class="button" onClick={onConnect}>
              Use another account
            </button>
          </div>
        </Notice>
      ) : view.page === 'library' ? (
        <div class="table-surface">
          <div class="table-toolbar">
            <label class="search">
              <Icon name="search" size={17} />
              <input
                aria-label="Search authorities on this page"
                placeholder="Search authorities"
                value={search}
                onInput={(event) => setSearch(event.currentTarget.value)}
              />
            </label>
            <Select
              class="filter-select"
              aria-label="Authority status"
              value={status}
              onChange={(event) => {
                setStatus(event.currentTarget.value);
                setCursor('');
                setType('');
              }}
            >
              <option value="">All statuses</option>
              <option value="DRAFT">Drafts</option>
              <option value="PUBLISHED">Published</option>
            </Select>
            {filterTypes.length > 0 && (
              <Select
                class="filter-select"
                aria-label="Authority type"
                value={type}
                onChange={(event) => setType(event.currentTarget.value)}
              >
                <option value="">All types</option>
                {filterTypes.map((value) => (
                  <option value={value} key={value}>
                    {POLICY_TYPE_LABELS[value] ?? value}
                  </option>
                ))}
              </Select>
            )}
          </div>
          <ErrorNotice error={catalog.error} />
          {catalog.loading && !rows.length ? (
            <ListLoading label="Loading authorities…" />
          ) : rows.length ? (
            <div class="table-scroll authority-table">
              <table role="table" aria-label="Authority library">
                <thead role="rowgroup">
                  <tr role="row">
                    <th role="columnheader" scope="col">Authority</th>
                    <th role="columnheader" scope="col" class="authority-record-type">Type</th>
                    <th role="columnheader" scope="col">Version label</th>
                    <th role="columnheader" scope="col">Updated</th>
                    <th role="columnheader" scope="col" class="authority-record-action">
                      <span class="sr-only">Open authority</span>
                    </th>
                  </tr>
                </thead>
                <ListRows role="rowgroup" batch={catalog.data} stale={catalog.stale} animateInitial={!libraryShown.current}>
                  {rows.map((row) => (
                    <tr role="row" key={row.id}>
                      <td role="cell" class="authority-record-name">
                        <button class="row-link key-label" onClick={() => setView({ page: 'edit', id: row.id })}>
                          <AuthorityIcon type={row.type} />
                          <span>
                            <span class="cell-title">{row.id}</span>
                            <span class="cell-subtitle authority-mobile-type">{POLICY_TYPE_LABELS[row.type] ?? row.type}</span>
                            {row.state === 'DRAFT' && <span class="cell-subtitle">Draft</span>}
                          </span>
                          <span class="authority-mobile-chevron"><Icon name="chevron" size={16} /></span>
                        </button>
                      </td>
                      <td role="cell" class="secondary authority-record-type">{POLICY_TYPE_LABELS[row.type] ?? row.type}</td>
                      <td role="cell" class="secondary authority-record-version">
                        {row.version && <span class="authority-mobile-version" aria-hidden="true">Version </span>}{row.version}
                      </td>
                      <td role="cell" class="secondary authority-record-updated">{policyDate(row.updatedAt)}</td>
                      <td role="cell" class="table-end authority-record-action">
                        <button
                          class="icon-button"
                          aria-label={`Open ${row.id}`}
                          onClick={() => setView({ page: 'edit', id: row.id })}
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
            !catalog.error && (
              <Empty icon="shield" title={emptyTitle}>
                {search || type ? 'Try a different search or type.'
                  : !status && 'Create an authority, use a template or import one from the registry.'}
              </Empty>
            )
          )}
          <div class="table-footer" hidden={!catalog.data}>
            <span>{rows.length} on this page</span>
            <div>
              {cursor && (
                <button class="text-button" disabled={catalog.loading} onClick={() => setCursor('')}>
                  First page
                </button>
              )}
              {catalog.data?.nextCursor && (
                <button
                  class="text-button"
                  disabled={catalog.loading}
                  onClick={() => {
                    setCursor(catalog.data!.nextCursor!);
                    setSearch('');
                  }}
                >
                  Next authorities
                  <Icon name="arrow" size={14} />
                </button>
              )}
            </div>
          </div>
        </div>
      ) : view.page === 'registry' ? (
        <PolicyRegistry
          hub={hub}
          capabilities={cap}
          onImported={(imported) => {
            catalog.reload();
            setView({ page: 'edit', id: imported.id });
          }}
        />
      ) : (
        <>
          <ErrorNotice error={templates.error} />
          {templates.loading && cap.read && !templates.data ? (
            <ListLoading label="Loading authority templates…" />
          ) : availableTemplates.length ? (
            <ListRows as="div" class="policy-template-grid" batch={templates.data}>
              {availableTemplates.map((template) => {
                const label = POLICY_TEMPLATE_LABELS[template.id];

                return (
                  <article class="policy-template-card" key={template.id}>
                    <AuthorityIcon type={template.type} />
                    <h2>{label?.title ?? template.id}</h2>
                    <p>{label?.description ?? POLICY_TYPE_LABELS[template.type] ?? template.type}</p>
                    <div class="policy-template-actions">
                      <button
                        class="text-button"
                        aria-label={`How ${label?.title ?? template.id} works`}
                        onClick={() => setView({ page: 'template', template })}
                      >
                        How it works
                        <Icon name="arrow" size={14} />
                      </button>
                      <ActionButton
                        class="button"
                        reason={!cap.write ? POLICY_WRITE_REASON : undefined}
                        aria-label={`Use ${label?.title ?? template.id} template`}
                        onClick={() => useTemplate(template)}
                      >
                        Use template
                      </ActionButton>
                    </div>
                  </article>
                );
              })}
            </ListRows>
          ) : !templates.error && <Empty icon="file" title="No templates available for this cluster" />}
        </>
      )}
    </>
  );
}
