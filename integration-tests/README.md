# Keeper integration tests

Run functional checks against the Keeper version pinned in `external/tkeeper`.
The tests cover authorization, key operations, approvals, concurrent execution,
the operation journal, and SSE through REST and MCP.

## Start the Keeper fixture

Use JDK 25, Docker, and a Linux or macOS filesystem for the descriptor.
Run from the Hub root to initialize the pinned TKeeper submodule and build
its test image:

```sh
export JAVA_HOME=/path/to/jdk-25
export PATH="$JAVA_HOME/bin:$PATH"
git submodule update --init --recursive
./external/tkeeper/gradlew -p external/tkeeper \
  dockerBuildIntegration --console=plain --no-daemon
```

Start the cluster using the Hub fixture launcher:

```sh
./external/tkeeper/gradlew -p external/tkeeper \
  -I "$PWD/integration/keeper-fixture.gradle" \
  :integration-tests:functional:hubKeeperFixture \
  --console=plain --no-daemon
```

Wait for `KEEPER_FIXTURE_READY` and copy the printed path. Leave the process
running. The launcher creates the descriptor in the system temporary directory
with file permissions `0600`. To use a different path, pass
`-PhubKeeperFixtureDescriptor=/path/to/new-descriptor.json`. The descriptor
contains test credentials. Keep it outside the repository.

## Run the tests

In another terminal, use JDK 25 and set `HUB_KEEPER_FIXTURE` to the printed
path. Run from the Hub root:

```sh
export HUB_KEEPER_FIXTURE=/path/from/KEEPER_FIXTURE_READY
./gradlew :integration-tests:functional:test
```

The task builds Hub and runs the tests each time. It requires a running fixture.
The `keeperIntegrationTest` task invokes the same tests. Select a class with
`--tests '*AuthorizationTest'`.

`KeeperRoutingTest` starts an extra Hub against the same fixture. Its first
Keeper address accepts TCP connections without responding to TLS. The test
checks that another Keeper signs, an explicit approval target stays bound,
and replay through the original Hub returns the saved result.

To run the full project gate with the same fixture:

```sh
./gradlew releaseGate
```

The gate runs backend tests, frontend tests, the protected frontend package build,
Vale, and functional tests. Install the frontend dependencies and run `vale sync`
from the Hub root before running it. The fixture must use the current pinned
Keeper test image.

With the default Colima profile, configure the Docker connection in both
terminals:

```sh
export DOCKER_HOST="unix://$HOME/.colima/default/docker.sock"
export TESTCONTAINERS_DOCKER_SOCKET_OVERRIDE=/var/run/docker.sock
export TESTCONTAINERS_HOST_OVERRIDE=127.0.0.1
```

Stop the fixture process after the tests. Press Enter in its terminal to close
the cluster and remove the descriptor.

