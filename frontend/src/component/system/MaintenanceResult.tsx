import { useEffect } from 'preact/hooks';
import type { Json } from '../../model/hub.ts';
import { number, object, strings, text } from '../../util/json.ts';
import { downloadJson } from '../../util/download.ts';
import { Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { RecordFields } from '../common/RecordFields.tsx';
import { encryptedShares } from '../../util/pgp.ts';
import { EncryptedShares } from './EncryptedShares.tsx';

export function MaintenanceResult({
  task,
  value,
  peerId,
  threshold,
  total,
  sharesSaved,
  onSharesSaved,
  onSharesIssued
}: {
  task: string;
  value: Json;
  peerId: string;
  threshold: string;
  total: string;
  sharesSaved: boolean;
  onSharesSaved: (value: boolean) => void;
  onSharesIssued: (value: boolean) => void;
}) {
  const body = value && typeof value === 'object' && !Array.isArray(value) ? object(value) : {};

  useEffect(() => {
    if (task === 'initialize') onSharesIssued(Array.isArray(body.shares64) && body.shares64.length > 0);
  }, [task, value]);

  if (task === 'initialize') {
    const shares = Array.isArray(body.shares64) ? strings(body.shares64) : undefined;
    const encrypted = shares && Array.isArray(body.pgpFingerprints)
      ? encryptedShares(shares, strings(body.pgpFingerprints))
      : undefined;
    const required = number(body.threshold, Number(threshold));

    return (
      <>
        <Notice tone="success">
          This peer is initialized.{' '}
          {encrypted
            ? 'Send each encrypted share to its custodian before unsealing.'
            : shares
              ? 'Save its recovery shares before unsealing.'
              : 'Use its configured seal provider to unseal it.'}
        </Notice>
        <RecordFields value={{ 'Peer ID': peerId, Quorum: `${threshold} of ${total} peers` }} />
        {encrypted && <EncryptedShares peerId={peerId} shares={encrypted} />}
        {shares && !encrypted && (
          <>
            <p>
              Keep each share in a separate secure place. You need {required} shares to unlock this peer.
            </p>
            {shares.map((share, index) => (
              <div key={index} class="flow-section">
                <label class="field">
                  Recovery share {index + 1}
                  <textarea class="editor" readOnly value={share} rows={2} spellcheck={false} />
                </label>
                <button
                  class="text-button"
                  onClick={() =>
                    downloadJson(
                      {
                        peerId: Number(peerId),
                        shareNumber: index + 1,
                        threshold: required,
                        total: number(body.total, Number(total)),
                        payload64: share
                      },
                      `keeper-${peerId}-share-${index + 1}.json`
                    )
                  }
                >
                  Download share {index + 1}
                  <Icon name="arrow" size={14} />
                </button>
              </div>
            ))}
          </>
        )}
        {shares && (
          <label class="check-field">
            <input
              type="checkbox"
              checked={sharesSaved}
              onChange={(event) => onSharesSaved(event.currentTarget.checked)}
            />
            <span>
              {encrypted
                ? `I sent each encrypted share to its custodian. ${required} of them are needed to unseal.`
                : 'I stored the recovery shares securely.'}
            </span>
          </label>
        )}
      </>
    );
  }

  if (task === 'unseal' || task === 'auto-unseal') {
    return body.ready === false ? (
      <>
        <Notice>
          {number(body.progress)} of {number(body.threshold)} shares received. This peer is still sealed.
        </Notice>
        <p>Return to the peer and submit the remaining shares. Previously accepted shares are kept.</p>
      </>
    ) : (
      <>
        <Notice tone="success">This peer is unsealed.</Notice>
        <p>Its private key shares are available for key operations.</p>
      </>
    );
  }

  if (task === 'seal') {
    return (
      <>
        <Notice tone="success">This peer is sealed.</Notice>
        <p>Its private key shares are locked. Unseal it before it can participate in key operations again.</p>
      </>
    );
  }

  if (task === 'restart') {
    return (
      <>
        <Notice tone="success">This peer restarted.</Notice>
        <p>
          {body.state === 'SEALED'
            ? 'Its pending changes are applied. It remains sealed until you unseal it.'
            : 'Its pending changes are applied and it is ready for key operations.'}
        </p>
      </>
    );
  }

  if (task === 'integrity/rotate') {
    return (
      <>
        <Notice tone="success">The integrity key was rotated.</Notice>
        <Notice tone="warning" title="Restart every Keeper before continuing">
          The new key is saved. Restart the entire cluster and wait for all peers to be ready before resuming key
          operations.
        </Notice>
      </>
    );
  }

  if (task === 'consistency/fix') {
    const descriptions: Record<string, string> = {
      OK: 'The key is consistent across the peers.',
      SYNC_NEEDED: 'The peers need to finish synchronizing this key.',
      ROTATE_NEEDED: 'This key requires rotation before it can be used safely.',
      RECOVER_NEEDED: 'One or more peers need to recover this key’s shares.',
      MISSING: 'This key was not found on the peers.'
    };
    const verdict = text(body.verdict, 'UNKNOWN');
    const versions =
      body.versions && typeof body.versions === 'object' && !Array.isArray(body.versions) ? object(body.versions) : {};

    return (
      <>
        <Notice tone={verdict === 'OK' ? 'success' : 'danger'}>
          {descriptions[verdict] ?? 'Keeper returned an unrecognized consistency result.'}
        </Notice>
        {body.targetGeneration && <RecordFields value={{ 'Target generation': body.targetGeneration }} />}
        {Object.keys(versions).length > 0 && (
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Peer</th>
                  <th>Active generation</th>
                  <th>Pending generation</th>
                </tr>
              </thead>
              <tbody>
                {Object.entries(versions).map(([id, state]) => (
                  <tr key={id}>
                    <td>{id}</td>
                    <td>{object(state).activeGen ?? 'None'}</td>
                    <td>{object(state).pendingGen ?? 'None'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </>
    );
  }

  if (task === 'recovery') {
    return (
      <>
        <Notice tone="success">The key’s state was recovered on this peer.</Notice>
        <RecordFields
          value={{
            Key: body.keyId ?? '—',
            Algorithm: body.algorithm ?? '—',
            'Peer ID': body.targetPeerId ?? '—',
            'Current generation': body.currentGeneration ?? '—',
            'Recovered generations': Array.isArray(body.recoveredGenerations)
              ? body.recoveredGenerations.join(', ')
              : '—',
            'Helper peers': Array.isArray(body.helpers) ? body.helpers.join(', ') : '—'
          }}
        />
      </>
    );
  }

  return <Notice tone="success">The request completed.</Notice>;
}
