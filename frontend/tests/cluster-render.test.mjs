import assert from 'node:assert/strict';
import test from 'node:test';
import { render, visibleText } from './support/render.mjs';
import { SYSTEM_TASKS } from '../src/constant/system.ts';
import { keeperAuditSummary, keeperCluster, keeperPeerList, peerStatus } from '../src/util/system.ts';

const { ClusterSummary } = await import('../src/component/system/ClusterSummary.tsx');
const { SystemPage } = await import('../src/component/system/SystemPage.tsx');
const { PeerList } = await import('../src/component/system/PeerList.tsx');
const { MaintenanceActions } = await import('../src/component/system/MaintenanceActions.tsx');
const { PeerDetail } = await import('../src/component/system/PeerDetail.tsx');
const { ConfigurationRisks, ConfigurationNotice } = await import('../src/component/system/ConfigurationNotice.tsx');

const authentication = { id: 'TOKEN', header: 'X-JWT-TOKEN' };
const healthy = {
  threshold: 2,
  totalPeers: 3,
  readyPeers: 3,
  configuredPeers: 3,
  status: 'HEALTHY',
  quorumReady: true,
  allPeersReady: true,
  requestPeerReady: true,
  authentication
};
const degraded = { ...healthy, readyPeers: 2, status: 'DEGRADED', allPeersReady: false };
const actor = { subject: 'subject-123', displayName: 'Liza', permissions: ['hub.administrator', 'hub.system.read'] };
const peer = {
  id: 'keeper-1',
  name: 'Keeper 1',
  state: 'UNSEALED',
  managed: true,
  ready: true,
  threshold: 2,
  totalPeers: 3,
  configurationState: 'AVAILABLE'
};

const summary = (cluster, configurationStatus = 'CONSISTENT') =>
  visibleText(render(ClusterSummary, { cluster, configurationStatus }));

function nodes(node) {
  if (!node || typeof node !== 'object') return [];

  return [node, ...[node.props?.children].flat(Infinity).flatMap(nodes)];
}

test('one cluster summary explains threshold, total, readiness and shared Keeper authentication', () => {
  const text = summary(healthy);

  assert.match(text, /Threshold 2 Total 3 Ready peers 3/);
  assert.match(text, /All peers ready/);
  assert.match(text, /Authentication Token/);
  assert.doesNotMatch(text, /all operations permitted to your account|X-JWT-TOKEN|Header/);

  const html = render(ClusterSummary, { cluster: healthy, configurationStatus: 'CONSISTENT' });

  assert.match(html, /<h2>All peers ready<\/h2>/);
  assert.ok(html.indexOf('All peers ready') < html.indexOf('Threshold'));
  assert.match(html, /cluster-state-ready/);
  assert.doesNotMatch(text, /2 of 3 peers|Authentication settings/);
});

test('threshold availability preserves signing while explaining why registration and key lifecycle are unavailable', () => {
  const text = summary(degraded, 'INCOMPLETE');

  assert.match(text, /1 peer unavailable/);
  assert.match(text, /Signing remains available/);
  assert.match(text, /Approver registration and key lifecycle operations require every peer to be ready/);
  assert.match(text, /Authentication is confirmed only for the available peers/);
  assert.doesNotMatch(text, /all operations permitted/);
});

test('below-threshold and unavailable request peer states never promise signing availability', () => {
  const unavailable = summary({ ...degraded, readyPeers: 1, status: 'UNAVAILABLE', quorumReady: false });

  assert.match(unavailable, /Not enough peers ready/);
  assert.match(
    render(ClusterSummary, {
      cluster: { ...degraded, readyPeers: 1, status: 'UNAVAILABLE', quorumReady: false },
      configurationStatus: 'INCOMPLETE'
    }),
    /cluster-state-danger/
  );
  assert.match(unavailable, /Key operations require 2 ready peers/);
  assert.doesNotMatch(unavailable, /Signing is available|all operations permitted/);

  const requestPeerDown = summary({ ...degraded, requestPeerReady: false }, 'INCOMPLETE');

  assert.match(requestPeerDown, /Hub cannot reach a ready Keeper for key operations/);
  assert.match(requestPeerDown, /Wait for a peer to recover/);
  assert.doesNotMatch(requestPeerDown, /Signing is available|all operations permitted/);
});

