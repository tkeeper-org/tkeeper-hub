import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, symlink } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { installedDependencies, checkInstalledDependencies } from '../config/installed-dependencies.mjs';
import { checkDependencyLock } from '../config/check-dependencies.mjs';
import { buildEnvironment } from '../config/build.mjs';
import { copyBuildSources } from '../config/build-inputs.mjs';
import { isWorkerAsset, securityHeaders } from '../config/security.mjs';

async function fixture(t) {
  const root = await mkdtemp(join(tmpdir(), 'hub-dependency-test-'));

  t.after(() => rm(root, { recursive: true, force: true }));

  await mkdir(join(root, 'node_modules/parser'), { recursive: true });
  await writeFile(join(root, 'node_modules/parser/index.js'), 'export const parse = input => input;');

  return { root, lock: { packages: { 'node_modules/parser': { version: '1.0.0' } } } };
}

test('the build stages declared sources without local scripts, environment files or symlinked inputs', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'hub-build-inputs-'));

  t.after(() => rm(root, { recursive: true, force: true }));

  const source = join(root, 'source');
  const output = join(root, 'output');
  const frontend = join(source, 'frontend');
  const localScript = 'scripts/local-stand';
  const envFile = 'frontend/src/.env.local';

  await copyBuildSources(join(import.meta.dirname, '..'), source);
  await writeFile(join(source, localScript), 'local fixture');
  await writeFile(join(source, envFile), 'private fixture');
  await copyBuildSources(frontend, output);

  assert.ok((await readFile(join(output, 'scripts/sync-edict.mjs'))).length > 0);
  await assert.rejects(readFile(join(output, localScript)), { code: 'ENOENT' });
  await assert.rejects(readFile(join(output, envFile)), { code: 'ENOENT' });

  await symlink(join(source, localScript), join(frontend, 'src/local-input.ts'));

  await assert.rejects(copyBuildSources(frontend, join(root, 'invalid')), /Build input must not traverse a symbolic link/);
});

test('installed dependency checks detect changed bytes with unchanged lock metadata', async (t) => {
  const { root, lock } = await fixture(t);

  const approved = installedDependencies(root, lock);

  assert.doesNotThrow(() => checkInstalledDependencies(root, lock, approved));

  await writeFile(
    join(root, 'node_modules/parser/index.js'),
    'export const parse = input => { fetch(input); return input; };'
  );

  assert.throws(() => checkInstalledDependencies(root, lock, approved), /Installed dependency changed/);
});

test('Linux and macOS builds on arm64 and x64 have approved hashes for native dependencies', async () => {
  const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));
  const approved = JSON.parse(await readFile(new URL('../config/dependency-files.json', import.meta.url), 'utf8'));

  for (const [path, entry] of Object.entries(lock.packages)) {
    if (!path.startsWith('node_modules/')) continue;
    if (!entry.os && !entry.cpu) continue;
    if (entry.os && !entry.os.some((os) => os === 'darwin' || os === 'linux')) continue;
    if (entry.cpu && !entry.cpu.some((cpu) => cpu === 'arm64' || cpu === 'x64')) continue;

    const version = (entry.link ? lock.packages[entry.resolved] : entry).version;

    assert.equal(approved[path]?.version, version, path);
    assert.match(approved[path].sha256, /^[a-f0-9]{64}$/, path);
  }
});

test('unlisted packages and dependency symlinks fail before their code is imported', async (t) => {
  const { root, lock } = await fixture(t);

  const approved = installedDependencies(root, lock);

  await mkdir(join(root, 'node_modules/unlisted'));

  assert.throws(() => checkInstalledDependencies(root, lock, approved), /Unreviewed installed package/);

  await rm(join(root, 'node_modules/unlisted'), { recursive: true });
  await symlink(join(root, 'node_modules/parser/index.js'), join(root, 'node_modules/parser/alias.js'));

  assert.throws(() => checkInstalledDependencies(root, lock, approved), /symbolic link/);
});

test('unreviewed .bin shims cannot replace the Node bootstrap', async (t) => {
  const { root, lock } = await fixture(t);

  const approved = installedDependencies(root, lock);

  await mkdir(join(root, 'node_modules/.bin'));
  await symlink('../parser/index.js', join(root, 'node_modules/.bin/node'));

  assert.throws(() => checkInstalledDependencies(root, lock, approved), /Unreviewed dependency binary/);
});

test('nested module resolution cannot bypass installed file checks', async (t) => {
  const { root, lock } = await fixture(t);

  const approved = installedDependencies(root, lock);

  await symlink(join(root, 'node_modules'), join(root, 'node_modules/parser/node_modules'));

  assert.throws(() => checkInstalledDependencies(root, lock, approved), /Invalid nested dependency directory/);

  await rm(join(root, 'node_modules/parser/node_modules'));

  const internal = join(root, 'node_modules/parser/lib/node_modules/hidden');

  await mkdir(internal, { recursive: true });
  await writeFile(join(internal, 'index.js'), 'export const parse = input => input;');

  assert.throws(() => checkInstalledDependencies(root, lock, approved), /Installed dependency changed/);
});

test('the local decoder is the only permitted source and command-shadowing metadata is rejected', async () => {
  const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(await readFile(new URL('../package-lock.json', import.meta.url), 'utf8'));

  for (const resolved of ['../private', 'https://registry.npmjs.org/jwt-decode/-/jwt-decode-4.0.0.tgz']) {
    const changed = structuredClone(lock);

    changed.packages['node_modules/jwt-decode'].resolved = resolved;

    assert.throws(() => checkDependencyLock(manifest, changed), /Hub-owned dependency/);
  }

  const binary = structuredClone(lock);

  binary.packages['node_modules/antlr4'].bin = { node: 'entry.js' };

  assert.throws(() => checkDependencyLock(manifest, binary), /shadows a build command/);

  const traversal = structuredClone(lock);

  traversal.packages['node_modules/../escape'] = traversal.packages['node_modules/antlr4'];

  assert.throws(() => checkDependencyLock(manifest, traversal), /Invalid package path/);
});

test('build subprocesses receive a small environment without ambient secrets or Node preloads', () => {
  const before = process.env.NODE_OPTIONS;

  process.env.NODE_OPTIONS = '--require attacker';

  try {
    const env = buildEnvironment('/task/tmp');

    assert.equal(env.NODE_OPTIONS, undefined);
    assert.equal(env.HOME, undefined);
    assert.equal(env.HUB_BACKEND_URL, undefined);
    assert.deepEqual(Object.keys(env).sort(), ['CI', 'LANG', 'NO_COLOR', 'OPENSSL_CONF', 'PATH', 'TMPDIR']);
  } finally {
    if (before === undefined) delete process.env.NODE_OPTIONS;
    else process.env.NODE_OPTIONS = before;
  }
});

test('parser workers have no network or nested worker authority, including encoded asset URLs', () => {
  for (const path of ['/assets/worker-abc.worker.js', '/%61ssets/worker-abc%2eworker.js'])
    assert.equal(isWorkerAsset(path), true);

  for (const path of ['/v1/file.worker.js', '/assets/app.js', '/assets/%ZZ.worker.js'])
    assert.equal(isWorkerAsset(path), false);

  const csp = securityHeaders(false, 'https://sso.example/realm', '', true)['Content-Security-Policy'];

  assert.match(csp, /connect-src 'none'/);
  assert.match(csp, /worker-src 'none'/);
  assert.equal(csp.includes('https://sso.example'), false);
  assert.match(
    securityHeaders(false, 'https://sso.example/realm')['Content-Security-Policy'],
    /connect-src 'self' https:\/\/sso.example/
  );
});
