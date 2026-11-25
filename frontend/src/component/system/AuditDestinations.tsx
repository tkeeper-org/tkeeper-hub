import type { AuditDestinationStatus } from '../../model/audit-destinations.ts';
import type { Hub } from '../../model/hub.ts';
import { AUDIT_DESTINATION_PROVIDERS } from '../../constant/audit-destinations.ts';
import { auditDestinationStatus } from '../../util/audit-destinations.ts';
import { useResource } from '../../util/useResource.ts';
import { Notice } from '../common/Feedback.tsx';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { Icon } from '../common/Icon.tsx';

export function AuditDestinations({ hub }: { hub: Hub }) {
  const resource = useResource(hub, '/v1/system/audit-sinks', auditDestinationStatus);

  return (
    <AuditDestinationsView
      data={resource.data}
      loading={resource.loading}
      error={resource.error}
      onRefresh={resource.reload}
    />
  );
}

export function AuditDestinationsView({
  data,
  loading,
  error,
  onRefresh
}: {
  data: AuditDestinationStatus | null;
  loading: boolean;
  error: Error | null;
  onRefresh: () => void;
}) {
  const available = data?.sinks.filter((sink) => sink.available).length ?? 0;

  return (
    <section class="panel audit-destinations" aria-label="Audit destinations">
      <div class="panel-head">
        <h2>Audit destinations</h2>
        <button
          class="icon-button"
          type="button"
          aria-label="Refresh audit destinations"
          disabled={loading}
          onClick={onRefresh}
        >
          <Icon name="refresh" />
        </button>
      </div>
      <div class="panel-body">
        {loading ? (
          <ListLoading label="Loading audit destinations…" compact />
        ) : error ? (
          <Notice tone="danger">
            <strong>Couldn’t check audit recording</strong>
            <p>Refresh to try again. The availability of this peer’s audit destinations is unknown.</p>
            <details class="error-details">
              <summary>Technical details</summary>
              {error.message}
            </details>
          </Notice>
        ) : !data ? (
          <p class="secondary">Audit status is unavailable. Refresh to check this peer again.</p>
        ) : !data.enabled ? (
          <Notice tone="warning">
            <strong>Audit recording is off</strong>
            <p>
              This peer does not record signed audit events. Enable audit logging in its configuration to keep a record
              of operations.
            </p>
          </Notice>
        ) : (
          <>
            <div class="audit-destinations-summary">
              <h3>{available > 0 ? 'Audit recording is available' : 'Audit recording is unavailable'}</h3>
              <span class="secondary">
                {available} of {data.sinks.length} available
              </span>
            </div>
            <AuditAvailability available={available} total={data.sinks.length} />
            {data.sinks.length > 0 && (
              <table class="audit-destinations-table">
                <thead>
                  <tr>
                    <th scope="col">Destination</th>
                    <th scope="col">Status</th>
                  </tr>
                </thead>
                <ListRows batch={data.sinks}>
                  {data.sinks.map((sink, index) => {
                    const provider = AUDIT_DESTINATION_PROVIDERS[sink.id];

                    return (
                      <tr key={`${sink.id}-${index}`}>
                        <td>
                          <div class="audit-destination-name">
                            <Icon name={provider?.icon ?? 'audit'} size={18} />
                            <div>
                              <span class="cell-title">{provider?.name ?? 'Custom destination'}</span>
                              <span class="cell-subtitle">{provider?.description ?? `Provider: ${sink.id}`}</span>
                            </div>
                          </div>
                        </td>
                        <td>
                          <span class={`audit-destination-status${sink.available ? '' : ' danger-text'}`}>
                            <Icon name={sink.available ? 'check' : 'warning'} size={15} />
                            {sink.available ? 'Available' : 'Unavailable'}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </ListRows>
              </table>
            )}
          </>
        )}
      </div>
    </section>
  );
}

function AuditAvailability({ available, total }: { available: number; total: number }) {
  if (!total) {
    return (
      <Notice tone="danger">
        <strong>No audit destination is configured</strong>
        <p>
          Protected operations are blocked because Keeper cannot record their audit events. Configure a file destination
          or remote collector, then refresh.
        </p>
      </Notice>
    );
  }

  if (!available) {
    return (
      <Notice tone="danger">
        <strong>Protected operations are blocked</strong>
        <p>Keeper needs one destination to accept each audit event. Restore at least one destination, then refresh.</p>
      </Notice>
    );
  }

  if (available < total) {
    return (
      <Notice tone="warning">
        <strong>Some audit destinations are unavailable</strong>
        <p>
          Operations can continue through {available === 1 ? 'the remaining destination' : 'the available destinations'}
          . Restore unavailable destinations to recover the configured backup capacity.
        </p>
      </Notice>
    );
  }

  if (available === 1) {
    return (
      <Notice tone="warning">
        <strong>This peer has one audit destination</strong>
        <p>
          Operations can continue. If this destination becomes unavailable, protected operations will stop. Configure
          another destination for backup.
        </p>
      </Notice>
    );
  }

  return (
    <p class="audit-destinations-explanation secondary">
      An operation can continue when at least one destination accepts its audit event.
    </p>
  );
}
