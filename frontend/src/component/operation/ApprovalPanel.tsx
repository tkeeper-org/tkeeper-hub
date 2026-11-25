import { useEffect, useRef, useState } from 'preact/hooks';
import { APPROVAL_REASONS } from '../../constant/approval.ts';
import { POLL_INTERVAL_MS } from '../../constant/ui.ts';
import { ApiError } from '../../exception/ApiError.ts';
import type { ApprovalStatus } from '../../model/approval.ts';
import type { Hub, Operation } from '../../model/hub.ts';
import { approvalStatus, approvalWindowDeadline } from '../../util/approval.ts';
import { confirmAction } from '../../util/confirmation.ts';
import { operation } from '../../util/json.ts';
import { clusterApprovalStatus, operationClusterReason } from '../../util/operation.ts';
import { runtimeAccess } from '../../util/access.ts';
import { useAccess } from '../../util/useAccess.ts';
import { useResource } from '../../util/useResource.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { useServerClock } from '../../util/useServerClock.ts';
import { approveWithPasskey } from '../../service/PasskeyService.ts';
import { ErrorNotice, Loading } from '../common/Feedback.tsx';
import { Requirements } from './Requirements.tsx';
import { ApprovalWindow } from './ApprovalWindow.tsx';
import { ActionButton } from '../common/ActionButton.tsx';

export function ApprovalPanel({
  hub,
  value,
  onChange,
  reviewReady = true
}: {
  hub: Hub;
  value: Operation;
  onChange: () => void;
  reviewReady?: boolean;
}) {
  const access = useAccess();

  const path = `/v1/operations/${encodeURIComponent(value.operationId)}`;

  const resource = useResource(hub, `${path}/approvals`, approvalStatus, POLL_INTERVAL_MS);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [unknown, setUnknown] = useState(false);

  const pending = useRef(false);
  const lastVersion = useRef(value.version);

  const controller = useRef(new AbortController());
  const passkeyController = useRef(new AbortController());

  const now = useServerClock(resource.data?.serverTime, resource.reload);
  const deadline = approvalWindowDeadline(value, resource.data ?? undefined);
  const expired = (deadline ?? Date.parse(value.expiresAt)) <= now;
  const waiting = ['WAITING_APPROVALS', 'READY'].includes(value.state);

  const controls =
    resource.data && !hub.example ? clusterApprovalStatus(resource.data, value.type, access.cluster) : resource.data;

  useUnsavedChanges(busy);

  useEffect(() => {
    if (lastVersion.current !== value.version) {
      lastVersion.current = value.version;
      resource.reload();
    }
  }, [value.version]);

  useEffect(
    () => () => {
      controller.current.abort();
      passkeyController.current.abort();
    },
    []
  );

  useEffect(() => {
    const status = resource.data;
    const shouldRefreshExpiredApproval = status && expired && waiting;

    if (shouldRefreshExpiredApproval) {
      passkeyController.current.abort();

      if (status.canApprove || status.canPrepare) {
        resource.reload();
        onChange();
      }
    }
  }, [expired, waiting, resource.data?.canApprove, resource.data?.canPrepare]);

  function refresh() {
    setUnknown(false);
    setError(null);
    resource.reload();
    onChange();
  }

  async function run(action: () => Promise<unknown>, signal = controller.current.signal) {
    if (pending.current || unknown) return;

    pending.current = true;
    setBusy(true);
    setError(null);

    try {
      await action();

      if (!signal.aborted) {
        resource.reload();
        onChange();
      }
    } catch (failure) {
      if (!signal.aborted) {
        setError(failure as Error);
        setUnknown(failure instanceof ApiError && failure.unknownOutcome);
      }
    } finally {
      pending.current = false;

      if (!controller.current.signal.aborted) setBusy(false);
    }
  }

  async function checkCluster(type: string) {
    if (hub.example) return;

    const current = runtimeAccess((await hub.request('/v1/capabilities', { signal: controller.current.signal })).body);
    const reason = operationClusterReason(type, current.cluster);

    if (reason) throw new Error(APPROVAL_REASONS[reason]);
  }

  async function prepare() {
    await checkCluster(value.type);

    await hub.request(`${path}/approvals/prepare`, { method: 'POST', body: {} });
  }

  async function cancel() {
    const accepted = await confirmAction({
      title: 'Cancel this operation?',
      description: 'This request will be closed.',
      confirmLabel: 'Cancel operation',
      cancelLabel: 'Keep operation',
      destructive: true
    });

    if (!accepted) return;

    const { fresh, status } = await currentOperation();
    const expired = Date.parse(fresh.expiresAt) <= Date.parse(status.serverTime);

    if (fresh.version !== value.version || expired) {
      throw new Error('The request changed. Refresh before cancelling.');
    }

    if (!status.canCancel) throw new Error('The request changed. Refresh before cancelling.');

    await hub.request(`${path}/cancel`, { method: 'POST', signal: controller.current.signal });
  }

  async function currentOperation() {
    const signal = controller.current.signal;
    const response = await hub.request(path, { signal });
    const fresh = operation(response.body);

    const approvals = await hub.request(`${path}/approvals`, { signal });
    const status = approvalStatus(approvals.body);

    return { fresh, status };
  }

  function approve(ref: string) {
    if (!reviewReady) return;

    const signal = passkeyController.current.signal;

    void run(() => approveWithPasskey(hub, value.operationId, ref, signal), signal);
  }

  const displayStatus: ApprovalStatus | null = expired && resource.data
    ? {
        ...resource.data,
        canApprove: false,
        canExecute: false,
        canCancel: resource.data.canCancel && Date.parse(value.expiresAt) > now,
        reason: 'OPERATION_NOT_AVAILABLE'
      }
    : controls;

  return (
    <section class="panel">
      <div class="panel-head">
        <h2>Approvals</h2>
      </div>
      <div class="panel-body">
        {!resource.data && !resource.error && <Loading />}
        <ErrorNotice error={resource.error} />
        {resource.data && (
          <>
            {waiting && <ApprovalWindow deadline={deadline} now={now} />}
            <Requirements value={resource.data.requirements} pending={waiting && !expired} />
            {value.automaticExecution && waiting && !expired && value.state !== 'READY' && (
              <p class="approval-execution-note">Runs after the final approval.</p>
            )}
            {waiting && displayStatus && (
              <ApprovalControls
                active={!expired}
                ready={value.state === 'READY'}
                automaticExecution={value.automaticExecution}
                status={displayStatus}
                busy={busy || unknown}
                approveDisabled={!reviewReady}
                onApprove={approve}
                onPrepare={() => void run(prepare)}
                onCancel={() => void run(cancel)}
              />
            )}
          </>
        )}
        <ErrorNotice error={error} />
        {unknown && (
          <button class="button" onClick={refresh}>
            Check approval status
          </button>
        )}
        {resource.error && (
          <button class="text-button" onClick={refresh}>
            Check again
          </button>
        )}
      </div>
    </section>
  );
}

