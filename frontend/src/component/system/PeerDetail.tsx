import { ActionButton } from '../common/ActionButton.tsx';
import { permissionReason } from '../../constant/permissions.ts';
import { canNavigate, confirmDiscard } from '../../util/confirmation.ts';
import { useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import { PEER_ENTRY_TASKS, PEER_TASK_PERMISSIONS, SYSTEM_TASKS as TASKS } from '../../constant/system.ts';
import { AuditDestinations } from './AuditDestinations.tsx';
import { ModulesList } from './ModulesList.tsx';
import { POLICY_TYPE_LABELS } from '../../constant/policy.ts';
import { POLL_INTERVAL_MS } from '../../constant/ui.ts';
import type { Hub } from '../../model/hub.ts';
import type { KeeperPeer } from '../../model/system.ts';
import { PeerHub } from '../../service/PeerHub.ts';
import { number, object, text } from '../../util/json.ts';
import { peerStatus, peerTaskAvailable } from '../../util/system.ts';
import { useResource } from '../../util/useResource.ts';
import { usePanelEntrance } from '../../util/usePanelEntrance.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { QuorumPage } from '../key/QuorumPage.tsx';
import { useAccess } from '../../util/useAccess.ts';
import { RecordFields } from '../common/RecordFields.tsx';
import { StateLabel } from '../common/Status.tsx';
import { WorkspaceTabs } from '../common/WorkspaceTabs.tsx';
import { ConfigurationNotice } from './ConfigurationNotice.tsx';
import { MaintenanceTask } from './MaintenanceTask.tsx';
import { PeerManifestFields, PeerManifestNotices } from './PeerManifest.tsx';
import { MaintenanceActions } from './MaintenanceActions.tsx';
import { SystemRead } from './SystemRead.tsx';

export function PeerDetail({
  hub,
  peer,
  initialTab = 'overview',
  initialTask = '',
  onBack,
  onChanged
}: {
  hub: Hub;
  peer: KeeperPeer;
  initialTab?: string;
  initialTask?: string;
  onBack: () => void;
  onChanged: () => void;
}) {
  const access = useAccess();

  const actions = peer.actions ?? access.actions;

  const scopedHub = useMemo(() => new PeerHub(hub, peer), [hub, peer.id, peer.managed, peer.actions]);

  const [tab, setTab] = useState(initialTab);
  const [task, setTask] = useState(initialTask);
  const taskHeading = useRef<HTMLHeadingElement>(null);

  useLayoutEffect(() => {
    if (task) taskHeading.current?.focus();
  }, [task]);

  const status = useResource(
    scopedHub,
    peer.managed && actions.systemStatus ? '/v1/system/status' : '',
    object,
    POLL_INTERVAL_MS
  );

  const state = text(status.data?.state, peer.state);
  const ready = state === 'UNSEALED';
  const displayState = peerStatus({ ...peer, state });

  const controls = useResource(
    scopedHub,
    peer.managed && ready && actions.systemControls ? '/v1/system/controls' : '',
    object,
    POLL_INTERVAL_MS
  );

  const config = useResource(
    scopedHub,
    peer.managed && state !== 'UNINITIALIZED' && state !== 'UNAVAILABLE' ? '/v1/system/config' : '',
    object,
    POLL_INTERVAL_MS
  );

  const refresh = () => {
    status.reload();
    controls.reload();
    config.reload();
    onChanged();
  };

  const threshold = number(config.data?.threshold, peer.threshold ?? 0);
  const total = number(config.data?.total, peer.totalPeers ?? 0);
  const keeperId = peer.keeperId ?? number(controls.data?.id);
  const setup = state === 'UNINITIALIZED' ? peer.initialization : undefined;

  const sealedBy = text(status.data?.sealedBy, peer.sealProvider ?? peer.sealedBy ?? '');
  const manualUnseal = sealedBy.toLowerCase() === 'shamir';
  const restartRequired = Boolean(hub.example && peer.restartRequired);

  const maintenanceState = {
    state,
    threshold,
    total,
    keeperId,
    sealProvider: sealedBy,
    restartRequired
  };

  const availableTasks = TASKS.filter((item) => peerTaskAvailable(item.id, maintenanceState))
    .map((item) => ({
      ...item,
      reason: item.id === 'restart'
        ? undefined
        : permissionReason(actions[PEER_TASK_PERMISSIONS[item.id]], item.title.toLowerCase())
    }));

  const entryTask = availableTasks.find((item) => PEER_ENTRY_TASKS.has(item.id));
  const selectedTask = TASKS.find((item) => item.id === task);

  const tabs = [
    { id: 'overview', label: 'Overview' },
    ...(availableTasks.length ? [{ id: 'maintenance', label: 'Maintenance' }] : []),
    { id: 'audit', label: 'Audit' }
  ];
  const currentTab = tabs.some((item) => item.id === tab) ? tab : 'overview';
  const panels = usePanelEntrance<HTMLDivElement>(task ? null : currentTab, ':scope > .panel');

  async function leaveTask() {
    if (!canNavigate() && !(await confirmDiscard('Your unfinished peer request will be cleared.'))) return;

    setTask('');
  }

  const finish = () => {
    setTask('');
    setTab('overview');
    refresh();
  };

  if (selectedTask?.id === 'quorum') {
    return <QuorumPage hub={scopedHub} peerName={peer.name} onBack={() => setTask('')} onComplete={finish} />;
  }

  if (task && selectedTask) {
    return (
      <>
        <button class="back-link" onClick={leaveTask}>
          <Icon name="back" size={16} />
          {peer.name}
        </button>
        <header class="page-head">
          <div>
            <h1 ref={taskHeading} tabIndex={-1}>{selectedTask.title}</h1>
            <p>{peer.name}</p>
          </div>
        </header>
        <MaintenanceTask
          key={task}
          hub={scopedHub}
          task={task}
          targetId={peer.id}
          keeperId={keeperId}
          threshold={threshold}
          total={total}
          initialization={peer.initialization}
          peers={controls.data?.peers ? object(controls.data.peers) : {}}
          unsealThreshold={number(object(status.data?.progress ?? {}).threshold, 2)}
          sealProvider={sealedBy}
          shareTotal={peer.expected?.shamir?.total ?? number(object(status.data?.progress ?? {}).total, 0)}
          onDone={refresh}
          onFinish={finish}
        />
      </>
    );
  }

  return (
    <>
      <button class="back-link" onClick={onBack}>
        <Icon name="back" size={16} />
        Peers
      </button>
      <header class="page-head">
        <div>
          <h1>{peer.name}</h1>
          <p>
            <StateLabel value={displayState} />
            {restartRequired && ' · Restart required'}
          </p>
        </div>
        <button class="icon-button bordered" aria-label="Refresh peer" onClick={refresh}>
          <Icon name="refresh" />
        </button>
      </header>
      <WorkspaceTabs
        value={currentTab}
        items={tabs}
        disabled={{ audit: permissionReason(actions.auditSinks, 'view audit destinations') }}
        onChange={setTab}
        label="Peer views"
      />
      {currentTab === 'overview' ? (
        <div ref={panels}>
          {state !== 'UNINITIALIZED' && (
            <ConfigurationNotice
              status={
                peer.configurationMismatches?.length
                  ? 'MISMATCH'
                  : peer.configurationState === 'AVAILABLE'
                    ? 'CONSISTENT'
                    : 'UNAVAILABLE'
              }
              mismatches={peer.configurationMismatches}
              dangerous={peer.dangerousFeatures}
            />
          )}
          <PeerManifestNotices peer={peer} />
          <section class="panel">
            <div class="panel-head">
              <h2>Peer configuration</h2>
              <span class={`node-status ${peer.ready === true && !restartRequired ? 'positive' : ''}`}>
                <span />
                <StateLabel value={displayState} />
              </span>
            </div>
            <div class="panel-body">
              <ErrorNotice error={status.error || controls.error || config.error} />
              {state === 'UNINITIALIZED' ? setup && !peer.expected && (
                <RecordFields value={{
                  ...(setup.peerId !== undefined ? { 'Peer ID': setup.peerId } : {}),
                  ...(setup.threshold !== undefined ? { 'Required peers': setup.threshold } : {}),
                  'Total peers': setup.total
                }} />
              ) : (
                <RecordFields value={{
                  ...(keeperId ? { 'Peer ID': keeperId } : {}),
                  ...(threshold ? { Threshold: threshold, Total: total } : {}),
                  'Seal state': state === 'UNSEALED' ? 'Unsealed' : state === 'SEALED' ? 'Sealed' : 'Not confirmed',
                  ...(sealedBy ? { 'Seal method': manualUnseal ? 'Recovery shares' : sealedBy } : {})
                }} />
              )}
              <PeerManifestFields peer={peer} />
              {entryTask && (
                <ActionButton
                  class="button primary"
                  reason={entryTask.reason}
                  onClick={() => {
                    setTab('maintenance');
                    setTask(entryTask.id);
                  }}
                >
                  {entryTask.title}
                  <Icon name="arrow" size={16} />
                </ActionButton>
              )}
              {state === 'SEALED' && status.data?.progress && (
                <RecordFields
                  value={{
                    'Unseal shares received': `${number(object(status.data.progress).progress)} of ${number(object(status.data.progress).threshold)}`
                  }}
                />
              )}
              {state !== 'UNINITIALIZED' && (
                <>
                  <h3 class="minor-heading">Modules</h3>
                  {peer.configurationState === 'AVAILABLE' ? (
                    <ModulesList features={peer.features ?? []} />
                  ) : (
                    <p class="secondary">Configuration unavailable.</p>
                  )}
                </>
              )}
              {!!peer.authorities?.length && (
                <>
                  <h3 class="minor-heading">Available authorities</h3>
                  <ul class="system-authorities">
                    {peer.authorities.map((type) => (
                      <li key={type}>
                        {type === 'arbitrary' ? 'Arbitrary signing' : (POLICY_TYPE_LABELS[type] ?? type)}
                      </li>
                    ))}
                  </ul>
                </>
              )}
              {!!peer.platforms?.length && (
                <>
                  <h3 class="minor-heading">Supported algorithms</h3>
                  <p class="algorithm-list">{peer.platforms.join(' · ')}</p>
                </>
              )}
            </div>
          </section>
          {peer.managed && (actions.systemStatus || actions.ping || actions.peerId) && (
            <section class="panel">
              <div class="panel-head">
                <h2>Health checks</h2>
              </div>
              <div class="panel-body">
                {actions.systemStatus && (
                  <>
                    <SystemRead hub={scopedHub} path="/v1/system/health" label="Health" />
                    <SystemRead hub={scopedHub} path="/v1/system/readiness" label="Readiness" />
                  </>
                )}
                {actions.ping && <SystemRead hub={scopedHub} path="/v1/system/ping" label="Reachability" />}
                {actions.peerId && state !== 'UNINITIALIZED' && (
                  <SystemRead hub={scopedHub} path="/v1/system/peer-id" label="Peer ID" />
                )}
              </div>
            </section>
          )}
        </div>
      ) : currentTab === 'maintenance' ? (
        <MaintenanceActions tasks={availableTasks} onSelect={setTask} />
      ) : (
        actions.auditSinks && <AuditDestinations hub={scopedHub} />
      )}
    </>
  );
}
