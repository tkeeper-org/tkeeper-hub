import { permissionReason } from '../../constant/permissions.ts';
import { useRef, useState } from 'preact/hooks';
import { MAX_RESPONSE_BYTES } from '../../constant/ui.ts';
import type { Hub, JsonObject } from '../../model/hub.ts';
import { keyAccess } from '../../util/access.ts';
import { readSignedRequest } from '../../util/signature-file.ts';
import { useResource } from '../../util/useResource.ts';
import { ErrorNotice, Loading } from '../common/Feedback.tsx';
import { RequestSummary } from '../operation/RequestSummary.tsx';
import { TaskFlow } from './TaskFlow.tsx';

export function VerifySignedRequest({ hub }: { hub: Hub }) {
  const [request, setRequest] = useState<JsonObject | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState<Error | null>(null);

  const file = useRef<HTMLInputElement>(null);
  const read = useRef(0);

  const permissions = useResource(
    hub,
    request ? `/v1/keys/capabilities?keyId=${encodeURIComponent(String(request.keyId))}` : '',
    keyAccess
  );

  const allowed = permissions.data?.canVerify === true;

  async function open(selected: File | undefined) {
    const attempt = ++read.current;

    setRequest(null);
    setError(null);
    setName('');

    if (!selected) return;

    try {
      if (selected.size > MAX_RESPONSE_BYTES) throw new Error('This signed request exceeds the file size limit.');

      const source = await selected.text();
      const value = readSignedRequest(source);

      if (attempt !== read.current) return;

      setRequest(value);
      setName(selected.name);
    } catch (failure) {
      if (attempt === read.current) {
        setError(failure instanceof Error ? failure : new Error('Could not open this signed request.'));
      }
    }

    if (attempt === read.current && file.current) file.current.value = '';
  }

  const { signature64: _signature, ...summary } = request ?? {};

  return (
    <TaskFlow
      hub={hub}
      title="Verify a signed request"
      resultTitle="Verification result"
      action="Verify signature"
      submitDisabled={!request || !allowed}
      unavailableReason={
        request && permissions.data && !allowed ? permissionReason(false, 'verify signatures for this key') : undefined
      }
      reviewRequired={false}
      prepare={() => {
        if (!request || !allowed) throw new Error('Choose a signed request available for verification.');

        return { path: '/v1/signatures/verify', body: request };
      }}
    >
      <label class="field">
        Signed request
        <input
          ref={file}
          type="file"
          accept=".json,application/json"
          onChange={(event) => void open(event.currentTarget.files?.[0])}
        />
      </label>
      <ErrorNotice error={error ?? permissions.error} />
      {request && (
        <>
          <p class="field-note">{name}</p>
          <RequestSummary value={summary} />
          {permissions.loading ? (
            <Loading />
          ) : (
            permissions.data &&
            !allowed && (
              <p class="field-note">Choose a request for a key available for verification with your account.</p>
            )
          )}
        </>
      )}
    </TaskFlow>
  );
}
