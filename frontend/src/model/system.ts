export interface KeeperPeer {
  id: string;
  name: string;
  state: string;
  managed: boolean;
  ready?: boolean;
  keeperId?: number;
  threshold?: number;
  totalPeers?: number;
  sealedBy?: string;
  restartRequired?: boolean;
  features?: string[];
  authorities?: string[];
  platforms?: string[];
  sealProvider?: string;
  configurationState?: string;
  configurationMismatches?: string[];
  dangerousFeatures?: string[];
  actions?: Record<string, boolean>;
  audit?: KeeperAuditSummary;
  initialization?: KeeperInitialization;
  sealShares?: ShamirSeal;
  expected?: KeeperPeerExpectation;
  identity?: KeeperIdentity;
  deviations?: string[];
}

export interface ShamirSeal {
  total: number;
  threshold: number;
}

export interface KeeperPeerExpectation {
  keeperId: number;
  threshold: number;
  totalPeers: number;
  shamir?: ShamirSeal;
}

export interface KeeperIdentity {
  state: 'PINNED' | 'PENDING' | 'MISMATCH';
  expectedSpkiSha256?: string;
  observedSpkiSha256?: string;
}

export interface KeeperInitialization {
  peerId?: number;
  threshold?: number;
  total: number;
}

export interface PeerMaintenanceState {
  state: string;
  threshold: number;
  total: number;
  keeperId: number;
  sealProvider: string;
  restartRequired: boolean;
}
export interface KeeperAuditSummary {
  state: 'AVAILABLE' | 'DEGRADED' | 'UNAVAILABLE' | 'DISABLED' | 'UNKNOWN';
  enabled: boolean | null;
  availableDestinations: number;
  totalDestinations: number;
}
export interface KeeperAuthentication {
  id: string;
  header: string;
  clientId?: string;
  audience?: string;
  discoveryUrl?: string;
  callbackUrl?: string;
}
export interface KeeperCluster {
  threshold: number | null;
  totalPeers: number | null;
  readyPeers: number;
  configuredPeers: number;
  status: 'HEALTHY' | 'DEGRADED' | 'UNAVAILABLE' | 'MISCONFIGURED';
  quorumReady: boolean;
  allPeersReady: boolean;
  requestPeerReady: boolean;
  authentication: KeeperAuthentication | null;
}
export interface KeeperPeers {
  items: KeeperPeer[];
  serverTime: string;
  configurationStatus: string;
  mismatches: string[];
  dangerousFeatures: string[];
  cluster?: KeeperCluster;
}
