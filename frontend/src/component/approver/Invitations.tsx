import type { Hub } from '../../model/hub.ts';
import { object, text } from '../../util/json.ts';
import { dateTime } from '../../util/operation.ts';
import { useListResource } from '../../util/useResource.ts';
import { approverInvitation } from '../../util/approver.ts';
import { POLL_INTERVAL_MS } from '../../constant/ui.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { ListRows } from '../common/ListRows.tsx';

export function Invitations({ hub }: { hub: Hub }) {
  const resource = useListResource(
    hub,
    '/v1/approvers/invitations',
    (value) => {
      const page = object(value);

      if (!Array.isArray(page.items)) throw new Error('Invitations could not be loaded.');

      return page.items.map(approverInvitation).filter((row) => row.state !== 'REGISTERED');
    },
    { interval: POLL_INTERVAL_MS }
  );

  if (resource.error) return <ErrorNotice error={resource.error} />;

  if (!resource.data?.length) return null;

  return (
    <section class="table-surface flow-section">
      <div class="panel-head">
        <h2>Invitations</h2>
      </div>
      <div class="table-scroll">
        <table>
          <thead>
            <tr>
              <th>Person</th>
              <th>Status</th>
              <th>Expires</th>
            </tr>
          </thead>
          <ListRows batch={resource.data}>
            {resource.data.map((row) => (
              <tr key={row.invitationId}>
                <td>{text(row.metadata.displayName, 'Approver')}</td>
                <td class="secondary">
                  {row.state === 'EXPIRED'
                    ? 'Expired'
                    : row.reason === 'REGISTRATION_IN_PROGRESS'
                      ? 'Registration in progress'
                      : 'Waiting for passkey'}
                </td>
                <td class="secondary">{dateTime(row.expiresAt)}</td>
              </tr>
            ))}
          </ListRows>
        </table>
      </div>
    </section>
  );
}
