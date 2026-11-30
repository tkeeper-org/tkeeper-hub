import { ActionButton } from '../common/ActionButton.tsx';
import { permissionReason } from '../../constant/permissions.ts';
import type { KeeperPeer } from '../../model/system.ts';
import { peerStatus } from '../../util/system.ts';
import { ListLoading, ListRows } from '../common/ListRows.tsx';
import { Icon } from '../common/Icon.tsx';
import { StateLabel } from '../common/Status.tsx';

export function PeerList({
  peers,
  loading = false,
  onSelect,
  onAudit,
  onInitialize
}: {
  peers: KeeperPeer[];
  loading?: boolean;
  onSelect: (peer: KeeperPeer) => void;
  onAudit?: (peer: KeeperPeer) => void;
  onInitialize?: (peer: KeeperPeer) => void;
}) {
  return (
    <section class="panel">
      <div class="panel-head">
        <h2>Keepers</h2>
        {(!loading || peers.length > 0) && <span class="secondary small">{peers.length} configured</span>}
      </div>
      {!peers.length && (loading ? <ListLoading label="Loading Keepers…" compact /> : <p class="panel-body secondary">No Keepers are configured.</p>)}
      <ListRows as="div" class="maintenance-list" batch={peers}>
        {peers.map((peer) => {
          const canInitialize = peer.state === 'UNINITIALIZED' && peer.managed && peer.initialization && peer.actions?.initialize;
          const attention = peerAttention(peer);
          const detail = [
            attention,
            !attention && peer.configurationMismatches?.length
              ? 'Configuration differs'
              : peer.state !== 'UNINITIALIZED' && peer.configurationState && peer.configurationState !== 'AVAILABLE'
                ? 'Configuration unavailable'
                : '',
            peer.restartRequired ? 'Restart required' : ''
          ]
            .filter(Boolean)
            .join(' · ');

          return (
            <div class="keeper-list-row" key={peer.id}>
              <button class="maintenance-row" onClick={() => onSelect(peer)}>
                <span class="node-icon">
                  <Icon name={attention || peer.configurationMismatches?.length ? 'warning' : 'server'} size={18} />
                </span>
                <span>
                  <span class="cell-title">{peer.name}</span>
                  {detail && <span class="cell-subtitle">{detail}</span>}
                </span>
                <span class={`node-status ${peer.ready === true ? 'positive' : ''}`}>
                  <span />
                  <StateLabel value={peerStatus(peer)} />
                </span>
                <Icon name="chevron" size={16} />
              </button>
              {onInitialize && canInitialize ? (
                <button
                  class="peer-initialize"
                  aria-label={`Initialize ${peer.name}`}
                  onClick={() => onInitialize(peer)}
                >
                  Initialize
                  <Icon name="arrow" size={14} />
                </button>
              ) : onAudit && <PeerAudit peer={peer} onOpen={() => onAudit(peer)} />}
            </div>
          );
        })}
      </ListRows>
    </section>
  );
}

function peerAttention(peer: KeeperPeer): string {
  if (peer.identity?.state === 'MISMATCH') return 'Presented a different key';
  if (peer.identity?.state === 'PENDING') return 'Waiting for its certificate';
  if (peer.deviations?.length) return 'Differs from the cluster manifest';

  return '';
}

function PeerAudit({ peer, onOpen }: { peer: KeeperPeer; onOpen: () => void }) {
  if (!peer.actions?.auditSinks) {
    return (
      <ActionButton class="peer-audit-summary" reason={permissionReason(false, 'view audit destinations')}>
        <Icon name="audit" size={15} />
        <span>Audit</span>
      </ActionButton>
    );
  }

  const { state = 'UNKNOWN', availableDestinations: available = 0, totalDestinations: total = 0 } = peer.audit ?? {};

  const unavailable = { DISABLED: 'Audit off', UNAVAILABLE: 'Audit unavailable', UNKNOWN: 'Audit not checked' };
  const destinationCount = total === 1 ? 'Single sink' : total === 2 ? 'Dual sink' : `${total} sinks`;
  const availability = available < total ? ` · ${available} available` : '';
  const label =
    state === 'AVAILABLE' || state === 'DEGRADED'
      ? destinationCount + availability
      : unavailable[state];

  const warning = state === 'DEGRADED' || (state === 'AVAILABLE' && available === 1);

  return (
    <button
      class={`peer-audit-summary ${['DISABLED', 'UNAVAILABLE'].includes(state) ? 'danger-text' : warning ? 'warning-text' : ''}`}
      aria-label={`Audit destinations for ${peer.name}`}
      title={
        warning && available === 1
          ? 'One destination is available. If it fails, protected operations will stop.'
          : undefined
      }
      onClick={onOpen}
    >
      <Icon name={warning || state !== 'AVAILABLE' ? 'warning' : 'audit'} size={15} />
      <span>{label}</span>
    </button>
  );
}
