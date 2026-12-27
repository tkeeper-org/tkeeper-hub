# Authorities

An authority is an Edict policy that decides which commands a key may sign.
Writing authorities requires `tkeeper.policies.publish`. Publishing also
requires the [Hub OCI address and pull credentials](deployment.md#authority-registry).

## Write and publish

Open **Authorities → New authority**, choose an intent, and write the policy.
In **Write**, **Ask AI** downloads instructions for the selected intent.
**Simulate** evaluates a draft or a published version. During simulation, Hub
treats external policy checks as passed.

**Publish** creates an immutable release and gives you its OCI reference.
Change the version label before publishing modified rules. Assign the
published version in **Identity Keys**. The
[Edict guide](../src/main/resources/policies/guide.md) covers the policy
language and publication.

For `jwt.claims`, see [JWT issuers](jwt-issuers.md) for the issuer address and
the public verification keys.

For `ssh.certificate`, a CA key signs short-lived OpenSSH user certificates. The
**SSH command** template permits one command on production hosts. In a policy,
always compare `certificate.forceCommand` and `certificate.sourceAddresses`. If
they're `null`, the certificate allows any command and any client address. The
[OpenAPI contract](../openapi.yaml) describes the request under
`SshCertificateArtifact`. Keeper must run an image
[with OpenSSH signing](https://github.com/tkeeper-org/tkeeper/blob/main/docs/pki/ssh.md).

Policies can read `caller.subject` and `caller.issuer`. A simulation uses your
own identity unless the API request sets `caller`.

## Explorer links

The signing preview links transaction IDs and addresses to a block explorer.
Hub picks the explorer by network for Ethereum, Bitcoin, and Stellar. TRON,
Solana, and XRP Ledger transactions have no network field, so map each
authority ID to an explorer:

```properties
hub.explorers.authorities.my-tron-mainnet-policy=tron
```

The configured explorers are `ethereum`, `bitcoin`, `bitcoin-testnet`,
`stellar`, `tron`, `solana`, and `xrp`.
