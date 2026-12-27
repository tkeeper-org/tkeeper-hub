# Deploy Hub

Deploy Hub with a Keeper v5 cluster. Use the same Hub version for both images.
For a release candidate, use the full image tag, including the `-rc.N` suffix.
The `io.tkeeper.keeper.revision` label on published images identifies the
Keeper commit pinned by Hub.

Build the backend and frontend images from the repository root.

```sh
git submodule update --init --recursive
./gradlew :quarkusBuild
docker build -f src/main/docker/Dockerfile.jvm -t tkeeper-hub .
docker build -f frontend/Dockerfile -t tkeeper-hub-frontend .
```

## Backend

The backend needs PostgreSQL 18 with the `pg_trgm` extension, or a database
user allowed to install it. Hub applies its schema at startup. It listens on
`127.0.0.1:8080` over HTTP for the frontend in the same pod. Set both PEM
paths to enable HTTPS on port 8443 for REST, MCP, and OCI clients.

| Variable | Value |
| --- | --- |
| `HUB_DATABASE_URL` | PostgreSQL JDBC URL |
| `HUB_DATABASE_USER`, `HUB_DATABASE_PASSWORD` | Database credentials |
| `HUB_CLUSTER_MANIFEST` | Path of the [cluster manifest](cluster-manifest.md) |
| `HUB_KEEPER_COORDINATOR_URL` | Origin of one Keeper, used instead of a manifest for development |
| `HUB_TLS_CERT_FILE`, `HUB_TLS_KEY_FILE` | PEM certificate chain and unencrypted private key for HTTPS |
| `HUB_TRUST_CA_FILE` | Optional PEM bundle of additional trusted CAs for OIDC and Keeper peers in `secret` mode |
| `HUB_OIDC_ISSUER` | Base URL used to fetch OIDC discovery metadata. This can be an internal URL |
| `HUB_OIDC_TOKEN_ISSUER` | Public issuer. Must match the access token's `iss` claim. Defaults to the discovered issuer |
| `HUB_OIDC_SUBJECT_PREFIX` | Optional prefix for subjects from the primary issuer. Match Keeper's `subject-prefix` |
| `HUB_OIDC_CLIENT_ID` | OIDC client ID. Default is `tkeeper-hub` |
| `HUB_OIDC_AUDIENCE` | Access token audience. Default is `tkeeper` |
| `HUB_MCP_ALLOWED_ORIGINS` | Comma-separated browser origins allowed to call MCP |
| `HUB_OCI_ORIGIN` | Hub HTTPS origin for authority references, reachable from every Keeper peer |
| `HUB_OCI_REPOSITORY` | Authority repository. Default is `tkeeper/authorities` |
| `HUB_OCI_PULL_USERNAME`, `HUB_OCI_PULL_PASSWORD` | Service credentials for OCI reads. Required with `HUB_OCI_ORIGIN` |
| `HUB_PUBLIC_ORIGIN` | Public origin of the web app for links in alerts. See [Integrations](integrations.md) |
| `HUB_SECRETS_KEY_FILE` | Path of a file with the key that encrypts [integration secrets](integrations.md#prepare-the-deployment) saved in Hub |
| `HUB_SLACK_WEBHOOK_URL_FILE` | Optional path of a file with the Slack webhook URL, used [instead of the settings in Hub](integrations.md#set-up-in-the-deployment) |

Hub uses the default JVM CAs and the optional `HUB_TRUST_CA_FILE` bundle to
verify certificates and hostnames on outbound HTTPS connections to OIDC
providers and Keeper peers in `publicTls.mode: secret`. Hub reads the bundle
at startup. Restart the backend to apply changes to the bundle.

In `self` mode, Hub checks the peer's key against the manifest. See
[peer identity](cluster-manifest.md#peer-identity).

For HTTP connections to a local Keeper, set `HUB_KEEPER_ALLOW_LOOPBACK_HTTP=true`.

For PostgreSQL TLS, configure the [JDBC URL](https://jdbc.postgresql.org/documentation/ssl/).
To verify the database certificate and hostname against a private CA, use
`jdbc:postgresql://db.example:5432/hub?sslmode=verify-full&sslrootcert=/run/db/ca.pem`.

### Certificate rotation

The backend and frontend reread their certificate and key every 30 seconds.
Mount the directory containing both PEM files. For Kubernetes Secrets, mount
the Secret volume without `subPath` so Kubernetes can update the mounted files.
Update the pair together. If the new files are unreadable or the key and
certificate don't match, the listener logs the reload error and serves the
previous certificate.

## Authority registry

Set `HUB_OCI_ORIGIN` and both pull credentials to enable publishing in Hub.
Serve `/v2/` on that origin over HTTPS. Published references include its
host and port, so existing keys still use that address after a domain change.
If a proxy serves the registry, forward `Authorization`, `Accept`, `Range`,
and `If-Range` to Hub.

On each Keeper peer, add the Hub host and port to `oras.allowed-registries`.
Set `oras.username` and `oras.password` to the Hub pull credentials. The
peer must trust the TLS certificate for the OCI origin. For local HTTP
testing with a loopback origin, set `HUB_OCI_ALLOW_LOOPBACK_HTTP=true`.

See [Authorities](authorities.md#write-and-publish) for publishing and the
[OCI API](../openapi.yaml) for pulling artifacts.

For a `401` under `/v2/` check the pull credentials. Verify the proxy forwards
`Authorization`. A `404` means Hub could not find the repository or digest.
When Keeper rejects the registry before connecting, check its
`oras.allowed-registries` entry for the exact host and port.

## Replicas and load balancing

Run as many backend replicas as you need. Point all of them at the same
database and give them the same manifest, SSO, and registry settings. Any replica
can serve published artifacts, operations, approvals, and invitations from the
shared database.

- Forward the `Authorization`, `Origin`, `Idempotency-Key`, `Last-Event-ID`,
  `MCP-Protocol-Version`, `Mcp-Method`, `Mcp-Name`, and `Accept` headers unchanged.
- Stream `text/event-stream` responses from `/v1/operations/{operationId}/events`
  without buffering, with a read timeout longer than 30 seconds.

An event stream closes after 30 seconds. The client reconnects with
`Last-Event-ID` and continues from the last event, on any replica. See the
[MCP guide](mcp.md) for the MCP endpoint.

## Frontend

The frontend serves HTTPS on port 4173 by default. In the same pod, it uses
`http://127.0.0.1:8080` for backend requests. The following example uses a
backend at a separate HTTPS origin.

```sh
docker run -d --name tkeeper-hub-frontend --restart unless-stopped \
  --read-only \
  -p 4173:4173 \
  --mount type=bind,src=/etc/tkeeper/frontend-tls,dst=/run/tls,readonly \
  -e HUB_TLS_CERT_FILE=/run/tls/tls.crt \
  -e HUB_TLS_KEY_FILE=/run/tls/tls.key \
  -e PUBLIC_ORIGIN=https://hub.example \
  -e HUB_BACKEND_URL=https://hub-api.example \
  -e HUB_OIDC_TOKEN_ISSUER=https://sso.example/realms/tkeeper \
  tkeeper-hub-frontend
```

| Variable | Value |
| --- | --- |
| `PUBLIC_ORIGIN` | Public URL of the web app |
| `PORT` | HTTPS port. Defaults to `4173` |
| `HUB_TLS_CERT_FILE`, `HUB_TLS_KEY_FILE` | Frontend PEM certificate chain and unencrypted private key |
| `HUB_FRONTEND_EVALUATION_PORT` | HTTP port on `127.0.0.1` for evaluation. Defaults to `4174` with TLS and to `PORT` for a local run without TLS |
| `HUB_BACKEND_URL` | Backend origin. Defaults to `http://127.0.0.1:8080` |
| `HUB_OIDC_TOKEN_ISSUER` | Public SSO issuer URL for browser requests. Falls back to `HUB_OIDC_ISSUER` |
| `NODE_EXTRA_CA_CERTS` | Path of a mounted CA certificate for a backend behind a private CA |

If you use a reverse proxy, forward HTTPS requests to port 4173 with the
public `Host` header. Don't cache authenticated responses or log credentials
and request bodies. For local evaluation without PEM files, set
`HUB_FRONTEND_BIND=127.0.0.1`.

## SSO client

Register an OIDC public client with Authorization Code and PKCE S256. Allow
the exact frontend origin and these redirect paths.

- Sign-in uses `/auth/callback` and `/auth/popup`.
- Sign-out uses `/auth/signed-out`.

Access tokens from the primary issuer must include the audience from
`HUB_OIDC_AUDIENCE`. Configure Keeper to accept tokens from that issuer.

If Hub fetches discovery from an internal address, configure the provider to
advertise the public issuer and browser endpoints. Serve the token and JWKS
endpoints on the public issuer's origin. Hub fetches the advertised JWKS URL.

Passkeys for approvals need HTTPS, or `localhost` during development.

### Additional issuers

The web app signs in with the primary issuer. REST and MCP also accept
bearer JWTs from the issuers configured in `config/application.properties`.
Set `HUB_OIDC_TOKEN_ISSUER` explicitly when you add another issuer.

```properties
hub.oidc.issuers[0].issuer=https://idp.partner.example/realm
hub.oidc.issuers[0].auth-server-url=https://idp.partner.example/realm
hub.oidc.issuers[0].audience=tkeeper-partner
hub.oidc.issuers[0].subject-prefix=partner:
hub.oidc.issuers[0].required-claims.workload=partner-api
```

Give each issuer a unique `issuer` and configure the same audience and
subject prefix in Keeper. Set `required-claims` when the issuer must
include additional claims. For a provider with JWKS and no discovery,
set `jwks-path` to an HTTPS URL or a path relative to `auth-server-url`.
Hub verifies signatures with the selected issuer's keys and uses
`HUB_TRUST_CA_FILE` for private CAs.

At most one issuer may omit `subject-prefix`. Each prefix must be unique.
A prefix cannot start with another issuer's prefix. Hub rejects an
unprefixed subject that starts with a configured prefix. Changing a
prefix changes the subject used to find existing operations and invitations.

Set the permission ceiling for each partner in Keeper. See
[Permissions](permissions.md).
