# Security model

Hub has no privileges in Keeper. It has no service account, administrator
token, signing key, or Keeper permission of its own. Each protected call it
sends to Keeper uses one of two credentials, and both belong to the caller:

| Credential | Source | Used for |
| --- | --- | --- |
| Caller's SSO access token | The `Authorization` header of the REST or MCP request | Reads, direct commands, and mandate requests |
| Mandate | Issued by Keeper to the caller for one operation | Running that operation |

Hub calls `/healthz` and `/readyz` without a credential to check whether a
peer is reachable. It also reads the public documents of
[JWT issuers](jwt-issuers.md) without a credential. Keeper decides which keys
have them.

## Caller's rights

Hub validates the token's signature, issuer, and audience, then forwards the
same token to Keeper. Keeper authenticates the caller and applies its roles,
limits, and the policy of the key. An AI agent that connects through MCP can
do exactly what its Keeper identity may do directly.

Hub reads the caller's permissions from `GET /v3/control/me` to show or hide
actions in the web app. The web app uses this list for display only. Keeper makes
the access decision on every call. See [Permissions](permissions.md).

## Mandates

Signing, composition, and key refresh, rotation, and destruction run through
a mandate. Hub asks Keeper for a mandate with the caller's token. Keeper
checks the caller's permission and current policies before issuing it. The
mandate contains signatures from a threshold of peers and binds:

- the operation type, key, permission, and a hash of every operation field;
- the caller and the issuer key that verified the caller's token;
- the coordinating peer, an execution nonce, and an attempt limit;
- a lifetime. Hub requests 14 minutes, and Keeper caps it at
  `keeper.mandate.max-ttl`.

When the policy allows the operation, Hub runs it at once. When the policy
requires approvals, Hub stores the mandate with the operation and collects
them. Approvers sign the operation with a passkey or a registered machine
key. Hub then sends the operation with the mandate only. Keeper checks the
policies and each approval again before running it.

A mandate authorizes that one operation. It can't issue another mandate,
prepare approvals, or write to the approver registry. Hub can't change the
operation without invalidating the mandate. Hub deletes the mandate when the
operation leaves the waiting, ready, or executing state.

## What Hub stores

Hub's database holds operations with their requests, approvals, and results,
policy sources and published versions, and approver invitations. It stores an
invitation token only as its SHA-256 hash. It doesn't store SSO tokens.

Issued JWTs and their signatures aren't part of a saved operation. A token that
needed approval stays in a separate table until the requester takes it or it
expires, for one hour at most. Database backups made in that time contain it.

With an [integration](integrations.md) on, Hub sends the service the operation type,
the key ID, the subject of the requester, the approval deadline, and a link to
the operation. The database keeps the delivery status of each alert.

Secrets of integrations set up in Hub, such as a Slack webhook URL, are
encrypted in the database with AES-256-GCM. The key comes from the deployment and
isn't in the database. The API never returns a saved secret. Anyone with
a Slack webhook URL can post to the channel, including fake approval requests.
They can't approve an operation or read anything from Hub.

A user with `tkeeper.integrations.manage` can send alerts to a Slack channel of
their choice, so grant it only to administrators. It doesn't allow changing
Keeper peers, sign-in, or any other trust setting. Those stay in the deployment.

The OCI pull credentials let Keeper peers read published policies from Hub.
They don't grant access to Keeper.

## Trust boundaries

Hub sees the caller's bearer token for the duration of each request, as any
API gateway does. A compromised Hub could use a token it receives until the
token expires, within that caller's Keeper permissions. It could also delay
or drop operations.

A compromised Hub can't:

- act beyond the permissions of a caller who sent it a token;
- create approvals, because Keeper verifies each one against the registered
  key of its approver;
- change an approved operation or run it after its mandate expires;
- make Keeper accept a policy version other than the digest the key refers
  to.

Services that read [JWT verification keys](jwt-issuers.md#trust-and-hosting) from
Hub are an exception. They trust Hub for the key itself, so a compromised Hub
can make them accept forged tokens. Host those documents separately when that
matters.

Issue short-lived access tokens and scope agent identities in Keeper to the
keys and operations they need.

## Connections to Keeper

With `publicTls.mode: self`, Hub accepts a peer only when it presents the
public key pinned in the [cluster manifest](cluster-manifest.md#peer-identity).
With `publicTls.mode: secret`, Hub verifies the certificate chain, issuer, and host
name. Hub uses plain HTTP to Keeper only for a loopback address and only with
`HUB_KEEPER_ALLOW_LOOPBACK_HTTP=true`.
