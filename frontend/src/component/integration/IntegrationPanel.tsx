import { useEffect, useRef, useState } from 'preact/hooks';
import { ALERT_EVENT_LABELS } from '../../constant/integration.ts';
import { ApiError } from '../../exception/ApiError.ts';
import type { Hub, JsonObject } from '../../model/hub.ts';
import type { Integration, IntegrationField } from '../../model/integration.ts';
import { confirmAction } from '../../util/confirmation.ts';
import {
  integration,
  integrationDraft,
  integrationError,
  integrationStatus,
  integrationTest,
  integrationUpdate,
  testFailure
} from '../../util/integration.ts';
import { timestamp } from '../../util/time.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { RecordFields } from '../common/RecordFields.tsx';

type Task = 'save' | 'test' | 'remove';

export function IntegrationPanel({
  hub,
  initial,
  events,
  locked,
  onReload
}: {
  hub: Hub;
  initial: Integration;
  events: string[];
  locked: boolean;
  onReload: () => void;
}) {
  const [item, setItem] = useState(initial);
  const [draft, setDraft] = useState(() => integrationDraft(initial, events));

  const [task, setTask] = useState<Task | null>(null);
  const [error, setError] = useState<Error | null>(null);
  const [success, setSuccess] = useState('');

  const running = useRef(false);
  const controller = useRef(new AbortController());

  const path = `/v1/integrations/${encodeURIComponent(item.id)}`;
  const fixed = item.managedBy === 'DEPLOYMENT';
  const dirty = !fixed && JSON.stringify(draft) !== JSON.stringify(integrationDraft(item, events));
  const saved = item.configured || item.enabled;
  const outdated = error instanceof ApiError && error.status === 409;

  useUnsavedChanges(dirty);

  useEffect(() => () => controller.current.abort(), []);

  function edit(change: Partial<typeof draft>) {
    setDraft((current) => ({ ...current, ...change }));
    setError(null);
    setSuccess('');
  }

  function accept(next: Integration, message: string) {
    setItem(next);
    setDraft(integrationDraft(next, events));
    setSuccess(message);
  }

  async function run(name: Task, action: (signal: AbortSignal) => Promise<void>) {
    if (running.current) return;

    const signal = controller.current.signal;

    running.current = true;
    setTask(name);
    setError(null);
    setSuccess('');

    try {
      await action(signal);
    } catch (failure) {
      if (!signal.aborted) setError(integrationError(failure));
    } finally {
      running.current = false;

      if (!signal.aborted) setTask(null);
    }
  }

  function save(event: SubmitEvent) {
    event.preventDefault();

    void run('save', async (signal) => {
      const result = await hub.request(path, { method: 'PUT', body: integrationUpdate(item, draft), signal });
      const next = integration(result.body);

      accept(next, next.enabled ? `${next.name} alerts are on.` : `${next.name} settings saved. Alerts are off.`);
    });
  }

  function sendTest() {
    void run('test', async (signal) => {
      const result = integrationTest((await hub.request(`${path}/test`, { method: 'POST', body: {}, signal })).body);

      if (!result.delivered) throw new Error(testFailure(item, result.reason));

      setSuccess(`Test alert sent. Check ${item.name}.`);
    });
  }

  async function remove() {
    const confirmed = await confirmAction({
      title: `Remove ${item.name}?`,
      description: 'Hub deletes the saved settings and stops sending alerts.',
      confirmLabel: 'Remove',
      cancelLabel: 'Keep',
      destructive: true
    });

    if (!confirmed) return;

    void run('remove', async (signal) => {
      const body: JsonObject = { revision: item.revision };
      const result = await hub.request(`${path}/remove`, { method: 'POST', body, signal });

      accept(integration(result.body), `${item.name} was removed.`);
    });
  }

  return (
    <section class="panel workspace-form integration" aria-label={item.name}>
      <div class="panel-head">
        <h2>{item.name}</h2>
        <span class="integration-status" data-on={(item.enabled && item.configured) || undefined}>
          {integrationStatus(item)}
        </span>
      </div>
      <form onSubmit={save}>
        <div class="panel-body">
          <p class="secondary">{item.description}</p>
          {item.enabled && !item.configured && (
            <Notice tone="warning">Hub can’t read the saved settings, so no alerts are sent. Enter them again.</Notice>
          )}
          {fixed ? (
            <>
              <RecordFields value={{ Events: item.events.map(eventLabel).join(', ') }} />
              <p class="field-note">These settings come from the Hub deployment. Change them there.</p>
            </>
          ) : (
            <fieldset disabled={locked || task !== null}>
              {item.fields.map((field) => (
                <SettingField
                  key={field.id}
                  field={field}
                  value={draft.values[field.id] ?? ''}
                  onChange={(value) => edit({ values: { ...draft.values, [field.id]: value } })}
                />
              ))}
              <EventFields
                all={events}
                selected={draft.events}
                onChange={(selected) => edit({ events: selected })}
              />
              {saved && (
                <label class="integration-option">
                  <input
                    type="checkbox"
                    checked={draft.enabled}
                    onChange={(event) => edit({ enabled: event.currentTarget.checked })}
                  />
                  Send alerts
                </label>
              )}
            </fieldset>
          )}
          <ErrorNotice error={error} />
          {success && <Notice tone="success">{success}</Notice>}
          {item.updatedAt && item.updatedBy && (
            <p class="field-note">
              Last changed by {item.updatedBy} · {timestamp(item.updatedAt)}
            </p>
          )}
        </div>
        <div class="task-actions">
          {!fixed && saved && (
            <button class="button" type="button" disabled={task !== null} onClick={() => void remove()}>
              {task === 'remove' ? 'Removing…' : 'Remove'}
            </button>
          )}
          {item.configured && (
            <button class="button" type="button" disabled={dirty || task !== null} onClick={sendTest}>
              {task === 'test' ? 'Sending…' : 'Send test alert'}
            </button>
          )}
          {!fixed && (
            <button class="button primary" type="submit" disabled={locked || task !== null || (saved && !dirty)}>
              {task === 'save' ? 'Saving…' : 'Save'}
            </button>
          )}
          {outdated && (
            <button class="button" type="button" disabled={task !== null} onClick={onReload}>
              Refresh
            </button>
          )}
        </div>
      </form>
    </section>
  );
}

