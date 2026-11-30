# Authorities

An authority is an Edict policy that decides which commands a key may sign.
Writing and publishing authorities requires the `tkeeper.policies.publish`
permission and a configured OCI registry. See [deployment](deployment.md#backend).

## Write and publish

Open **Authorities → New authority**, choose an intent, and write the policy.
In **Write**, **Ask AI** downloads instructions for the selected intent.
**Simulate** evaluates a draft or a published version. During simulation, Hub
treats external policy checks as passed.

Publication stores an immutable OCI reference pinned to its digest. Assigning
that reference to a key is a separate operation. The
[Edict guide](../src/main/resources/policies/guide.md) covers the policy
language and publication.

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