test('unavailable audit recording overrides healthy and degraded promises of available operations', () => {
  for (const cluster of [healthy, degraded]) {
    const text = visibleText(
      render(ClusterSummary, { cluster, configurationStatus: 'CONSISTENT', auditUnavailable: true })
    );

    assert.match(text, /audit recording is unavailable on some Keepers/i);
    assert.match(text, /Protected operations may be blocked; restore their audit destinations/);
    assert.doesNotMatch(text, /all operations permitted|Signing is available/);
  }
});

test('authentication mismatch and unverified authentication stay explicit without claiming all operations are available', () => {
  const mismatch = summary(
    { ...healthy, status: 'MISCONFIGURED', quorumReady: false, allPeersReady: false, authentication: null },
    'MISMATCH'
  );

  assert.match(mismatch, /Configuration error/);
  assert.match(mismatch, /same configuration and authentication settings/);
  assert.match(mismatch, /Authentication Not confirmed/);
  assert.doesNotMatch(mismatch, /Signing is available|all operations permitted/);

  const warning = visibleText(render(ConfigurationNotice, { status: 'MISMATCH', mismatches: ['authentication'] }));

  assert.match(warning, /Differences: authentication settings/);

  const unverified = summary(
    {
      ...healthy,
      readyPeers: 0,
      status: 'UNAVAILABLE',
      quorumReady: false,
      allPeersReady: false,
      requestPeerReady: false,
      authentication: null
    },
    'INCOMPLETE'
  );

  assert.match(unverified, /Authentication Not confirmed/);
  assert.doesNotMatch(unverified, /Signing is available|all operations permitted/);
  assert.match(summary(undefined), /Availability not checked.*Cluster availability has not been confirmed/);
});

test('authentication only displays its method without transport or provider internals', () => {
  const auth = {
    id: 'OIDC',
    header: 'X-JWT-TOKEN',
    clientId: 'keeper-web',
    audience: 'keepers',
    discoveryUrl: 'https://sso.test/.well-known/openid-configuration',
    callbackUrl: 'https://keeper.test/callback'
  };
  const text = summary({ ...healthy, authentication: auth });

  assert.match(text, /Authentication Single sign-on/);
  assert.doesNotMatch(text, /X-JWT-TOKEN|keeper-web|https:|Audience|Callback|Header/);
});

test('security warnings remain beside configuration with a warning treatment and readable explanations', () => {
  const html = render(ClusterSummary, {
    cluster: healthy,
    configurationStatus: 'CONSISTENT',
    children: render(ConfigurationRisks, { dangerous: ['auth-dev', 'recovery:ecc', 'recovery:pqc', 'arbitrary'] })
  });
  const risks = render(ConfigurationRisks, { dangerous: ['auth-dev', 'recovery:ecc', 'recovery:pqc', 'arbitrary'] });

  assert.match(visibleText(risks), /Security warnings.*Dev Auth.*Share recovery modules.*Unrestricted signing/);
  assert.equal((risks.match(/Share recovery modules/g) ?? []).length, 1);
  assert.doesNotMatch(risks, /role="alert"|notice-warning|Review this configuration|<strong/);
  assert.match(risks, /role="status"/);
  assert.match(risks, /configuration-review-warning/);
  assert.ok(html.indexOf('Threshold') < html.indexOf('Security warnings'));
});