function SettingField({
  field,
  value,
  onChange
}: {
  field: IntegrationField;
  value: string;
  onChange: (value: string) => void;
}) {
  const kept = field.secret && field.configured;

  const input = {
    value,
    required: field.required && !kept,
    maxLength: 2048,
    placeholder: kept ? 'Saved. Enter a new value to replace it.' : field.placeholder,
    autoComplete: 'off',
    spellcheck: false,
    onInput: (event: { currentTarget: HTMLInputElement }) => onChange(event.currentTarget.value)
  };

  return (
    <label class="field">
      <span class="field-label">
        {field.label} {!field.required && <span class="optional">Optional</span>}
      </span>
      {field.secret ? <input type="password" {...input} /> : <input {...input} />}
      {field.help && <span class="field-note">{field.help}</span>}
    </label>
  );
}

function EventFields({
  all,
  selected,
  onChange
}: {
  all: string[];
  selected: string[];
  onChange: (selected: string[]) => void;
}) {
  return (
    <div class="integration-events" role="group" aria-label="Events">
      <span class="field-label">Events</span>
      {all.map((event) => (
        <label class="integration-option" key={event}>
          <input
            type="checkbox"
            checked={selected.includes(event)}
            onChange={(change) => {
              const checked = change.currentTarget.checked;

              onChange(all.filter((item) => (item === event ? checked : selected.includes(item))));
            }}
          />
          {eventLabel(event)}
        </label>
      ))}
    </div>
  );
}

function eventLabel(event: string): string {
  return ALERT_EVENT_LABELS[event] ?? event;
}
