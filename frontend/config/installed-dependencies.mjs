import { createHash } from 'node:crypto';
import { existsSync, lstatSync, readFileSync, readdirSync, realpathSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

function installedLayout(root, lock) {
  function binaries(directory, prefix) {
    const stat = lstatSync(directory);

    if (!stat.isDirectory() || stat.isSymbolicLink())
      throw new Error(`Invalid dependency binary directory: ${directory}`);

    const expected = new Map();

    for (const [path, entry] of Object.entries(lock.packages)) {
      if (dirname(path) !== prefix && !(path.startsWith(prefix + '/@') && dirname(dirname(path)) === prefix)) continue;
      if (!existsSync(join(root, path))) continue;

      for (const [name, target] of Object.entries(entry.bin ?? {})) {
        const values = expected.get(name) ?? [];

        values.push(join(root, path, target));
        expected.set(name, values);
      }
    }

    for (const name of readdirSync(directory)) {
      const file = join(directory, name);

      if (
        !lstatSync(file).isSymbolicLink() ||
        !expected.get(name)?.some((target) => realpathSync(file) === realpathSync(target))
      ) {
        throw new Error(`Unreviewed dependency binary: ${file}`);
      }
    }
  }

  function visit(directory, prefix, scope = false) {
    for (const name of readdirSync(directory)) {
      const path = prefix + '/' + name;
      const file = join(directory, name);

      if (name === '.bin') {
        binaries(file, prefix);

        continue;
      }

      if (['.package-lock.json', '.cache', '.vite', '.vite-temp'].includes(name)) continue;

      if (name.startsWith('@') && !scope) {
        const stat = lstatSync(file);

        if (!stat.isDirectory() || stat.isSymbolicLink()) throw new Error(`Invalid dependency scope: ${path}`);

        visit(file, path, true);

        continue;
      }

      if (!Object.hasOwn(lock.packages, path)) throw new Error(`Unreviewed installed package: ${path}`);

      const stat = lstatSync(file);

      if (!lock.packages[path].link && (!stat.isDirectory() || stat.isSymbolicLink()))
        throw new Error(`Invalid installed package: ${path}`);

      const nested = join(file, 'node_modules');

      try {
        const nestedStat = lstatSync(nested);

        if (!nestedStat.isDirectory() || nestedStat.isSymbolicLink())
          throw new Error(`Invalid nested dependency directory: ${path}`);

        visit(nested, path + '/node_modules');
      } catch (failure) {
        if (failure.code !== 'ENOENT') throw failure;
      }
    }
  }

  visit(join(root, 'node_modules'), 'node_modules');
}

function packageDigest(directory) {
  const digest = createHash('sha256');

  function visit(path) {
    for (const name of readdirSync(path).sort()) {
      if (path === directory && name === 'node_modules') continue;

      const file = join(path, name);
      const entry = lstatSync(file);

      if (entry.isSymbolicLink()) throw new Error(`Dependency contains a symbolic link: ${file}`);

      if (entry.isDirectory()) visit(file);
      else if (entry.isFile()) {
        digest.update(relative(directory, file).replaceAll('\\', '/') + '\0');
        digest.update(createHash('sha256').update(readFileSync(file)).digest());
      } else throw new Error(`Unexpected dependency file: ${file}`);
    }
  }

  visit(directory);

  return digest.digest('hex');
}

export function installedDependencies(root, lock) {
  const result = {};

  for (const [path, entry] of Object.entries(lock.packages)) {
    if (!path.startsWith('node_modules/')) continue;

    const directory = join(root, path);
    let stat;

    try {
      stat = lstatSync(directory);
    } catch (failure) {
      if (failure.code === 'ENOENT' && entry.optional) continue;

      throw failure;
    }

    if (entry.link) {
      const source = join(root, entry.resolved);

      if (
        entry.resolved !== 'vendor/jwt-decode' ||
        !stat.isSymbolicLink() ||
        lstatSync(source).isSymbolicLink() ||
        realpathSync(directory) !== realpathSync(source)
      ) {
        throw new Error(`Unexpected local dependency: ${path}`);
      }
    } else if (!stat.isDirectory() || stat.isSymbolicLink())
      throw new Error(`Dependency must be an installed directory: ${path}`);

    result[path] = {
      version: (entry.link ? lock.packages[entry.resolved] : entry).version,
      sha256: packageDigest(directory)
    };
  }

  return result;
}

export function checkInstalledDependencies(root, lock, approved) {
  installedLayout(root, lock);

  const installed = installedDependencies(root, lock);

  for (const [path, value] of Object.entries(installed)) {
    const expected = approved[path];

    if (!expected || expected.version !== value.version || expected.sha256 !== value.sha256) {
      throw new Error(`Installed dependency changed; review its files before building: ${path}`);
    }
  }

  return installed;
}