test('peer rows show each peer’s readiness, mismatch and restart without repeating the cluster quorum', () => {
  const peers = [
    peer,
    { ...peer, id: 'keeper-2', name: 'Keeper 2', ready: false, restartRequired: true },
    {
      ...peer,
      id: 'keeper-3',
      name: 'Keeper 3',
      ready: false,
      state: 'UNAVAILABLE',
      configurationMismatches: ['authentication']
    }
  ];
  const text = visibleText(render(PeerList, { peers, loading: false, onSelect() {} }));

  assert.match(text, /3 configured/);
  assert.match(text, /Keeper 1 Ready/);
  assert.match(text, /Keeper 2 Restart required Not ready/);
  assert.match(text, /Keeper 3 Configuration differs Unavailable/);
  assert.doesNotMatch(text, /2 of 3|Threshold|Total/);
  assert.equal(peerStatus({ ...peer, state: 'WAITING_FOR_STORAGE', ready: undefined }), 'WAITING_FOR_STORAGE');

  const unknown = visibleText(
    render(PeerList, { peers: [{ ...peer, state: 'WAITING_FOR_STORAGE', ready: undefined }], onSelect() {} })
  );

  assert.match(unknown, /Waiting for storage/);
  assert.doesNotMatch(unknown, /Keeper 1 Ready/);
});

test('each permitted peer exposes a short audit status leading to its own audit destinations', () => {
  const states = [
    ['AVAILABLE', 'Dual sink', true, 2, 2],
    ['DEGRADED', 'Dual sink · 1 available', true, 1, 2],
    ['UNAVAILABLE', 'Audit unavailable', true, 0, 2],
    ['DISABLED', 'Audit off', false, 0, 0],
    ['UNKNOWN', 'Audit not checked', null, 0, 0]
  ];
  const peers = states.map(([state, , enabled, availableDestinations, totalDestinations], index) => ({
    ...peer,
    id: `keeper-${index + 1}`,
    name: `Keeper ${index + 1}`,
    actions: { auditSinks: true },
    audit: { state, enabled, availableDestinations, totalDestinations }
  }));
  const selected = [];
  const audit = [];
  const html = render(PeerList, {
    peers,
    onSelect: (value) => selected.push(value),
    onAudit: (value) => audit.push(value)
  });

  for (const [, label] of states) assert.match(visibleText(html), new RegExp(label));

  for (const value of peers) assert.match(html, new RegExp(`aria-label="Audit destinations for ${value.name}"`));

  for (const button of html.matchAll(/<button\b[\s\S]*?<\/button>/g))
    assert.equal((button[0].match(/<button\b/g) ?? []).length, 1, 'Audit and peer actions must be separate buttons');

  const tree = PeerList({ peers, onSelect: (value) => selected.push(value), onAudit: (value) => audit.push(value) });

  for (const value of peers) {
    const auditView = nodes(tree).find((node) => node.props?.peer === value && typeof node.props.onOpen === 'function');
    const auditButton = auditView.type(auditView.props);

    auditButton.props.onClick();
  }

  assert.deepEqual(audit, peers);
  assert.deepEqual(selected, []);
});

test('peer audit controls require that peer’s permission, including when the global account can read audit', () => {
  for (const actions of [{ auditSinks: false }, {}]) {
    const html = render(PeerList, {
      peers: [
        {
          ...peer,
          actions,
          audit: { state: 'AVAILABLE', enabled: true, availableDestinations: 1, totalDestinations: 1 }
        }
      ],
      onSelect() {},
      onAudit() {}
    });

    assert.doesNotMatch(html, /Audit destinations for|Single sink|Dual sink/);
    assert.match(visibleText(html), /Keeper 1 Ready Audit/);
    assert.match(html, /<button[^>]*class="peer-audit-summary"[^>]*aria-disabled="true"[^>]*aria-describedby="[^"]+"/);
    assert.match(html, /role="tooltip"[^>]*>You don’t have permission to view audit destinations\./);
  }

  const withoutHandler = render(PeerList, { peers: [{ ...peer, actions: { auditSinks: true } }], onSelect() {} });

  assert.doesNotMatch(withoutHandler, /Audit destinations for/);
});

