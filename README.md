# TKeeper Hub

TKeeper Hub connects a browser, REST clients, and MCP clients to a TKeeper
cluster. Submit signing requests, collect approvals, and track outcomes in the
operation journal. Use Authorities to author and publish Edict policies.

## Build and run

Use JDK 25 and Docker to build and test the backend. The running backend
requires PostgreSQL 18. The repository pins TKeeper v4.2.0.

```sh
git submodule update --init --recursive
./gradlew :test :quarkusBuild
```

Set the database, Keeper, and OIDC variables below. Start the backend from the
built JAR.

```sh
java -jar build/quarkus-app/quarkus-run.jar
```

The backend listens on port 8080 by default. Build the backend image after
running `quarkusBuild`. Build the frontend image directly from the repository.

```sh
docker build -f src/main/docker/Dockerfile.jvm -t tkeeper-hub .
docker build -f frontend/Dockerfile -t tkeeper-hub-frontend .
```

Both images use Red Hat UBI at runtime. See the [frontend README](frontend/README.md#docker)
for the public origin and backend connection settings.

## Configure Hub

| Variable | Value |
| --- | --- |
| `HUB_DATABASE_URL` | PostgreSQL JDBC URL |
| `HUB_DATABASE_USER`, `HUB_DATABASE_PASSWORD` | Database credentials |
| `HUB_KEEPER_PEER_ORIGINS` | Comma-separated `name=https://peer` or `name:peerId=https://peer` entries |
| `HUB_KEEPER_EXPECTED_THRESHOLD` | Optional threshold for cluster initialization |
| `HUB_KEEPER_COORDINATOR_URL` | Default origin for peer-specific requests without a selector. Can replace the peer list for one Keeper |
| `HUB_OIDC_ISSUER` | SSO issuer URL |
| `HUB_OIDC_CLIENT_ID` | OIDC client ID. Default is `tkeeper-hub` |
| `HUB_OIDC_AUDIENCE` | Access token audience. Default is `tkeeper` |
| `HUB_MCP_ALLOWED_ORIGINS` | Comma-separated browser origins allowed to call MCP |
| `HUB_POLICY_REGISTRY_URL` | Optional HTTPS origin for the OCI registry |
| `HUB_POLICY_REPOSITORY` | OCI repository. Default is `tkeeper/authorities` |
| `HUB_POLICY_REGISTRY_USERNAME`, `HUB_POLICY_REGISTRY_PASSWORD` | Registry credentials, supplied together |
| `HUB_POLICY_TOKEN_ORIGINS`, `HUB_POLICY_DOWNLOAD_ORIGINS` | Allowed external origins for registry tokens and blob downloads |

Hub applies the database schema at startup. Provide the `pg_trgm` extension or
grant the database user permission to install it. Point all Hub replicas at the
same database and use the same Keeper and registry settings.

For a private Keeper certificate authority, configure a PKCS12 trust store with
`hub.keeper.trust-store-path` and `hub.keeper.trust-store-password`. For local
development, use a literal loopback address with the corresponding HTTP setting
`hub.keeper.allow-loopback-http` or `hub.policies.allow-loopback-http`.

For publication, give Hub write access to the OCI repository. Configure Keeper
to allow the registry host and port in `oras.allowed-registries`.

### Initialize a Keeper cluster

```sh
export HUB_KEEPER_PEER_ORIGINS='keeper-a:1=https://keeper-a.example,keeper-b:2=https://keeper-b.example,keeper-c:3=https://keeper-c.example'
export HUB_KEEPER_EXPECTED_THRESHOLD=2
```

In **System**, select **Initialize** for each uninitialized peer. Review the
configured ID and quorum. Enter any missing values before confirming. Save any
recovery shares that Keeper returns.

Use unique peer IDs between 1 and the number of configured peers. Use a
threshold of 1 for one peer, or a threshold from 2 to the total for a cluster.
For REST, `POST /v1/system/initialize?peerId=keeper-b` accepts an empty JSON
object when all initialization values are configured.

## Use REST or MCP

The [OpenAPI contract](openapi.yaml) is also served at `/q/openapi`. Send an SSO
access JWT as a bearer token. Use `describeAuthority` to get the command schema
for an installed authority. MCP uses `/mcp` with the same bearer authentication.
Discover its tools with `tools/list`.

Refresh, rotate, destroy, sign, and compose require an `Idempotency-Key`.
Repeating the same request with the same owner and key returns the existing
operation or its saved result.
Reusing the key for a different request returns `409`.

An operation waiting for approvals returns `202` and an operation ID. Hub
executes new operations after collecting the required approvals while the
mandate and proofs are valid. Saved operations run on the Keeper that issued
the mandate. Use `approvals.keeperId` to select a peer at submission.

Read the outcome with `GET /v1/operations/{operationId}`. With MCP, use `signature_sign` or
`signature_compose`, then `operation_get` for deferred results. Check the journal
before retrying a request with an unknown outcome.

## Work with authorities

Open **Authorities → New authority** to choose an intent and write an Edict
policy. In **Write**, **Ask AI** downloads instructions for the selected intent.
Use **Simulate** to evaluate a draft or published version. Hub assumes that
external policy checks return true during simulation.

Publication creates an immutable OCI reference pinned to its digest.
Assigning that reference to a key is a separate operation. See the
[Edict guide](src/main/resources/policies/guide.md) for authoring and publication.

## Check a change

[CI](.github/workflows/ci.yml) runs backend checks and builds the frontend release
on Linux and macOS.

Use the [Keeper integration test guide](integration-tests/README.md) to run the
full release gate. After changing the pinned Keeper version, regenerate the
[Edict catalogs](frontend/README.md#update-edict) and run the tests with that
version.
