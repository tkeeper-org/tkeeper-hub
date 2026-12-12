# Initialize a Keeper cluster

Describe the cluster in a [cluster manifest](cluster-manifest.md) and point
`HUB_CLUSTER_MANIFEST` at it:

```yaml
cluster:
  name: acme
  threshold: 2
  peers:
    - { id: 1, publicUrl: "https://keeper-1.acme.example:8080", spkiSha256: "<pin of peer 1>" }
    - { id: 2, publicUrl: "https://keeper-2.acme.example:8080", spkiSha256: "<pin of peer 2>" }
    - { id: 3, publicUrl: "https://keeper-3.acme.example:8080", spkiSha256: "<pin of peer 3>" }
seal:
  shamir: { total: 3, threshold: 2 }
```

Hub names the peers `acme-1`, `acme-2`, and `acme-3`.

## Initialize the peers

In **System**, select **Initialize** for each uninitialized peer. Hub fills the
peer ID and quorum from the manifest and checks the peer's seal settings before
sending the request. Save or hand out the unseal shares that Keeper returns.

For REST, send `POST /v1/system/initialize?peerId=acme-2` with an empty JSON
object.

**System** marks a peer whose settings differ from the manifest. See
[expected setup](cluster-manifest.md#expected-setup) for the settings to check.

## Encrypt unseal shares to custodians

With manual Shamir unseal, choose **Encrypt to PGP keys** to have Keeper
encrypt each unseal share to a custodian's OpenPGP public key. The form shows
one slot per share, in share order. Paste an armored key from
`gpg --armor --export <key-id>`, base64 from `gpg --export <key-id> | base64`,
or choose the exported file.

The form rejects private keys, repeated keys, and cut-off blocks. Keeper
rejects weak, expired, revoked, or sign-only keys with `INVALID_PGP_KEY`.

The result lists each encrypted share with the fingerprint of the key that can
open it. Download each `keeper-<peer>-share-<n>.gpg` file and send it to its
custodian. Hub never receives a plain share in this mode.

For REST, send the keys in the `pgp` field. Auto-unseal providers reject it
with `SEAL_INIT_OPTIONS_NOT_SUPPORTED`.

## Unseal

Each custodian decrypts their file and pastes the output into **Unseal** for
that peer. Use `gpg --decrypt` for keys supported by GnuPG.
Keeper v5 can encrypt to hybrid OpenPGP keys. For a hybrid key, use a client
that supports its algorithm. Without PGP encryption, custodians paste the
share as Keeper returned it.
