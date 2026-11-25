import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { checkDependencyLock } from './check-dependencies.mjs';
import { installedDependencies } from './installed-dependencies.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const manifest = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));

checkDependencyLock(manifest, lock);

const path = new URL('./dependency-files.json', import.meta.url);
const existing = (() => {
  try {
    return JSON.parse(readFileSync(path, 'utf8'));
  } catch (failure) {
    if (failure.code === 'ENOENT') return {};

    throw failure;
  }
})();
const retained = Object.fromEntries(
  Object.entries(existing).filter(([name, value]) => lock.packages[name]?.version === value.version)
);
const reviewed = { ...retained, ...installedDependencies(root, lock) };
const source =
  JSON.stringify(Object.fromEntries(Object.entries(reviewed).sort(([a], [b]) => a.localeCompare(b))), null, 2) + '\n';

if (process.argv.includes('--write')) writeFileSync(path, source);
else process.stdout.write(source);
