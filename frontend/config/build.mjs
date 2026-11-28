import { spawnSync } from 'node:child_process';
import { cp, mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises';
import { realpathSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { copyBuildSources } from './build-inputs.mjs';
import { checkDependencyLock } from './check-dependencies.mjs';
import { checkInstalledDependencies } from './installed-dependencies.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const SYSTEM_READS = ['/System', '/usr/bin', '/usr/lib', '/usr/share', '/bin', '/sbin', '/Library/Apple'];
const SYSTEM_FILES = [
  '/dev/null',
  '/private/etc/localtime',
  '/private/etc/hosts',
  '/private/etc/resolv.conf',
  '/private/etc/passwd',
  '/private/etc/group'
];

export function buildEnvironment(temporary, vendorDirectory) {
  return {
    PATH: dirname(realpathSync(process.execPath)) + ':/usr/bin:/bin',
    TMPDIR: temporary,
    LANG: 'en_US.UTF-8',
    CI: 'true',
    NO_COLOR: '1',
    OPENSSL_CONF: '/dev/null',
    ...(vendorDirectory ? { HUB_VENDOR_DIRECTORY: vendorDirectory } : {})
  };
}

export function macSandbox({ workspace, temporary, dependencies, owned, output, nodeRoot, libraries = [] }) {
  const read = [...SYSTEM_READS, workspace, temporary, dependencies, owned, nodeRoot];

  const paths = (list) => list.map((path) => `(subpath ${JSON.stringify(path)})`).join(' ');

  return (
    `(version 1)\n(deny default)\n(import "system.sb")\n` +
    `(allow process-exec process-fork)\n(allow file-map-executable)\n(allow mach-lookup)\n(allow file-read-metadata)\n` +
    `(allow process-info* (target self))\n` +
    `(allow sysctl-read (sysctl-name-prefix "hw.") (sysctl-name-prefix "machdep.cpu.") (sysctl-name "kern.osrelease") (sysctl-name "kern.ostype") (sysctl-name "kern.osversion") (sysctl-name "kern.version") (sysctl-name "kern.boottime") (sysctl-name "kern.maxfiles") (sysctl-name "kern.maxfilesperproc") (sysctl-name "vm.loadavg"))\n` +
    `(allow file-read* ${paths(read)} ${[...SYSTEM_FILES, ...libraries].map((path) => `(literal ${JSON.stringify(path)})`).join(' ')})\n` +
    `(allow file-write* ${paths([temporary, output])} (literal "/dev/null"))\n`
  );
}

function linuxSandbox({ workspace, temporary, dependencies, owned, output, nodeRoot }) {
  return [
    '--die-with-parent',
    '--new-session',
    '--unshare-all',
    '--ro-bind',
    '/usr',
    '/usr',
    '--ro-bind-try',
    '/lib',
    '/lib',
    '--ro-bind-try',
    '/lib64',
    '/lib64',
    ...[
      '/etc/ld.so.cache',
      '/etc/nsswitch.conf',
      '/etc/hosts',
      '/etc/passwd',
      '/etc/group',
      '/etc/localtime',
      '/etc/resolv.conf'
    ].flatMap((path) => ['--ro-bind-try', path, path]),
    '--proc',
    '/proc',
    '--dev',
    '/dev',
    '--ro-bind',
    nodeRoot,
    nodeRoot,
    '--ro-bind',
    workspace,
    workspace,
    '--ro-bind',
    dependencies,
    dependencies,
    '--ro-bind',
    owned,
    owned,
    '--bind',
    temporary,
    temporary,
    '--bind',
    output,
    output,
    '--chdir',
    join(workspace, 'frontend')
  ];
}

async function linkDependencies(root, workspace) {
  const modules = join(workspace, 'frontend/node_modules');

  await mkdir(modules);

  for (const name of await readdir(join(root, 'node_modules'))) {
    if (name.startsWith('.')) continue;

    if (name.startsWith('@')) {
      await mkdir(join(modules, name));

      for (const pkg of await readdir(join(root, 'node_modules', name))) {
        await symlink(realpathSync(join(root, 'node_modules', name, pkg)), join(modules, name, pkg), 'dir');
      }
    } else await symlink(realpathSync(join(root, 'node_modules', name)), join(modules, name), 'dir');
  }
}

export async function secureBuild(root = ROOT, { reviewPolicy = false } = {}) {
  const [major, minor] = process.versions.node.split('.').map(Number);

  if (!(major === 24 || (major === 22 && minor >= 18)))
    throw new Error('Frontend builds require Node.js 22.18+ or 24.x.');

  root = realpathSync(root);

  await checkBuildInputs(root);

  const staging = realpathSync(await mkdtemp(join(tmpdir(), 'hub-build-')));

  try {
    const build = await prepareBuild(root, staging);
    await runIsolatedBuild(root, staging, build, reviewPolicy);

    if (reviewPolicy) {
      await publishPolicyReview(root, build.temporary);

      return;
    }

    checkBrowserRuntime(root, build);

    await publishBuild(root, build.output);
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

export async function checkBuildInputs(root) {
  const manifest = JSON.parse(await readFile(join(root, 'package.json'), 'utf8'));
  const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'));
  const approved = JSON.parse(await readFile(join(root, 'config/dependency-files.json'), 'utf8'));

  checkDependencyLock(manifest, lock);
  checkInstalledDependencies(root, lock, approved);
}

async function prepareBuild(root, staging) {
  const workspace = join(staging, 'source');
  const temporary = join(staging, 'tmp');
  const output = join(workspace, 'frontend/dist');
  const privateFile = join(staging, 'private-canary');

  await copyBuildSources(root, workspace);
  await linkDependencies(root, workspace);
  await mkdir(temporary);
  await mkdir(output);
  await writeFile(privateFile, 'build-sandbox-private-canary');

  return { workspace, temporary, output, privateFile };
}

function sharedLibraries() {
  if (process.platform !== 'darwin') return [];

  return process.report
    .getReport()
    .sharedObjects.filter((path) => path.startsWith('/'))
    .map((path) => {
      try {
        return realpathSync(path);
      } catch {
        return path;
      }
    });
}

async function isolatedCommand(root, staging, build, reviewPolicy) {
  const options = {
    ...build,
    dependencies: join(root, 'node_modules'),
    owned: join(root, 'vendor'),
    nodeRoot: dirname(dirname(realpathSync(process.execPath))),
    libraries: sharedLibraries()
  };
  const args = [
    realpathSync(process.execPath),
    join(build.workspace, 'frontend/config/build-worker.mjs'),
    build.privateFile,
    build.output,
    ...(reviewPolicy ? ['--review-policy'] : [])
  ];

  if (process.platform === 'darwin') {
    const profile = join(staging, 'build.sb');

    await writeFile(profile, macSandbox(options));

    return { command: '/usr/bin/sandbox-exec', parameters: ['-f', profile, ...args] };
  }

  if (process.platform === 'linux') return { command: 'bwrap', parameters: [...linuxSandbox(options), ...args] };

  throw new Error('An isolated frontend build requires macOS sandbox-exec or Linux bubblewrap.');
}

async function runIsolatedBuild(root, staging, build, reviewPolicy) {
  const { command, parameters } = await isolatedCommand(root, staging, build, reviewPolicy);

  const result = spawnSync(command, parameters, {
    cwd: join(build.workspace, 'frontend'),
    env: buildEnvironment(build.temporary),
    stdio: 'inherit'
  });

  if (result.error)
    throw new Error('Cannot start the isolated build. Linux requires bubblewrap (bwrap).', { cause: result.error });

  if (result.status !== 0) throw new Error(`Isolated build failed (${result.status ?? result.signal}).`);
}

async function publishPolicyReview(root, temporary) {
  const candidate = join(root, 'config/vendor-policy/policy.review.json');

  await writeFile(candidate, await readFile(join(temporary, 'vendor/proposed-policy.json')));

  process.stdout.write(`Review the candidate against policy.json before accepting it: ${candidate}\n`);
}

export function checkBrowserRuntime(root, { temporary, output, probe = join(temporary, 'runtime-probe/out/probe.js') }) {
  const result = spawnSync(process.execPath, ['--test', join(root, 'tests/vendor.browser.mjs')], {
    cwd: root,
    env: {
      ...buildEnvironment(temporary),
      ...(process.env.CHROME_BIN ? { CHROME_BIN: process.env.CHROME_BIN } : {}),
      HUB_BROWSER_DIST: output,
      HUB_BROWSER_PROBE: probe
    },
    stdio: 'inherit'
  });

  if (result.error || result.status !== 0) throw result.error ?? new Error('Browser security checks failed.');
}

async function publishBuild(root, output) {
  const ready = join(root, '.hub-build-ready');

  await rm(ready, { recursive: true, force: true });
  await cp(output, ready, { recursive: true, dereference: false });
  await rm(join(root, 'dist'), { recursive: true, force: true });
  await rename(ready, join(root, 'dist'));
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await secureBuild(ROOT, { reviewPolicy: process.argv.includes('--review-policy') });

  if (process.argv.includes('--package')) {
    const { packageRelease } = await import('./package-release.mjs');

    process.stdout.write(`Runtime package: ${await packageRelease()}\n`);
  }
}
