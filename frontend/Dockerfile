FROM node:24.22.3-bookworm-slim@sha256:873f586f3794f52281bd039bf02c048a0be08fde619338f9941bad1eb6b34530 AS node-build

FROM node-build AS inputs
WORKDIR /workspace/frontend
COPY frontend/package.json frontend/package-lock.json frontend/.npmrc ./
COPY frontend/config/check-dependencies.mjs config/
COPY frontend/vendor/ vendor/
RUN node config/check-dependencies.mjs && npm ci --ignore-scripts --no-audit
WORKDIR /workspace
COPY . .
RUN find . -path './frontend/node_modules' -prune -o -exec chmod a+rX {} +

FROM node-build AS compile
RUN install -d -o 65534 -g 65534 /output /output/tmp /output/dist \
    && install -m 0600 /dev/null /root/build-private-canary
WORKDIR /workspace/frontend
USER 65534:65534
RUN --network=none --mount=type=bind,from=inputs,source=/workspace,target=/workspace \
    env -i TMPDIR=/output/tmp /usr/local/bin/node config/container-build.mjs \
      compile /root/build-private-canary /output/dist

FROM node-build AS verify
RUN apt-get update \
    && apt-get install -y --no-install-recommends chromium openssl \
    && rm -rf /var/lib/apt/lists/* \
    && printf '%s\n' '#!/bin/sh' 'exec /usr/bin/chromium --no-sandbox --disable-dev-shm-usage "$@"' > /usr/local/bin/chromium-build-test \
    && chmod 0555 /usr/local/bin/chromium-build-test \
    && install -d -o node -g node /output
WORKDIR /workspace/frontend
USER node
RUN --network=none --mount=type=bind,from=inputs,source=/workspace,target=/workspace \
    --mount=type=bind,from=compile,source=/output,target=/compiled \
    env -i CHROME_BIN=/usr/local/bin/chromium-build-test /usr/local/bin/node config/container-build.mjs package /compiled /output/release \
    && node --test tests/server.test.mjs tests/release-package.test.mjs \
    && cd /output/release && sha256sum --check --strict SHA256SUMS

FROM registry.access.redhat.com/ubi9/nodejs-24-minimal:latest@sha256:b28ac707c01bc8c9a1cbaacc26b8f1589ae1d16fe4927e502928cbb36f7271e0
ARG HUB_VERSION=dev
ARG HUB_RELEASE=1
ARG HUB_REVISION=unknown

LABEL name="tkeeper-hub-frontend" \
      vendor="TKeeper Labs" \
      maintainer="TKeeper Labs" \
      version="${HUB_VERSION}" \
      release="${HUB_RELEASE}" \
      summary="TKeeper Hub web app" \
      description="TKeeper Hub web app: the browser interface for signing requests, approvals and Edict policies, served by a static Node.js server." \
      io.k8s.display-name="TKeeper Hub frontend" \
      io.k8s.description="TKeeper Hub web app served by a static Node.js server." \
      io.openshift.tags="tkeeper,threshold-signing,hub" \
      url="https://github.com/tkeeper-org/tkeeper-hub" \
      vcs-ref="${HUB_REVISION}" \
      org.opencontainers.image.title="tkeeper-hub-frontend" \
      org.opencontainers.image.vendor="TKeeper Labs" \
      org.opencontainers.image.version="${HUB_VERSION}" \
      org.opencontainers.image.revision="${HUB_REVISION}" \
      org.opencontainers.image.source="https://github.com/tkeeper-org/tkeeper-hub" \
      org.opencontainers.image.licenses="Apache-2.0"

COPY LICENSE.md /licenses/LICENSE.md

WORKDIR /deployments
COPY --from=verify /output/release/ ./
ENV NODE_ENV=production HUB_FRONTEND_BIND=0.0.0.0
USER 1001
EXPOSE 4173
ENTRYPOINT ["node", "server.mjs"]