export function ApprovalControls({
  status,
  busy = false,
  approveDisabled = false,
  active = true,
  ready = false,
  automaticExecution = false,
  onApprove,
  onPrepare,
  onCancel
}: {
  status: ApprovalStatus;
  busy?: boolean;
  approveDisabled?: boolean;
  active?: boolean;
  ready?: boolean;
  automaticExecution?: boolean;
  onApprove: (ref: string) => void;
  onPrepare?: () => void;
  onCancel: () => void;
}) {
  const reason = status.reason && APPROVAL_REASONS[status.reason];

  return (
    <div class="stack-actions approval-actions">
      {reason && !(active && ready) && (
        <p class="field-note" role="status">
          {reason}
        </p>
      )}
      {status.canPrepare && status.reason === 'APPROVAL_PREPARATION_REQUIRED' && onPrepare && (
        <button class="button primary" disabled={busy} onClick={onPrepare}>
          {busy ? 'Preparing…' : 'Retry setup'}
        </button>
      )}
      {status.canApprove &&
        status.credentials.map((credential) => (
          <button
            key={credential.ref}
            class="button primary"
            disabled={busy || approveDisabled}
            aria-describedby="approval-window"
            onClick={() => onApprove(credential.ref)}
          >
            {busy
              ? 'Waiting for your passkey…'
              : status.credentials.length > 1
                ? `Approve with ${credential.displayName}`
                : 'Approve with passkey'}
          </button>
        ))}
      {active && !ready && !status.canApprove && (
        <ActionButton class="button primary" reason={reason || 'Your account cannot confirm this request.'}>
          Approve with passkey
        </ActionButton>
      )}
      {active && ready && (
        <p class="field-note" role="status">
          {automaticExecution ? 'Approvals complete. Starting automatically.' : 'Approvals complete. This request requires manual execution through the API.'}
        </p>
      )}
      {status.canCancel && (
        <button class="text-button destructive" disabled={busy} onClick={onCancel}>
          Cancel operation
        </button>
      )}
      {active && !status.canCancel && (
        <ActionButton class="text-button destructive" reason="Only the requester can cancel this operation.">
          Cancel operation
        </ActionButton>
      )}
    </div>
  );
}
