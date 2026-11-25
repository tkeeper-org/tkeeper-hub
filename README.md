# TKeeper Hub

Request attested actions through the web interface, REST API, or MCP. Hub collects
approvals and sends authorized signing requests to TKeeper. The journal records
their outcomes. Hub also provides Edict policy publishing, key operations,
inventory, and maintenance.

## Build and run

The backend requires JDK 25 and PostgreSQL 18. Docker is required for database
code generation and database tests. The [frontend](frontend/README.md) requires
Node.js 22.18+ or 24.x.

Initialize the TKeeper submodule:

```sh
git submodule update --init --recursive
```

Build the backend:

```sh
export JAVA_HOME=/path/to/jdk-25
export PATH="$JAVA_HOME/bin:$PATH"
./gradlew :test :quarkusBuild
```

Set the database, Keeper, and OIDC variables listed below, then start Hub:

```sh
java -jar build/quarkus-app/quarkus-run.jar
```

To build the backend container image:

```sh
docker build -f src/main/docker/Dockerfile.jvm .
```

## Configuration

| Variable | Purpose |
| --- | --- |
| `HUB_DATABASE_URL` | PostgreSQL JDBC URL |
| `HUB_DATABASE_USER`, `HUB_DATABASE_PASSWORD` | Database credentials |
| `HUB_KEEPER_PEER_ORIGINS` | Comma-separated `name=https://peer` or `name:peerId=https://peer` entries |
| `HUB_KEEPER_COORDINATOR_URL` | Legacy default. Use it alone for one Keeper, or set it to a listed origin for peer-specific requests without a selector |
| `HUB_KEEPER_EXPECTED_THRESHOLD` | Optional quorum threshold for initialization |
| `HUB_OIDC_ISSUER` | SSO issuer URL |
| `HUB_OIDC_CLIENT_ID` | Client ID, default `tkeeper-hub` |
| `HUB_OIDC_AUDIENCE` | Access token audience, default `tkeeper` |
| `HUB_MCP_ALLOWED_ORIGINS` | Allowed MCP browser origins, separated by commas |
| `HUB_POLICY_REGISTRY_URL` | Optional HTTPS origin for the OCI registry |
| `HUB_POLICY_REPOSITORY` | OCI repository, default `tkeeper/authorities` |
| `HUB_POLICY_REGISTRY_USERNAME`, `HUB_POLICY_REGISTRY_PASSWORD` | Registry credentials, supplied together |
| `HUB_POLICY_TOKEN_ORIGINS`, `HUB_POLICY_DOWNLOAD_ORIGINS` | Allowed external origins for registry tokens and blob downloads |

For a private Keeper certificate authority, set `hub.keeper.trust-store-path`
and `hub.keeper.trust-store-password` for a PKCS12 trust store.
Local HTTP requires a literal loopback address
and `hub.keeper.allow-loopback-http=true`. The registry has the equivalent
`hub.policies.allow-loopback-http` setting.

Point Hub and Keeper at the same registry origin. Allow its host and port in
Keeper's `oras.allowed-registries` and grant Hub push access to the configured
repository. Zot creates the repository on the first successful publication.

Point all Hub replicas at the same database and configure matching Keeper and
registry settings. Allow the database account to apply migrations at startup.
PostgreSQL must provide the `pg_trgm`
extension, or the migration account must have permission to install it.

Restrict access to the database and backups. Keep JWTs, private key imports,
unseal shares, and approval proofs out of logs.

### Initialize a Keeper cluster

```sh
export HUB_KEEPER_PEER_ORIGINS=keeper-a:1=https://keeper-a.example,keeper-b:2=https://keeper-b.example,keeper-c:3=https://keeper-c.example
export HUB_KEEPER_EXPECTED_THRESHOLD=2
```

In **System**, choose **Initialize** for each uninitialized peer, review its
ID and quorum, then confirm. If Keeper issues recovery shares, save them
before returning to the peer.

The numeric peer ID is optional. If any peer ID or the expected threshold is
set, Hub uses the number of configured origins as the total. Each assigned ID
must be unique and between 1 and the total. For one peer, set the threshold
to 1. For a cluster, use a value from 2 to the total. Hub checks these settings
at startup. Enter any missing peer ID or threshold in the initialization form.

`POST /v1/system/initialize?peerId=keeper-b` accepts `{}` when all values are
configured. Use the peer name in the query and the numeric ID in the JSON
body if the ID needs to be supplied. Hub rejects values that differ from the
deployment settings. Initialized peers continue to show their live settings.

List peers from the same Keeper cluster. Hub routes cluster requests to a ready
Keeper. Keeper still enforces its quorum and operation permissions.
For commands tied to a peer,
such as sealing or verifying a peer's audit records, supply its name as
`peerId`. Without a selector, those commands use the configured default or
the first listed peer. Preserve the previous default when upgrading a deployment
that already has passkey invitations.

