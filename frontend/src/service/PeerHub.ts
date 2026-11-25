import { ApiError } from '../exception/ApiError.ts';
import type { ApiResult, Hub, OperationEvent, RequestOptions } from '../model/hub.ts';
import type { KeeperPeer } from '../model/system.ts';

export class PeerHub implements Hub {
  readonly example: boolean;
  readonly actions?: Record<string, boolean>;

  private readonly hub: Hub;
  private readonly peer: KeeperPeer;

  constructor(hub: Hub, peer: KeeperPeer) {
    this.hub = hub;
    this.peer = peer;
    this.example = hub.example;
    this.actions = peer.actions;
  }

  request(path: string, options?: RequestOptions): Promise<ApiResult> {
    if (!this.example && !this.peer.managed) {
      return Promise.reject(
        new ApiError(
          'Management requests are not available for this peer through Hub.',
          409,
          'PEER_MANAGEMENT_UNAVAILABLE'
        )
      );
    }

    const peerScopedRequest =
      path.startsWith('/v1/system/') || path.startsWith('/v1/keys/quorum/') || path.startsWith('/v1/compliance/audit/');

    if (peerScopedRequest) {
      const url = new URL(path, 'https://demo.invalid');

      url.searchParams.set('peerId', this.peer.id);

      path = url.pathname + url.search;
    }

    return this.hub.request(path, options);
  }

  watch(id: string, version: number, onEvent: (event: OperationEvent) => void, signal: AbortSignal): Promise<void> {
    return this.hub.watch(id, version, onEvent, signal);
  }

  close(): void {}
}
