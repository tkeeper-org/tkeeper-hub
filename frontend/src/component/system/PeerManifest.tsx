import { MANIFEST_DEVIATIONS } from '../../constant/system.ts';
import type { KeeperPeer } from '../../model/system.ts';
import { manifestDeviation, pinPreview } from '../../util/system.ts';
import { Notice } from '../common/Feedback.tsx';
import { RecordFields } from '../common/RecordFields.tsx';

export function PeerManifestNotices({ peer }: { peer: KeeperPeer }) {
  const deviations = peer.deviations ?? [];
  const identity = peer.identity;

  return (
    <>
      {deviations.length > 0 && (
        <Notice tone="danger" title="This peer differs from the cluster manifest">
          <ul class="manifest-deviations">
            {deviations.map((field) => (
              <li key={field}>
                <strong>{MANIFEST_DEVIATIONS[field] ?? field}</strong> {manifestDeviation(peer, field)}
              </li>
            ))}
          </ul>
          <p>Fix the peer’s deployment values or the manifest. Hub does not initialize a peer whose seal settings differ.</p>
        </Notice>
      )}
      {identity?.state === 'PENDING' && (
        <Notice tone="warning" title="Waiting for the peer certificate">
          <p>
            Hub talks to {peer.name} only with the key named in the cluster manifest. The peer has not published its
            certificate yet, so Hub does not contact it. With the Helm chart the peer publishes it when it starts.
          </p>
        </Notice>
      )}
      {identity?.state === 'MISMATCH' && (
        <Notice tone="danger" title="The peer presented a different key">
          <dl class="identity-pins">
            <dt>Expected</dt>
            <dd>
              <code>{identity.expectedSpkiSha256}</code>
            </dd>
            <dt>Presented</dt>
            <dd>
              <code>{identity.observedSpkiSha256}</code>
            </dd>
          </dl>
          <p>
            Hub stopped talking to this peer. If it was rebuilt on purpose, put its new certificate or pin into the
            cluster manifest. Otherwise treat this as an attack on the connection.
          </p>
        </Notice>
      )}
    </>
  );
}

export function PeerManifestFields({ peer }: { peer: KeeperPeer }) {
  const expected = peer.expected;

  if (!expected) return null;

  const pin = peer.identity?.expectedSpkiSha256;

  return (
    <>
      <h3 class="minor-heading">Expected by the cluster manifest</h3>
      <RecordFields
        value={{
          'Peer ID': expected.keeperId,
          Quorum: `${expected.threshold} of ${expected.totalPeers} peers`,
          ...(expected.shamir
            ? { 'Unseal shares': `${expected.shamir.threshold} of ${expected.shamir.total}` }
            : {}),
          ...(peer.identity
            ? { 'Identity key': pin ? `SHA-256 ${pinPreview(pin)}` : 'Not published yet' }
            : { 'Identity key': 'Checked by a certificate authority' })
        }}
      />
    </>
  );
}
