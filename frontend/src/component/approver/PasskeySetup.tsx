import { useRef, useState } from 'preact/hooks';
import type { Hub, Operation } from '../../model/hub.ts';
import { object, operation, text } from '../../util/json.ts';
import { useResource } from '../../util/useResource.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';

export function PasskeySetup({ hub, onOperation }: { hub: Hub; onOperation: (value: Operation) => void }) {
  const self = useResource(hub, '/v1/approvers/me', (value) => {
    const page = object(value);

    if (!Array.isArray(page.items)) throw new Error('Your passkeys could not be loaded.');

    return page.items.map(object);
  });

  const [error, setError] = useState<Error | null>(null);
  const [busy, setBusy] = useState(false);

  const pending = useRef(false);

  async function tryApproval() {
    if (pending.current) return;

    pending.current = true;
    setBusy(true);
    setError(null);

    try {
      const result = await hub.request('/v1/demo/approvals', { method: 'POST', body: {} });

      onOperation(operation(result.body));
    } catch (failure) {
      setError(failure as Error);
    } finally {
      pending.current = false;
      setBusy(false);
    }
  }

  if (self.error) return <ErrorNotice error={self.error} />;

  if (!self.data) return null;

  const person = self.data[0];

  if (!person) return null;

  return (
    <section class="passkey-setup">
      <Icon name="lock" size={22} />
      <div>
        <h2>Your passkey</h2>
        <p>{text(object(person.metadata ?? {}).displayName, 'Registered to your account')}</p>
        {error && <ErrorNotice error={error} />}
      </div>
      {hub.example && (
        <button class="button" disabled={busy} onClick={() => void tryApproval()}>
          {busy ? 'Creating…' : 'Try an approval'}
          <Icon name="arrow" size={16} />
        </button>
      )}
    </section>
  );
}
