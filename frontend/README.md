# TKeeper Hub frontend

## Docker

Build the image from the repository root with Docker BuildKit.

```sh
docker build -f frontend/Dockerfile -t tkeeper-hub-frontend .
```

The image runs the verified frontend package on Red Hat UBI with Node.js 24.
Run it behind an HTTPS reverse proxy. Use the public URL for `PUBLIC_ORIGIN`
and the HTTPS backend URL for `HUB_BACKEND_URL`.

```sh
docker run -d --name tkeeper-hub-frontend --restart unless-stopped \
  --read-only \
  -p 127.0.0.1:4173:4173 \
  -e PUBLIC_ORIGIN=https://hub.example \
  -e HUB_BACKEND_URL=https://hub-api.example \
  -e HUB_OIDC_ISSUER=https://sso.example/realms/tkeeper \
  tkeeper-hub-frontend
```

Forward requests to port 4173 with the public `Host` header. When both containers
share a network namespace, you can use `http://127.0.0.1:8080` for the backend URL.
For an HTTPS backend with a private CA, mount its certificate and set
`NODE_EXTRA_CA_CERTS` to the mounted path.

## Local build and run

Use Node.js 22.18+ or 24.x. Production builds target arm64 and x64 and require
Chrome or Chromium. On macOS they use `sandbox-exec`. On Linux they use
`bubblewrap` (`bwrap`) and require unprivileged user namespaces. Set `CHROME_BIN`
if the browser is installed outside its usual locations.

Run these commands from `frontend`:

```sh
node config/check-dependencies.mjs
npm ci --ignore-scripts
npm run build
HUB_BACKEND_URL=http://127.0.0.1:8080 \
HUB_OIDC_ISSUER=https://sso.example/realms/tkeeper npm start
```

Open `http://localhost:4173`. For development, set the same variables when
running `npm run dev` and open `http://localhost:5173`.

## Authentication and deployment

Register an OIDC public client with Authorization Code and PKCE S256. Configure
the exact frontend origin and these callback paths:

- Sign-in redirects: `/auth/callback` and `/auth/popup`.
- Sign-out redirect: `/auth/signed-out`.

The issuer must match Hub `/auth/config`.

Forward bearer headers and stream `/v1/*/events` through the reverse proxy.
Avoid caching authenticated responses or logging credentials and request bodies.

Invitation links use `/invite#<token>`. The recipient signs in and enrolls a
passkey. WebAuthn requires localhost or HTTPS with a matching relying party ID.

To create a deployment package:

```sh
npm run package
```

Deploy `release/` and run `node server.mjs` with Node.js 22.18+ or 24.x.
Verify the package files against `SHA256SUMS` and use the environment variables
from the [Docker example](#docker).

## Checks and dependency updates

```sh
npm run check
npm test
npm run build
```

CI builds the frontend release on Linux and macOS. It verifies the pinned
Keeper inputs before installing npm packages. High and critical npm advisories
fail the job. Browser checks run before packaging. The server tests, packaging
tests, and checksum verification run separately from the offline build.

When updating dependencies, review the package changes and lockfile first.
Run `npm run review:dependencies` to inspect proposed file hashes. After review,
use `npm run review:dependencies -- --write` to update the baseline.

Run `npm run review:runtime` to generate `config/vendor-policy/policy.review.json`.
Compare it with `policy.json` before accepting changes, and review
`policy-override.json` separately.

## Update Edict

After updating the pinned `external/tkeeper` submodule, run from the Hub root:

```sh
./gradlew syncEdict generateEdictCatalog
node scripts/sync-edict-templates.mjs
node scripts/sync-edict-guides.mjs
```

Run `npm run check:edict` from `frontend`, then include the generated files in
the Hub commit.

## Source layout

UI components live in `src/component`. Services in `src/service` handle API
requests and browser authentication. Shared conversion and validation are in
`src/util`. Models and constants are in `src/model` and `src/constant`.
The in-memory Hub and its test fixtures live in `tests/support/example`.

For command validation failures, start with `src/util/commands.ts` and
`src/util/schema.ts`. For passkey registration or approval failures, start with
`src/service/PasskeyService.ts`. For credential conversion, see `src/util/webauthn.ts`.

## Asset licenses

Lucide SVG geometry retains its [ISC and Feather MIT notices](public/licenses/lucide.txt).
The [ANTLR runtime notice](public/licenses/antlr4.txt) is included with the app.
