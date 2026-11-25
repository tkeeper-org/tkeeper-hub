import type { KeeperCluster } from '../../model/system.ts';
import { operationClusterReason } from '../../util/operation.ts';
import { Notice } from './Feedback.tsx';

export function ClusterAvailabilityNotice({
  cluster,
  purpose
}: {
  cluster?: KeeperCluster;
  purpose: 'keys' | 'signing' | 'approvers';
}) {
  if (!cluster) return null;

  const reason = operationClusterReason(purpose === 'signing' ? 'sign' : 'dkg', cluster);

  if (!reason) return null;

  const activity =
    purpose === 'keys' ? 'Key creation and updates' : purpose === 'approvers' ? 'Approver registration' : 'Signing';

  if (reason === 'CLUSTER_CONFIGURATION_ERROR')
    return (
      <Notice tone="danger" title="Cluster configuration error">
        Correct the Keeper configuration and authentication settings in System to resume {activity.toLowerCase()}.
      </Notice>
    );

  return (
    <Notice tone="warning" title={`${activity} temporarily unavailable`}>
      {reason === 'CLUSTER_REQUEST_PEER_UNAVAILABLE'
        ? 'Hub cannot reach a ready Keeper. Wait for a peer to recover.'
        : reason === 'CLUSTER_QUORUM_UNAVAILABLE'
          ? `Signing requires ${cluster.threshold ?? 'the configured threshold of'} ready Keepers. Wait for more peers to recover.`
          : `Every Keeper must be ready for ${activity.toLowerCase()}. Wait for all peers to recover.`}
    </Notice>
  );
}
