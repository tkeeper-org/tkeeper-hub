# Deploy Hub

Hub has a backend and a frontend. The backend connects to Keeper and keeps
operations in PostgreSQL. The frontend serves the web app. Build both images
from the repository root.

```sh
./gradlew :quarkusBuild
docker build -f src/main/docker/Dockerfile.jvm -t tkeeper-hub .
docker build -f frontend/Dockerfile -t tkeeper-hub-frontend .
```

## Backend

The backend needs PostgreSQL 18 with the `pg_trgm` extension, or a database
user allowed to install it. Hub applies its schema at startup. It listens on
port 8080.

| Variable | Value |
| --- | --- |
| `HUB_DATABASE_URL` | PostgreSQL JDBC URL |
| `HUB_DATABASE_USER`, `HUB_DATABASE_PASSWORD` | Database credentials |
| `HUB_CLUSTER_MANIFEST` | Path of the [cluster manifest](cluster-manifest.md) |
| `HUB_KEEPER_COORDINATOR_URL` | Origin of one Keeper, used instead of a manifest for development |
| `HUB_OIDC_ISSUER` | SSO issuer URL |
| `HUB_OIDC_CLIENT_ID` | OIDC client ID. Default is `tkeeper-hub` |
| `HUB_OIDC_AUDIENCE` | Access token audience. Default is `tkeeper` |
| `HUB_MCP_ALLOWED_ORIGINS` | Comma-separated browser origins allowed to call MCP |
| `HUB_KEEPER_TRUST_STORE_PATH`, `HUB_KEEPER_TRUST_STORE_PASSWORD` | PKCS12 trust store for peers with `publicTls.mode: secret` |
| `HUB_POLICY_REGISTRY_URL` | HTTPS origin of the OCI registry for authorities |
| `HUB_POLICY_REPOSITORY` | OCI repository. Default is `tkeeper/authorities` |
| `HUB_POLICY_REGISTRY_USERNAME`, `HUB_POLICY_REGISTRY_PASSWORD` | Registry credentials, set together |
| `HUB_POLICY_TOKEN_ORIGINS`, `HUB_POLICY_DOWNLOAD_ORIGINS` | External origins the registry uses for tokens and blob downloads |

Hub accepts a peer only when it presents the key that the cluster manifest
pins. See [peer identity](cluster-manifest.md#peer-identity).

To publish authorities, give Hub write access to the OCI repository and allow
the registry host and port in Keeper `oras.allowed-registries`.

For local development against a Keeper or registry on a literal loopback
address over HTTP, set `HUB_KEEPER_ALLOW_LOOPBACK_HTTP=true` or
`HUB_POLICIES_ALLOW_LOOPBACK_HTTP=true`.

## Replicas and load balancing

Run as many backend replicas as you need. Point all of them at the same
database and give them the same manifest, SSO, and registry settings. Hub keeps
operations, approvals, and invitations in the database, so any replica can
serve any request and a restart loses nothing. A saved operation runs once,
even when several replicas pick it up.

The load balancer doesn't need sticky routing. Configure it to:

- forward the `Authorization`, `Origin`, `Idempotency-Key`, `Last-Event-ID`,
  `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`, and `Accept` headers unchanged;
- stream `text/event-stream` responses from `/v1/operations/{operationId}/events`
  without buffering, with a read timeout longer than 30 seconds.

An event stream closes after 30 seconds. The client reconnects with
`Last-Event-ID` and continues from the last event, on any replica. See the
[MCP guide](mcp.md) for the MCP endpoint.

## Frontend

Run the frontend image behind an HTTPS reverse proxy.

```sh
docker run -d --name tkeeper-hub-frontend --restart unless-stopped \
  --read-only \
  -p 127.0.0.1:4173:4173 \
  -e PUBLIC_ORIGIN=https://hub.example \
  -e HUB_BACKEND_URL=https://hub-api.example \
  -e HUB_OIDC_ISSUER=https://sso.example/realms/tkeeper \
  tkeeper-hub-frontend
```

| Variable | Value |
| --- | --- |
| `PUBLIC_ORIGIN` | Public URL of the web app |
| `HUB_BACKEND_URL` | Backend URL. Use `http://127.0.0.1:8080` when both containers share a network namespace |
| `HUB_OIDC_ISSUER` | SSO issuer URL, the same as the backend's |
| `NODE_EXTRA_CA_CERTS` | Path of a mounted CA certificate for a backend behind a private CA |

Forward requests to port 4173 with the public `Host` header. Don't cache
authenticated responses or log credentials and request bodies.

## SSO client

Register an OIDC public client with Authorization Code and PKCE S256. Allow the
exact frontend origin and these redirects:

- sign-in: `/auth/callback` and `/auth/popup`;
- sign-out: `/auth/signed-out`.

Access tokens must include the audience from `HUB_OIDC_AUDIENCE`. Keeper must
trust the same issuer, because Hub forwards each user's token to Keeper. See
[permissions](permissions.md).

Passkeys for approvals need HTTPS, or `localhost` during development.
