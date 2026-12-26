# TKeeper Hub

TKeeper Hub is the operations workspace for a TKeeper v5 cluster. AI agents
and services request signatures and key operations through MCP and REST.
People review and approve those operations, then follow each one to its
result. Operators set up the cluster, and Keeper pulls signing policies from
the Hub OCI registry.

Hub has no Keeper privileges of its own. It sends every Keeper call with the
caller's credential, so Keeper enforces the same permissions and policies as
for a direct call.

## What Hub does

**MCP for AI agents.** Agents connect to `/mcp` with their own SSO token. An
agent finds the keys it may use and the command schema of each key's policy,
then requests signatures. When a policy requires approval, the agent gets an
operation ID and reads the result after people approve. See [MCP endpoint](docs/mcp.md).

**Human approval.** Approvers see pending operations in the web app, review
the decoded transaction or payment intent, and approve with a passkey. Hub
collects the approvals and runs the operation once the policy is satisfied.
Machine approvers submit signed proofs through REST or MCP. See
[Operations](docs/operations.md).

**Operation journal.** Every request becomes a durable operation with its
state, approvals, and result. Follow it in the web app, poll it, or stream
its events. Idempotency keys make retries safe, and Hub never retries a
request with an unknown outcome on its own.

**Cluster setup.** A [cluster manifest](docs/cluster-manifest.md) describes the
peers, quorum, seal, and peer identities. Hub pins each peer's key and flags
peers whose settings differ from the manifest. It
[initializes the cluster](docs/cluster-initialization.md) with unseal shares
encrypted to custodians' PGP keys.

**Policy registry.** Write Edict policies in the browser, simulate them, and
publish immutable versions. Hub serves each version as an OCI artifact, and
Keeper peers pull it by digest. See [Authorities](docs/authorities.md).

## Security model

- **Zero standing privileges.** Hub has no service account, administrator
  token, or Keeper permissions. Keeper authorizes every call it receives from Hub.
- **Caller's rights.** Hub forwards the caller's own SSO token to Keeper.
  Through Hub, an agent can do what its Keeper permissions and policies allow
  for a direct call. Hub can't extend them.
- **Mandates.** For signing and key lifecycle operations, Keeper issues a
  mandate under the caller's permission. The mandate binds that one
  operation, its caller, a short lifetime, and an attempt limit. Hub runs the
  operation, after any required approvals, with that mandate alone. Keeper
  checks the policies and every approval again before execution.

See [Security model](docs/security.md) for the full trust boundaries.

## Documentation

| Task | Guide |
| --- | --- |
| Understand what Hub can and can't do with Keeper | [Security model](docs/security.md) |
| Deploy the backend and frontend with SSO and a load balancer | [Deploy Hub](docs/deployment.md) |
| Describe Keeper peers, quorum, seal, and peer identities | [Cluster manifest](docs/cluster-manifest.md) |
| Initialize peers and hand out unseal shares | [Initialize a Keeper cluster](docs/cluster-initialization.md) |
| Grant access to Hub actions | [Permissions](docs/permissions.md) |
| Sign, approve, and read results through REST or MCP | [Operations](docs/operations.md) |
| Connect an AI agent | [MCP endpoint](docs/mcp.md) |
| Post approval requests to a Slack channel | [Slack notifications](docs/slack.md) |
| Write and publish Edict policies | [Authorities](docs/authorities.md) |
| Issue JWTs and publish their verification keys | [JWT issuers](docs/jwt-issuers.md) |
| Call the REST API | [OpenAPI contract](openapi.yaml) |

## Development

Use JDK 25 and Docker for the backend. The frontend requires Node.js 22.18+
or 24.x.

```sh
git submodule update --init --recursive
./gradlew :test :quarkusBuild
java -jar build/quarkus-app/quarkus-run.jar
```

Set the backend variables from [Deploy Hub](docs/deployment.md#backend) first.
The [frontend README](frontend/README.md) covers the web app build, checks, and
dependency updates.

[CI](.github/workflows/ci.yml) runs the backend checks and builds the frontend
on Linux. The [integration test guide](integration-tests/README.md)
runs the full release gate against a Keeper cluster.

### Keeper source

The `external/tkeeper` submodule pins the Keeper commit Hub is built and
tested against. Hub generates Edict and builds the integration test cluster
from it. Hub calls Keeper through `/v3`, `/healthz`, and `/readyz`.

After moving the submodule, [sync Edict](frontend/README.md#update-edict) and
run `./gradlew releaseGate`.

## License

See [LICENSE.md](LICENSE.md).
