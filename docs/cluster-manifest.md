# Cluster manifest

The cluster manifest tells Hub which Keeper peers to use and what each peer
must report.

Set the path in `HUB_CLUSTER_MANIFEST`. Hub reads the file once at startup
and refuses to start when it's invalid. The error states the setting:
`cluster.peers[1].id must be 2: peer ids start at 1 and are consecutive`.

For one Keeper without expectations, set `HUB_KEEPER_COORDINATOR_URL`
instead. Hub refuses to start when both settings are present.

## Format

The file is YAML or JSON with three sections: `cluster`, `seal` and `publicTls`.

```yaml
cluster:
  name: acme
  threshold: 2
  peers:
    - id: 1
      publicUrl: https://keeper-1.acme.example:8080
      certificateFile: /etc/tkeeper/peers/acme-1.crt
    - id: 2
      publicUrl: https://keeper-2.acme.example:8080
      spkiSha256: "wVOgEDrgYLYqA7kdjwOV918Mgn21OLxOF8+2gjybw2g="
    - id: 3
      publicUrl: https://keeper-3.acme.example:8080
      certificate: |
        -----BEGIN CERTIFICATE-----
        ...
        -----END CERTIFICATE-----

seal:
  shamir:
    total: 3
    threshold: 2

publicTls:
  mode: self
```

| Setting | Default | Rule |
| --- | --- | --- |
| `cluster.name` | `tkeeper` | DNS label of at most 40 characters |
| `cluster.threshold` | required | between 1 and the number of peers; 1 only with one peer |
| `cluster.peers[].id` | required | starts at 1 and increases by 1 |
| `cluster.peers[].publicUrl` | required | HTTPS origin of the peer public API |
| `cluster.peers[].coordinator` | `true` | `false` keeps Hub from using the peer as its default |
| `cluster.peers[].certificate` | none | PEM certificate of the peer identity |
| `cluster.peers[].certificateFile` | none | absolute path of that PEM certificate |
| `cluster.peers[].spkiSha256` | none | base64 SHA-256 of the identity's SubjectPublicKeyInfo |
| `seal.shamir.total`, `seal.shamir.threshold` | none | Shamir split every peer must use, `1 <= threshold <= total <= 255` |
| `publicTls.mode` | `self` | `self` or `secret` |

Any other key stops startup, so a typo can't silently drop a setting. Anchors
and aliases are rejected. The file is limited to 1 MiB and 32 nesting levels.

Hub names each peer `<cluster.name>-<id>`, such as `acme-2`. Use that name as
`peerId` in REST and MCP requests.

## Peer identity

With `publicTls.mode: self`, each peer serves its public API with its own
identity certificate. Hub then accepts a peer only when it presents the key
from the manifest:

- `spkiSha256` pins the key directly;
- `certificate` pins the key of that certificate;
- `certificateFile` pins the key of the certificate in that file.

A pin authenticates the peer. Hub doesn't check the issuer, the chain, or the
host name. When both a certificate and `spkiSha256` are set, they must contain
the same key.

Hub reads `certificateFile` again whenever the file changes, so you can write
the certificate there after Hub starts or replace it without a restart. Until
the file contains a certificate, the peer shows **Waiting for its certificate**
and Hub doesn't contact it.

If a peer presents another key, Hub stops talking to it and shows both
fingerprints. Rebuilding a peer with a new key requires the new certificate or
pin in the manifest.

With `publicTls.mode: secret`, the public API uses a certificate from a
certificate authority. Hub ignores the identity settings and checks the
certificate against the system trust store, or `HUB_KEEPER_TRUST_STORE_PATH`
when it's set.

## Expected setup

For every peer Hub compares the manifest with what the peer reports:

| Deviation | Peer reports | Manifest value |
| --- | --- | --- |
| `keeperId` | `GET /v1/keeper/peerId` | `id` |
| `threshold`, `totalPeers` | `GET /v2/keeper/config` | `cluster.threshold`, number of peers |
| `sealProvider` | seal provider in status or config | `shamir` when `seal.shamir` is set |
| `shamirTotal`, `shamirThreshold` | unseal progress in `GET /v1/keeper/system/status` | `seal.shamir` |

Values a peer hasn't reported yet don't count as deviations. Any deviation sets
the cluster's `configurationStatus` to `MISMATCH` with `manifest` in
`mismatches`, which turns off key operations. **System** shows what the peer
reported next to the manifest value.

`GET /v1/system/peers` returns the comparison for each peer in `expected`,
`deviations`, `sealShares` and `identity`.

## Initialization

Hub initializes each peer with `peerId`, `threshold` and `total` from the
manifest. A request may omit these values. A value that differs from the
manifest is rejected with `400 INVALID_REQUEST`.

With `seal.shamir`, Hub first reads the peer status. It refuses to initialize
a peer that uses another seal provider or another Shamir split:

```text
acme-2 is configured for 3 of 5 unseal shares, but the cluster manifest expects Shamir 2 of 3.
Fix the peer configuration before initializing it.
```

A `pgp` list must then contain exactly `seal.shamir.total` keys, and the
initialization form shows one key slot for each share.

## Troubleshooting

| Symptom | Cause | Check |
| --- | --- | --- |
| Hub doesn't start; the log shows a manifest setting | The manifest breaks a rule in this reference | That setting in the file |
| Hub doesn't start: `Configure either hub.cluster.manifest or hub.keeper.coordinator-url, not both` | Both peer sources are set | Remove `HUB_KEEPER_COORDINATOR_URL` |
| A peer waits for its certificate | `certificateFile` is missing, unreadable, or not one PEM certificate | The file at `certificateFile` |
| A peer presented a different key | The peer key differs from the pin | Whether the peer was rebuilt; update the manifest or investigate |
| Every peer is unavailable with `publicTls.mode: secret` | Hub doesn't trust the certificate authority | `HUB_KEEPER_TRUST_STORE_PATH` |
| A peer differs from the cluster manifest | The peer runs other quorum or seal settings | The peer deployment values for that peer |
