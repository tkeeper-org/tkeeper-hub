import { useState } from 'preact/hooks';
import { permissionReason } from '../../constant/permissions.ts';
import type { Hub, Operation } from '../../model/hub.ts';
import { approverName, credentialName, metadataOf } from '../../util/approver.ts';
import { object, text } from '../../util/json.ts';
import { useAccess } from '../../util/useAccess.ts';
import { useListResource, useResource } from '../../util/useResource.ts';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { ActionButton } from '../common/ActionButton.tsx';
import { ClusterAvailabilityNotice } from '../common/ClusterAvailabilityNotice.tsx';
import { Empty, ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { Select } from '../common/Select.tsx';
import { ApproverDetail } from './ApproverDetail.tsx';
import { Invitations } from './Invitations.tsx';
import { PasskeySetup } from './PasskeySetup.tsx';
import { RegisterApprover } from './RegisterApprover.tsx';

export { RegisterApprover } from './RegisterApprover.tsx';

export function ApproversPage({ hub, onOperation }: { hub: Hub; onOperation: (value: Operation) => void }) {
  const runtime = useAccess();

  const access = useResource(hub, '/v1/approvers/capabilities', (value) => {
    const row = object(value);

    if (typeof row.canRegister !== 'boolean' || typeof row.canEditMetadata !== 'boolean')
      throw new Error('Approver permissions could not be checked.');

    return { canRegister: row.canRegister, canEditMetadata: row.canEditMetadata };
  });

  const canAdd = runtime.actions.registerApprover === true && access.data?.canRegister === true;
  const canRead = runtime.actions.readApprovers === true;

  const [cursor, setCursor] = useState('');
  const [search, setSearch] = useState('');
  const [kind, setKind] = useState('');
  const [selected, setSelected] = useState<string | null>(null);
  const [register, setRegister] = useState(false);

  const resource = useListResource(
    hub,
    canRead
      ? `/v1/approvers?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}${kind ? `&type=${kind}` : ''}`
      : '',
    (value) => {
      const page = object(value);

      if (!Array.isArray(page.items)) throw new Error('Keeper did not return an approver list.');

      return { items: page.items.map(object), nextCursor: text(page.nextCursor, '') };
    }
  );

  const rows = (resource.data?.items ?? []).filter((row) =>
    `${text(row.id)} ${approverName(row)} ${text(metadataOf(row).team, '')}`
      .toLowerCase()
      .includes(search.toLowerCase())
  );

  const back = () => {
    setSelected(null);
    setRegister(false);
    resource.reload();
  };

  if (register) {
    return (
      <RegisterApprover
        hub={hub}
        onBack={back}
        onComplete={() => {
          setRegister(false);
          setSelected(null);
          resource.reload();
        }}
      />
    );
  }

  if (selected && canRead) {
    return (
      <ApproverDetail
        key={selected}
        hub={hub}
        reference={selected}
        canEdit={runtime.actions.editApproverMetadata === true && access.data?.canEditMetadata === true}
        onBack={back}
      />
    );
  }

  return (
    <>
      <header class="page-head">
        <div>
          <h1>Approvers</h1>
          <p>People and machines trusted to approve requests.</p>
        </div>
        <div class="inline-actions">
          {canRead && (
            <button class="icon-button bordered" aria-label="Refresh approvers" aria-busy={resource.refreshing || undefined}
              data-refreshing={resource.refreshing || undefined} disabled={resource.refreshing} onClick={resource.reload}>
              <Icon name="refresh" />
            </button>
          )}
          <ActionButton
            class="button primary"
            reason={permissionReason(canAdd, 'add approvers')}
            onClick={() => setRegister(true)}
          >
            <Icon name="plus" size={16} />
            Add approver
          </ActionButton>
        </div>
      </header>
      <ClusterAvailabilityNotice cluster={runtime.cluster} purpose="approvers" />
      <ErrorNotice error={access.error} />
      <PasskeySetup hub={hub} onOperation={onOperation} />
      {canRead && (
        <section class="table-surface">
          <div class="table-toolbar">
            <label class="search">
              <Icon name="search" />
              <input
                aria-label="Search approvers on this page"
                placeholder="Search approvers"
                value={search}
                onInput={(event) => setSearch(event.currentTarget.value)}
              />
            </label>
            <label class="filter-select">
              <span class="sr-only">Credential type</span>
              <Select
                value={kind}
                onChange={(event) => {
                  setKind(event.currentTarget.value);
                  setCursor('');
                }}
              >
                <option value="">All types</option>
                <option value="WEBAUTHN">Person</option>
                <option value="SIGNATURE">Machine</option>
              </Select>
            </label>
          </div>
          <ErrorNotice error={resource.error} />
          {resource.loading && !rows.length ? (
            <ListLoading label="Loading approvers…" />
          ) : !resource.error && rows.length ? (
            <div class="table-scroll">
              <table>
                <thead>
                  <tr>
                    <th>Approver</th>
                    <th>Type</th>
                    <th>Team</th>
                    <th>
                      <span class="sr-only">Open</span>
                    </th>
                  </tr>
                </thead>
                <ListRows batch={resource.data} stale={resource.stale}>
                  {rows.map((row, index) => (
                    <tr key={text(row.ref, String(index))}>
                      <td>
                        <button class="row-link" onClick={() => setSelected(text(row.ref))}>
                          <span class="key-icon">
                            <Icon name="shield" size={18} />
                          </span>
                          <span>
                            <span class="cell-title">{approverName(row)}</span>
                            <span class="cell-subtitle">{text(row.id)}</span>
                          </span>
                        </button>
                      </td>
                      <td class="secondary">{credentialName(row)}</td>
                      <td class="secondary">{text(metadataOf(row).team)}</td>
                      <td class="table-end">
                        <button
                          class="icon-button"
                          aria-label={`Open approver ${approverName(row)}`}
                          onClick={() => setSelected(text(row.ref))}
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
              <Empty icon="people" title="No approvers found">
                {search ? 'Try a different search.' : 'Invite a person or add a machine’s public key.'}
              </Empty>
            )
          )}
          <div class="table-footer" hidden={!resource.data}>
            <span>{rows.length} on this page</span>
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
                    setCursor(resource.data!.nextCursor);
                    setSearch('');
                  }}
                >
                  Next approvers
                  <Icon name="arrow" size={14} />
                </button>
              )}
            </div>
          </div>
        </section>
      )}
      {runtime.actions.listInvitations && <Invitations hub={hub} />}
    </>
  );
}
