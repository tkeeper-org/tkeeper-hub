import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXACT_VERSION = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?$/;
const SHA512 = /^sha512-[A-Za-z0-9+/]{86}==$/;
const PACKAGE_PATH =
  /^node_modules\/(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*(?:\/node_modules\/(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*)*$/;
const BINARY_NAME = /^[a-zA-Z0-9][a-zA-Z0-9._-]*$/;
const OWNED = { 'jwt-decode': 'vendor/jwt-decode' };
const RESERVED_BINS = new Set(['node', 'npm', 'npx', 'sh', 'bash', 'zsh', 'env', 'git', 'sandbox-exec']);

export function checkDependencyLock(manifest, lock) {
  if (lock.lockfileVersion !== 3) throw new Error('Use the reviewed npm lockfile format.');

  for (const name of Object.keys(OWNED)) {
    if (!ownedDependency(name, manifest.dependencies?.[name], lock))
      throw new Error(`Use the Hub-owned dependency: ${name}`);
  }

  for (const group of ['dependencies', 'devDependencies'])
    checkManifestGroup(manifest[group] ?? {}, lock.packages[''][group] ?? {}, lock);

  for (const [path, entry] of Object.entries(lock.packages)) checkPackage(path, entry, manifest, lock);
}

function ownedDependency(name, version, lock) {
  const source = OWNED[name];

  if (!source || version !== `file:${source}`) return false;

  const installed = lock.packages['node_modules/' + name];

  return (
    installed?.link === true && installed.resolved === source && EXACT_VERSION.test(lock.packages[source]?.version)
  );
}

function checkManifestGroup(expected, installed, lock) {
  if (JSON.stringify(expected) !== JSON.stringify(installed))
    throw new Error('package.json and package-lock.json differ.');

  for (const [name, version] of Object.entries(expected)) {
    if (ownedDependency(name, version, lock)) continue;

    if (!EXACT_VERSION.test(version) || lock.packages['node_modules/' + name]?.version !== version)
      throw new Error(`Pin an exact dependency version: ${name}`);
  }
}

function checkPackage(path, entry, manifest, lock) {
  if (!path || (Object.values(OWNED).includes(path) && EXACT_VERSION.test(entry.version))) return;

  const owned = Object.keys(OWNED).find((name) => path === 'node_modules/' + name);

  if (owned && ownedDependency(owned, manifest.dependencies[owned], lock)) return;

  if (!PACKAGE_PATH.test(path)) throw new Error(`Invalid package path: ${path}`);

  if (entry.link || !EXACT_VERSION.test(entry.version) || !SHA512.test(entry.integrity ?? ''))
    throw new Error(`Unpinned dependency: ${path}`);

  const url = new URL(entry.resolved);

  if (url.origin !== 'https://registry.npmjs.org' || url.username || url.password || url.search || url.hash)
    throw new Error(`Unreviewed package source: ${path}`);

  checkBinaries(path, entry.bin ?? {});
}

function checkBinaries(path, binaries) {
  const names = Object.keys(binaries);

  if (names.some((name) => RESERVED_BINS.has(name))) throw new Error(`Dependency shadows a build command: ${path}`);

  if (names.some((name) => !BINARY_NAME.test(name))) throw new Error(`Invalid dependency binary name: ${path}`);

  if (
    Object.values(binaries).some(
      (target) =>
        typeof target !== 'string' ||
        target.startsWith('/') ||
        target.includes('\\') ||
        target.split('/').includes('..')
    )
  )
    throw new Error(`Dependency binary escapes its package: ${path}`);
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));

  checkDependencyLock(manifest, lock);
  process.stdout.write('Dependency lock verified.\n');
}