## REST API and MCP

Use [openapi.yaml](openapi.yaml) or `/q/openapi` to generate an SDK. Discover
command schemas for installed authorities through `describeAuthority`.

Use the Hub origin as the SDK base URL. Send an SSO access JWT in
`Authorization: Bearer <token>`. The token must have the configured issuer and
audience. Browser clients read OIDC settings from the public `/auth/config`
endpoint.

MCP is available at `/mcp` with the same bearer authentication. Read the tool
catalog with `tools/list`, following `nextCursor` until all tools are received.

Clients must handle Keeper responses, empty `204` responses, and `202` responses
containing an `OperationView`. Read SSE streams separately from JSON responses.
Pass registry metadata filters as query parameters such as `metadata.team=ops`.
HTTP request bodies are limited to 12 MiB. Native command JSON is limited to 10 MiB.

In Authorities, choose Drafts in the Library status filter to see saved revisions
with unpublished changes. The REST equivalent is `GET /v1/policies?state=DRAFT`.

Use `POST /v1/intents/preview` to decode supported unsigned transactions,
certificates, and AP2 or Mastercard Verifiable Intent mandates. The endpoint
requires access to the key inventory and uses the authority attached to the
active key. Payment previews cover checkout, payment authorization, and
delegation. Keeper checks the checkout signature when required by the
authority and evaluates the policy during signing.

[Authority simulation](docs/policy-simulation.md) evaluates draft scenarios without saving an authority.

### Operations and approvals

The Operations journal in Overview groups entries by the requested intent and
offers filters for the signing modules installed on Keeper. The EVM filter covers
transactions, permits, authorizations, and code delegations. Share renewal and
rotation show added, updated, and removed authorities when Hub could read the
active key at submission. For an updated authority, compare the rules or source
from both pinned versions side by side. Later key changes cannot rewrite that
view of the request.

Refresh, rotate, destroy, sign, and compose require an `Idempotency-Key`
of at most 128 characters. It must contain a character other than whitespace.
Repeating the same owner, action, and request body
returns the saved result. Reusing the key for another request returns `409`.
Hub chooses a ready Keeper when it requests a mandate. An explicit
`approvals.keeperId` selects that Keeper. Each saved mandate and its approval
proofs are valid at the issuing Keeper. If that peer goes offline before
automatic execution, Hub waits for it while the mandate and approvals are
still valid. Hub does not resend operations with an unknown execution outcome.
An operation waiting for approvals returns `202` with an `OperationView`.
For new requests with `automaticExecution: true`, Hub starts the action as soon
as all required approvals are collected, provided the mandate and approvals are
still valid. Keeper verifies the proofs. The requester can read the result at
`GET /v1/operations/{operationId}` once the operation reaches `SUCCEEDED`.

With MCP, request an attestation with `signature_sign` or `signature_compose`.
For deferred replies, use the returned `operationId` with `operation_get` to
read the outcome. To collect detached machine approvals for your request, use
`operation_approval_context` and `operation_submit_approval`.

The requester can cancel while the operation is pending. The owner-only
`/execute` endpoint remains available for clients submitting a complete batch
of native proofs and for operations created before automatic execution.
Check the operation state before retrying a request with an unknown transport
outcome. Hub keeps the request, result and approval receipts for audit and replay.
It deletes the saved mandate and approval proofs when the operation ends.
Keeper controls the lifetime of issued mandates, including after cancellation in Hub.

Resume SSE with the last received version in `Last-Event-ID`. Connections last
at most 30 seconds and end when the bearer token expires. Reconnect using the
saved version. Hub dates use RFC 3339 UTC strings. WebAuthn JSON `expiresAt`
uses Unix milliseconds, while `X-EXPIRES-AT` uses Unix seconds. Reading or
preparing an operation again doesn't extend its approval deadline.
An unknown `approvalExpiresAt` remains `null`. Concurrent preparation requests
return the same saved WebAuthn binding.

People enroll passkeys through administrator invitations. Machine approvers use
`SIGNATURE` credentials. The `tkeeper.operations.read.all` permission allows
journal access without granting execution or approval rights over other owners'
operations. The `tkeeper.policies.publish` permission allows policy authoring
and publication. Assigning a policy to a key requires a separate Keeper permission.
Refresh and rotate replace the key policy. Omitting it removes the previous policy.

## Update TKeeper

The `external/tkeeper` submodule is pinned to TKeeper v4.2.0.
To select another release, fetch its tag and switch the submodule to it:

```sh
git -C external/tkeeper fetch --tags
git -C external/tkeeper switch --detach v4.2.0
```

Regenerate the [Edict catalogs](frontend/README.md#update-edict), run the Hub
checks, and run the [integration tests](integration-tests/README.md) with that
Keeper version. Include the submodule reference and generated files in the Hub
commit.
