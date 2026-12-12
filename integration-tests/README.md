# Keeper integration tests

The functional tests run Hub against a real Keeper v5 cluster built from the
[pinned submodule](../README.md#keeper-v5-source). They cover key
operations, authorization, approvals, concurrent execution, and the operation
journal through REST and MCP.

## Run the release gate

Use JDK 25 and Docker. Install the frontend dependencies, then run from the Hub
root.

```sh
git submodule update --init --recursive
./gradlew releaseGate
```

The gate covers the backend checks, the frontend tests and package, and the
functional tests. For the functional tests it:

1. builds the Keeper v5 test image `exploit/tkeeper:dev`;
2. starts a three-peer Keeper fixture and waits for `KEEPER_FIXTURE_READY`;
3. runs the tests against it;
4. stops the fixture and removes its containers, also when tests fail.

To run only the functional tests, use `./gradlew :integration-tests:functional:test`.
Select a class with `--tests '*AuthorizationTest'`.

The first run compiles Keeper and builds its image, which takes several
minutes. Fixture output goes to
`integration-tests/functional/build/keeper-fixture/`. The `exploit/tkeeper:dev`
tag is shared with other local Keeper setups and points at the version built
by the last run.

## Docker runtime

Testcontainers reads `DOCKER_HOST` but ignores `docker context`. The build reads
the active context endpoint with `docker context inspect` and passes it to the
tests and to the processes that need Docker. Colima, Docker Desktop, OrbStack,
Rancher Desktop, Docker on Linux and a remote daemon work without extra
settings. Select another runtime with `docker context use <name>`.

An explicit `DOCKER_HOST` takes precedence over the context. For a local
socket outside `/var/run/docker.sock`, as with Colima, the build also sets
`TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/var/run/docker.sock` and
`TESTCONTAINERS_HOST_OVERRIDE=127.0.0.1`. Values you set yourself are kept.
Without the `docker` command, Testcontainers uses its own discovery.

## Reuse a running fixture

To run tests repeatedly without restarting Keeper, start the fixture in one
terminal:

```sh
keeper_dir="$PWD/external/tkeeper"
"$keeper_dir/gradlew" -p "$keeper_dir" dockerBuildIntegration --console=plain --no-daemon
"$keeper_dir/gradlew" -p "$keeper_dir" \
  -I "$PWD/integration/keeper-fixture.gradle" \
  :integration-tests:functional:hubKeeperFixture \
  --console=plain --no-daemon
```

Wait for `KEEPER_FIXTURE_READY` and copy the printed path. The descriptor
contains test credentials, has permissions `0600` and stays outside the
repository. In another terminal, point the tests at it:

```sh
export HUB_KEEPER_FIXTURE=/path/from/KEEPER_FIXTURE_READY
./gradlew :integration-tests:functional:test
```

With `HUB_KEEPER_FIXTURE` set, the build neither builds the image nor starts
or stops a fixture. Press Enter in the fixture terminal to stop it and remove
the descriptor.

`KeeperRoutingTest` starts an extra Hub against the same fixture. Its first
Keeper address accepts TCP connections without responding to TLS. The test
checks that another Keeper signs, an explicit approval target stays bound,
and replay through the original Hub returns the saved result.

## Troubleshooting

| Symptom | Cause | Check |
| --- | --- | --- |
| `Docker daemon is not reachable` | The runtime of the active context is stopped | `docker context ls`, then start that runtime |
| `Keeper fixture image build failed` | Keeper compilation or `docker build` failed | `build/keeper-fixture/image.log` |
| `Keeper fixture stopped before it was ready` | The fixture couldn't start its containers | `build/keeper-fixture/fixture.log` |