test('one audit sink is a visible warning and redundancy counts available sinks rather than treating enabled audit as healthy', () => {
  const view = (state, availableDestinations, totalDestinations, enabled = true) =>
    render(PeerList, {
      peers: [
        { ...peer, actions: { auditSinks: true }, audit: { state, enabled, availableDestinations, totalDestinations } }
      ],
      onSelect() {},
      onAudit() {}
    });

  const single = view('AVAILABLE', 1, 1);

  assert.match(visibleText(single), /Single sink/);
  assert.match(single, /peer-audit-summary warning-text/);
  assert.match(single, /If it fails, protected operations will stop/);

  const dual = view('AVAILABLE', 2, 2);

  assert.match(visibleText(dual), /Dual sink/);
  assert.doesNotMatch(dual, /peer-audit-summary warning-text/);

  const degraded = view('DEGRADED', 1, 2);

  assert.match(visibleText(degraded), /Dual sink · 1 available/);
  assert.match(degraded, /peer-audit-summary warning-text/);
  assert.match(visibleText(view('AVAILABLE', 3, 3)), /3 sinks/);
  assert.match(visibleText(view('UNAVAILABLE', 0, 2)), /Audit unavailable/);

  const disabled = view('DISABLED', 2, 2, false);

  assert.match(visibleText(disabled), /Audit off/);
  assert.doesNotMatch(visibleText(disabled), /Dual sink|Single sink/);
});

test('dangerous maintenance actions are collected after all normal actions and retain their exact target', () => {
  const selected = [];
  const html = render(MaintenanceActions, { tasks: SYSTEM_TASKS, onSelect: (task) => selected.push(task) });
  const sections = [...html.matchAll(/<section\b[\s\S]*?<\/section>/g)].map((match) => match[0]);

  assert.equal(sections.length, 2);
  assert.match(sections[0], /aria-label="Maintenance"/);
  assert.match(visibleText(sections[0]), /Restart peer/);
  assert.doesNotMatch(visibleText(sections[0]), /Rotate integrity key|Recover a key share|Seal peer/);
  assert.match(sections[1], /aria-label="Dangerous actions"/);
  assert.match(visibleText(sections[1]), /Rotate integrity key.*Recover a key share.*Seal peer/);
  assert.equal((sections[1].match(/class="maintenance-row danger-text"/g) ?? []).length, 3);

  const tree = MaintenanceActions({ tasks: SYSTEM_TASKS, onSelect: (task) => selected.push(task) });
  const rows = nodes(tree).filter(
    (node) => node.type === 'button' || (typeof node.type === 'function' && node.type.name === 'ActionButton')
  );

  for (const row of rows) row.props.onClick();

  assert.deepEqual(selected, [
    'initialize',
    'unseal',
    'auto-unseal',
    'quorum',
    'consistency/fix',
    'restart',
    'integrity/rotate',
    'recovery',
    'seal'
  ]);

  const onlyDanger = render(MaintenanceActions, {
    tasks: SYSTEM_TASKS.filter((task) => task.id === 'seal'),
    onSelect() {}
  });

  assert.equal((onlyDanger.match(/<section\b/g) ?? []).length, 1);
  assert.match(onlyDanger, /aria-label="Dangerous actions"/);
});

test('peer Audit contains destinations without permissions or an Access tab', () => {
  const props = {
    hub: { example: false },
    peer: { ...peer, features: [], actions: { authorizationConfig: true, auditSinks: true } },
    initialTab: 'audit',
    onBack() {},
    onChanged() {}
  };
  const text = visibleText(render(PeerDetail, props));

  assert.match(text, /Overview Maintenance Audit.*Audit destinations/);
  assert.doesNotMatch(text, /Your permissions|Account|Permissions|Access and audit|Authentication/);

  const noAudit = visibleText(
    render(PeerDetail, { ...props, peer: { ...props.peer, actions: { authorizationConfig: true, auditSinks: false } } })
  );

  assert.doesNotMatch(noAudit, /Audit destinations|Your permissions|Account|Access and audit/);
});

test('a Keeper peer shows security warnings above its configuration', () => {
  const html = render(PeerDetail, {
    hub: {},
    peer: { ...peer, dangerousFeatures: ['auth-dev'] },
    onBack() {},
    onChanged() {}
  });

  assert.match(visibleText(html), /Security warnings.*Dev Auth.*Peer configuration/);
});

