import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { checkDependencyLock } from '../config/check-dependencies.mjs';

const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));

test('the checked-in lock has exact direct versions and registry SHA512 integrity for every package', () => {
  assert.doesNotThrow(() => checkDependencyLock(manifest, lock));

  const npmrc = readFileSync(new URL('../.npmrc', import.meta.url), 'utf8');

  assert.match(npmrc, /^ignore-scripts=true$/m);
  assert.match(npmrc, /^save-exact=true$/m);
});

test('dependency checks reject ranges, git, local links, missing hashes and unexpected registries', () => {
  const first = Object.keys(manifest.dependencies)[0];
  const badManifest = structuredClone(manifest);

  badManifest.dependencies[first] = '^1.0.0';

  const badLock = structuredClone(lock);

  badLock.packages[''].dependencies[first] = '^1.0.0';

  assert.throws(() => checkDependencyLock(badManifest, badLock), /Pin an exact/);

  for (const patch of [
    { resolved: 'git+https://github.com/example/repo' },
    { resolved: 'file:../local' },
    { resolved: 'https://registry.attacker.example/a.tgz' },
    { resolved: 'https://registry.npmjs.org@attacker.example/a.tgz' },
    { integrity: undefined },
    { link: true },
    { version: 'latest' }
  ]) {
    const modified = structuredClone(lock);

    Object.assign(modified.packages['node_modules/' + first], patch);

    assert.throws(() => checkDependencyLock(manifest, modified));
  }
});
