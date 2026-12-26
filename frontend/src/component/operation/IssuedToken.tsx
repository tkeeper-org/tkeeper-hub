import { useState } from 'preact/hooks';
import { ISSUED_TOKEN_KIND } from '../../constant/operation-kind.ts';
import { ApiError } from '../../exception/ApiError.ts';
import type { Hub, Operation } from '../../model/hub.ts';
import { object } from '../../util/json.ts';
import { operationKindOf } from '../../util/operation.ts';
import { useCopy } from '../../util/useCopy.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';

// Only the requester receives a response, so its presence tells who may take the token.
export function hasIssuedToken(value: Operation): boolean {
  if (value.state !== 'SUCCEEDED' || operationKindOf(value) !== ISSUED_TOKEN_KIND) return false;

  return value.requirements.length > 0 && Boolean(value.response);
}

export function IssuedToken({ hub, id }: { hub: Hub; id: string }) {
  const [token, setToken] = useState('');
  const [gone, setGone] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const copy = useCopy(token, 'Could not copy the token.');

  async function take() {
    setBusy(true);
    setError(null);

    try {
      const { body } = await hub.request(`/v1/operations/${encodeURIComponent(id)}/result`, { method: 'POST' });
      const result = object(body);

      setToken(String(result.token ?? result.signature64 ?? ''));
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 410) setGone(true);
      else setError(failure as Error);
    } finally {
      setBusy(false);
    }
  }

  if (gone) return <Notice>This token was already taken or has expired. Submit a new request if you need one.</Notice>;

  return (
    <section class="panel">
      <div class="panel-head"><h2>Issued token</h2></div>
      <div class="panel-body">
        <p>{token ? 'Copy the token now. Hub has deleted it.' : 'You can take this token once. Hub deletes it when you do.'}</p>
        <ErrorNotice error={error ?? copy.error} />
        {token && <textarea readOnly rows={5} aria-label="Issued token" value={token} />}
        <div class="task-actions">
          {token ? (
            <button type="button" class="button" onClick={() => void copy.copy()}>{copy.copied ? 'Copied' : 'Copy token'}</button>
          ) : (
            <button type="button" class="button primary" disabled={busy} onClick={() => void take()}>Take token</button>
          )}
        </div>
      </div>
    </section>
  );
}
