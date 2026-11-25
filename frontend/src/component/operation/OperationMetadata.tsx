import type { Operation } from '../../model/hub.ts';
import { dateTime } from '../../util/operation.ts';
import { Icon } from '../common/Icon.tsx';

export function OperationMetadata({ value, authority, showCreated = true, copied = false, onCopy }: {
  value: Operation;
  authority?: string;
  showCreated?: boolean;
  copied?: boolean;
  onCopy: () => void;
}) {
  return (
    <>
      <dl class="review-list operation-metadata">
        {authority && (
          <div>
            <dt>Signing authority</dt>
            <dd><bdi>{authority}</bdi></dd>
          </div>
        )}
        <div>
          <dt>Requester</dt>
          <dd><bdi>{value.owner?.subject ?? '—'}</bdi></dd>
        </div>
        {showCreated && (
          <div>
            <dt>Created</dt>
            <dd>{dateTime(value.createdAt)}</dd>
          </div>
        )}
        {['WAITING_APPROVALS', 'READY'].includes(value.state) && (
          <div>
            <dt>Request expires</dt>
            <dd>{dateTime(value.expiresAt)}</dd>
          </div>
        )}
      </dl>
      <div class="operation-reference">
        <span>Operation reference</span>
        <bdi>{value.operationId}</bdi>
        <button
          type="button"
          class="text-button operation-copy-action"
          aria-label="Copy operation reference"
          data-copied={copied}
          onClick={onCopy}
        >
          <Icon name={copied ? 'check' : 'copy'} size={16} />
          <span>{copied ? 'Copied' : 'Copy'}</span>
        </button>
        <span role="status" class="sr-only">{copied ? 'Copied' : ''}</span>
      </div>
    </>
  );
}
