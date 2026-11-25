import { remainingApprovalTime } from '../../util/approval.ts';
import { Icon } from '../common/Icon.tsx';

export function ApprovalWindow({ deadline, now }: { deadline: number | null; now: number }) {
  return (
    <div class="approval-window" id="approval-window">
      <Icon name="clock" size={17} />
      <p>
        {deadline === null ? (
          'Approval deadline is unavailable.'
        ) : deadline <= now ? (
          'The approval window has expired.'
        ) : (
          <span role="timer" aria-live="off">
            Time left to approve <strong>{remainingApprovalTime(deadline, now)}</strong>
          </span>
        )}
      </p>
    </div>
  );
}
