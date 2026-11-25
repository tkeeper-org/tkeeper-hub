import { useEffect, useState } from 'preact/hooks';
import type { Hub, OperationHistoryEvent } from '../../model/hub.ts';
import { OPERATION_EVENT_LABELS, STATE_LABELS } from '../../constant/ui.ts';
import { operationHistory } from '../../util/json.ts';
import { dateTime } from '../../util/operation.ts';
import { useListResource } from '../../util/useResource.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { ListLoading, ListRows } from '../common/ListRows.tsx';

export function OperationHistory({ hub, id, version }: { hub: Hub; id: string; version: number }) {
  const [after, setAfter] = useState(-1);
  const [saved, setSaved] = useState<OperationHistoryEvent[]>([]);

  const path = `/v1/operations/${encodeURIComponent(id)}/history?afterVersion=${after}&limit=100`;
  const history = useListResource(hub, path, operationHistory, { scope: path });

  useEffect(() => {
    history.reload();
  }, [version]);

  const events = [...saved, ...(history.data ?? [])];
  const transitions = events.filter(
    (event, index) => event.eventType !== 'STATE_CHANGED' || !index || event.state !== events[index - 1].state
  );

  return (
    <section class="panel">
      <div class="panel-head">
        <h2>History</h2>
      </div>
      <div class="panel-body">
        <ErrorNotice error={history.error} />
        {history.loading && !events.length && <ListLoading label="Loading history…" compact />}
        {!history.loading && !history.error && !events.length && <p class="secondary">No updates yet.</p>}
        <ListRows as="ol" class="operation-history" batch={history.data}>
          {transitions.map((event) => (
            <li key={event.eventId}>
              <span>
                {OPERATION_EVENT_LABELS[event.eventType ?? ''] ?? STATE_LABELS[event.state]}
                {event.actor && <span class="cell-subtitle">{event.actor.subject}</span>}
              </span>
              <time dateTime={event.occurredAt}>{dateTime(event.occurredAt)}</time>
            </li>
          ))}
        </ListRows>
        {history.data?.length === 100 && (
          <button
            class="text-button"
            disabled={history.loading}
            onClick={() => {
              setSaved(events);
              setAfter(events.at(-1)!.version);
            }}
          >
            More updates
          </button>
        )}
      </div>
    </section>
  );
}
