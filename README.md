# TKeeper Hub

TKeeper Hub connects a browser, REST clients, and MCP clients to a TKeeper v5
cluster. Submit signing requests, collect approvals, and track outcomes in the
operation journal. Use Authorities to author and publish Edict policies.

## Documentation

| Task | Guide |
| --- | --- |
| Deploy the backend and frontend with SSO and a load balancer | [Deploy Hub](docs/deployment.md) |
| Describe Keeper peers, quorum, seal, and peer identities | [Cluster manifest](docs/cluster-manifest.md) |
| Initialize peers and hand out unseal shares | [Initialize a Keeper cluster](docs/cluster-initialization.md) |
| Grant access to Hub actions | [Permissions](docs/permissions.md) |
| Sign, approve, and read results through REST or MCP | [Operations](docs/operations.md) |
| Connect an MCP client | [MCP endpoint](docs/mcp.md) |
| Write and publish Edict policies | [Authorities](docs/authorities.md) |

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
on Linux and macOS. The [integration test guide](integration-tests/README.md)
runs the full release gate against a Keeper cluster.

### Keeper v5 source

Hub builds Edict and the integration test cluster from the
`external/tkeeper` submodule. It uses [Keeper 5.0.0](https://github.com/tkeeper-org/tkeeper/commit/67f9749ca322184c7f33dc26bbf11bc22ba6ffb6).
Hub clients use `/v1`. Hub calls Keeper through `/v3`, `/healthz` and `/readyz`.

After updating the submodule, [sync Edict](frontend/README.md#update-edict)
and run `./gradlew releaseGate`. To publish Hub, set `keeperReleaseTag` in
`gradle.properties` to a published v5 tag pointing to the pinned commit.