test('System opens the cluster and peers directly without an Account view switch', () => {
  const html = render(SystemPage, { hub: {}, actor, onConnect() {} });

  assert.match(visibleText(html), /System.*Keepers/);
  assert.doesNotMatch(html, /role="tab"|aria-label="System views"/);
  assert.doesNotMatch(visibleText(html), /Account|Your permissions|hub.administrator/);
});

test('cluster decoding rejects malformed counts, flags, states and authentication before rendering', () => {
  assert.deepEqual(keeperCluster(healthy), healthy);
  assert.deepEqual(
    keeperCluster({
      ...healthy,
      threshold: null,
      totalPeers: null,
      status: 'UNAVAILABLE',
      quorumReady: false,
      allPeersReady: false,
      authentication: null
    }).authentication,
    null
  );

  const patches = [
    { threshold: 0 },
    { threshold: 2.5 },
    { threshold: '2' },
    { totalPeers: 256 },
    { totalPeers: -1 },
    { readyPeers: -1 },
    { readyPeers: 3.1 },
    { readyPeers: 4 },
    { configuredPeers: '3' },
    { configuredPeers: 256 },
    { threshold: 4 },
    { quorumReady: 1 },
    { allPeersReady: 'true' },
    { requestPeerReady: null },
    { status: 'MAYBE' },
    { authentication: {} },
    { authentication: { id: 'TOKEN' } },
    { authentication: { id: '', header: 'X-JWT-TOKEN' } },
    { authentication: { id: 'UNKNOWN', header: 'X-JWT-TOKEN' } },
    { authentication: { id: 'TOKEN', header: 'bad\r\nheader' } },
    { authentication: { id: 'OIDC', header: 'X-JWT-TOKEN', audience: 42 } }
  ];

  for (const patch of patches) assert.throws(() => keeperCluster({ ...healthy, ...patch }), JSON.stringify(patch));
});

test('peer list decoder preserves a future native state without treating it as ready', () => {
  const list = keeperPeerList({
    items: [{ ...peer, state: 'WAITING_FOR_STORAGE', ready: false }],
    serverTime: '2026-10-15T12:00:00Z',
    configurationStatus: 'INCOMPLETE',
    cluster: {
      ...healthy,
      readyPeers: 0,
      status: 'UNAVAILABLE',
      quorumReady: false,
      allPeersReady: false,
      requestPeerReady: false
    }
  });

  assert.equal(list.items[0].state, 'WAITING_FOR_STORAGE');
  assert.equal(peerStatus(list.items[0]), 'WAITING_FOR_STORAGE');
  assert.throws(() => keeperPeerList({ items: [{ ...peer, ready: 'true' }], serverTime: '2026-10-15T12:00:00Z' }));
});

test('peer audit decoding accepts explicit native states and rejects malformed counts and flags', () => {
  const valid = { state: 'AVAILABLE', enabled: true, availableDestinations: 1, totalDestinations: 1 };

  assert.deepEqual(keeperAuditSummary(valid), valid);
  assert.deepEqual(
    keeperAuditSummary({ state: 'UNKNOWN', enabled: null, availableDestinations: 0, totalDestinations: 0 }).enabled,
    null
  );

  for (const patch of [
    { state: 'MAYBE' },
    { enabled: 'true' },
    { enabled: undefined },
    { availableDestinations: -1 },
    { totalDestinations: 1.5 },
    { availableDestinations: 2 },
    { totalDestinations: '1' },
    { enabled: false },
    { availableDestinations: 0 },
    { state: 'DEGRADED' },
    { state: 'UNKNOWN', enabled: null }
  ]) {
    assert.throws(() => keeperAuditSummary({ ...valid, ...patch }), JSON.stringify(patch));
  }

  const response = { items: [{ ...peer, audit: valid }], serverTime: '2026-10-15T12:00:00Z' };

  assert.deepEqual(keeperPeerList(response).items[0].audit, valid);
  assert.throws(() => keeperPeerList({ ...response, items: [{ ...peer, audit: { ...valid, enabled: 'true' } }] }));
});
