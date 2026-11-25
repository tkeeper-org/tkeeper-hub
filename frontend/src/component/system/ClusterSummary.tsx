import type { ComponentChildren } from 'preact';
import type { KeeperCluster } from '../../model/system.ts';
import { Icon } from '../common/Icon.tsx';
import { CONFIGURATION_FIELDS } from '../../constant/system.ts';
import { usePanelEntrance } from '../../util/usePanelEntrance.ts';

export function ClusterSummary({
  cluster,
  configurationStatus,
  mismatches = [],
  auditUnavailable = false,
  children
}: {
  cluster?: KeeperCluster;
  configurationStatus: string;
  mismatches?: string[];
  auditUnavailable?: boolean;
  children?: ComponentChildren;
}) {
  const danger =
    cluster?.status === 'MISCONFIGURED' ||
    cluster?.status === 'UNAVAILABLE' ||
    (cluster?.quorumReady && !cluster.requestPeerReady);
  const warning = !cluster || configurationStatus !== 'CONSISTENT' || cluster.status === 'DEGRADED' || auditUnavailable;
  const tone = danger ? 'danger' : warning ? 'warning' : 'ready';

  const unavailablePeers = cluster
    ? Math.max(0, (cluster.totalPeers ?? cluster.configuredPeers) - cluster.readyPeers)
    : 0;
  const status = !cluster
    ? 'Availability not checked'
    : cluster.status === 'MISCONFIGURED'
      ? 'Configuration error'
      : auditUnavailable
        ? 'Audit recording needs attention'
        : cluster.quorumReady && !cluster.requestPeerReady
          ? 'Requests unavailable'
          : {
              HEALTHY: 'All peers ready',
              DEGRADED: `${unavailablePeers} ${unavailablePeers === 1 ? 'peer' : 'peers'} unavailable`,
              UNAVAILABLE: 'Not enough peers ready'
            }[cluster.status];

  const authentication = cluster?.authentication;
  const method = !authentication
    ? 'Not confirmed'
    : authentication.id === 'OIDC'
      ? 'Single sign-on'
      : authentication.id === 'TOKEN'
        ? 'Token'
        : authentication.id;

  const explanation = clusterExplanation(cluster, mismatches, auditUnavailable);
  const panel = usePanelEntrance();

  return (
    <section class="panel cluster-summary" aria-label="Cluster configuration" ref={panel}>
      <div class={`cluster-state cluster-state-${tone}`} role="status">
        <Icon name={tone === 'ready' ? 'check' : 'warning'} size={26} />
        <div>
          <h2>{status}</h2>
          {explanation && <p>{explanation}</p>}
        </div>
      </div>
      <div class="panel-body">
        <dl class="cluster-metrics">
          {Object.entries({
            Threshold: cluster?.threshold ?? 'Not confirmed',
            Total: cluster?.totalPeers ?? 'Not confirmed',
            'Ready peers': cluster?.readyPeers ?? 'Not checked',
            Authentication: method
          }).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        {authentication && configurationStatus !== 'CONSISTENT' && (
          <p class="field-note">Authentication is confirmed only for the available peers.</p>
        )}
      </div>
      {children}
    </section>
  );
}

function clusterExplanation(
  cluster: KeeperCluster | undefined,
  mismatches: string[],
  auditUnavailable: boolean
): string {
  if (!cluster) return 'Cluster availability has not been confirmed.';

  if (cluster.status === 'MISCONFIGURED') {
    const differences = mismatches.map((item) => CONFIGURATION_FIELDS[item] ?? item).join(', ');
    const message = 'Keepers must use the same configuration and authentication settings before key operations can continue.';

    return mismatches.length ? `${message} Differences: ${differences}.` : message;
  }

  if (auditUnavailable) {
    return 'Audit recording is unavailable on some Keepers. Protected operations may be blocked; restore their audit destinations.';
  }

  if (cluster.allPeersReady) return '';

  if (!cluster.quorumReady) {
    const threshold = cluster.threshold ?? 'the configured threshold of';

    return `Key operations require ${threshold} ready peers. Approver registration and key lifecycle operations require every peer to be ready.`;
  }

  return cluster.requestPeerReady
    ? 'Signing remains available. Approver registration and key lifecycle operations require every peer to be ready.'
    : 'Hub cannot reach a ready Keeper for key operations. Wait for a peer to recover.';
}
