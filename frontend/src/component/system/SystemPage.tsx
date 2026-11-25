import { useState } from 'preact/hooks';
import { ClusterSummary } from './ClusterSummary.tsx';
import { POLL_INTERVAL_MS } from '../../constant/ui.ts';
import type { Hub } from '../../model/hub.ts';
import type { KeeperPeer } from '../../model/system.ts';
import { object } from '../../util/json.ts';
import { keeperPeerList } from '../../util/system.ts';
import { useListResource } from '../../util/useResource.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { PeerList } from './PeerList.tsx';
import { PeerDetail } from './PeerDetail.tsx';
import { ConfigurationRisks } from './ConfigurationNotice.tsx';

export function SystemPage({ hub }: { hub: Hub }) {
  const resource = useListResource(
    hub,
    '/v1/system/peers',
    (value) =>
      hub.example
        ? {
            items: object(value).items as unknown as KeeperPeer[],
            configurationStatus: 'UNAVAILABLE',
            mismatches: [],
            dangerousFeatures: [],
            cluster: undefined
          }
        : keeperPeerList(value),
    { interval: POLL_INTERVAL_MS }
  );

  const [selected, setSelected] = useState<{ peer: KeeperPeer; tab?: string; task?: string } | null>(null);

  const peers = resource.data?.items ?? [];
  const awaitingInitialization = peers.every((peer) => peer.state === 'UNINITIALIZED');
  const setup = awaitingInitialization && resource.data?.configurationStatus !== 'MISMATCH'
    ? peers[0]?.initialization
    : undefined;

  if (selected) {
    return (
      <PeerDetail
        key={selected.peer.id}
        hub={hub}
        peer={peers.find((peer) => peer.id === selected.peer.id) ?? selected.peer}
        initialTab={selected.tab}
        initialTask={selected.task}
        onBack={() => {
          setSelected(null);
          resource.reload();
        }}
        onChanged={resource.reload}
      />
    );
  }

  return (
    <>
      <header class="page-head">
        <div>
          <h1>System</h1>
          <p>Monitor Keeper peers and manage their state.</p>
        </div>
        <button class="icon-button bordered" aria-label="Refresh system" aria-busy={resource.refreshing || undefined}
          data-refreshing={resource.refreshing || undefined} disabled={resource.refreshing} onClick={resource.reload}>
          <Icon name="refresh" />
        </button>
      </header>
      <ErrorNotice error={resource.error} />
      {setup ? (
        <Notice title="Cluster needs initialization">
          {setup.threshold === undefined
            ? 'Initialize each Keeper to set up the cluster.'
            : `The configured quorum is ${setup.threshold} of ${setup.total} peers.`}
        </Notice>
      ) : resource.data && (
        <ClusterSummary
          cluster={resource.data.cluster}
          configurationStatus={resource.data.configurationStatus}
          mismatches={resource.data.mismatches}
          auditUnavailable={peers.some((peer) => peer.audit?.state === 'UNAVAILABLE')}
        >
          <ConfigurationRisks dangerous={resource.data.dangerousFeatures} />
        </ClusterSummary>
      )}
      {!resource.error && (
        <PeerList
          peers={peers}
          loading={resource.loading}
          onSelect={(peer) => setSelected({ peer })}
          onAudit={(peer) => setSelected({ peer, tab: 'audit' })}
          onInitialize={(peer) => setSelected({ peer, task: 'initialize' })}
        />
      )}
    </>
  );
}
