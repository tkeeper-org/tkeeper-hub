import { PGP_DECRYPT_COMMAND } from '../../constant/pgp.ts';
import type { EncryptedShare } from '../../model/pgp.ts';
import { downloadBytes } from '../../util/download.ts';
import { formatFingerprint, fromBase64 } from '../../util/pgp.ts';
import { useCopy } from '../../util/useCopy.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';

export function EncryptedShares({ peerId, shares }: { peerId: string; shares: EncryptedShare[] }) {
  const example = shareFileName(peerId, 0);

  return (
    <>
      <p>
        Each share opens only with its custodian’s private key. Send every file to the person who owns the matching
        key.
      </p>
      <ol class="pgp-share-list">
        {shares.map((share) => (
          <EncryptedShareRow key={share.index} peerId={peerId} share={share} />
        ))}
      </ol>
      <div class="pgp-help open">
        <p>To unseal, the custodian decrypts their file and pastes the output into Unseal:</p>
        <pre>
          {PGP_DECRYPT_COMMAND} {example}
        </pre>
      </div>
    </>
  );
}

function EncryptedShareRow({ peerId, share }: { peerId: string; share: EncryptedShare }) {
  const clipboard = useCopy(share.payload64, 'Could not copy the share. Download the file instead.');
  const name = shareFileName(peerId, share.index);

  return (
    <li class="pgp-share">
      <div class="pgp-share-head">
        <strong>Share {share.index + 1}</strong>
        <span class="pgp-fingerprint" title="Fingerprint of the custodian’s primary key">
          <Icon name="fingerprint" size={13} />
          <code>{formatFingerprint(share.fingerprint)}</code>
        </span>
      </div>
      <div class="pgp-key-actions">
        <button class="text-button" type="button" onClick={() => downloadBytes(fromBase64(share.payload64), name)}>
          <Icon name="arrow" size={13} />
          Download {name}
        </button>
        <button class="text-button" type="button" onClick={clipboard.copy}>
          <Icon name={clipboard.copied ? 'check' : 'copy'} size={13} />
          {clipboard.copied ? 'Copied' : 'Copy base64'}
        </button>
      </div>
      <ErrorNotice error={clipboard.error} />
    </li>
  );
}

function shareFileName(peerId: string, index: number): string {
  return `keeper-${peerId}-share-${index + 1}.gpg`;
}
