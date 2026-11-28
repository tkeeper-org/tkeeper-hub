import { copyFile, lstat, mkdir, mkdtemp, readFile, readdir, rename, rm, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { OPERATION_ICON_FILES } from './security.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const STATIC_FILES = [
  'index.html',
  'appearance.js',
  'tkeeper-logo.svg',
  'licenses/lucide.txt',
  'licenses/antlr4.txt',
  'licenses/runtime.txt',
  ...OPERATION_ICON_FILES
];

async function copyReleaseFile(source, target) {
  if (!(await lstat(source)).isFile()) throw new Error(`Release input must be a regular file: ${source}`);

  await copyFile(source, target);
}

export async function packageRelease(root = ROOT, destination = join(root, 'release'), dist = join(root, 'dist')) {
  const staging = await mkdtemp(join(dirname(destination), '.hub-release-'));

  const files = ['server.mjs', 'config/security.mjs'];

  try {
    for (const file of files) {
      await mkdir(dirname(join(staging, file)), { recursive: true });
      await copyReleaseFile(join(root, file), join(staging, file));
    }

    for (const file of STATIC_FILES) {
      await mkdir(dirname(join(staging, 'dist', file)), { recursive: true });
      await copyReleaseFile(join(dist, file), join(staging, 'dist', file));

      files.push('dist/' + file);
    }

    await mkdir(join(staging, 'dist/assets'));

    for (const file of await readdir(join(dist, 'assets'))) {
      if (!/^[a-zA-Z0-9_.-]+\.(js|css)$/.test(file)) throw new Error(`Unexpected build asset: ${file}`);

      await copyReleaseFile(join(dist, 'assets', file), join(staging, 'dist/assets', file));

      files.push('dist/assets/' + file);
    }

    await writeFile(
      join(staging, 'package.json'),
      JSON.stringify(
        {
          name: 'tkeeper-hub-runtime',
          private: true,
          type: 'module',
          engines: { node: '>=22.18.0' },
          scripts: { start: 'node server.mjs' }
        },
        null,
        2
      ) + '\n'
    );

    files.push('package.json');

    const hashes = await Promise.all(
      files.sort().map(
        async (file) =>
          `${createHash('sha256')
            .update(await readFile(join(staging, file)))
            .digest('hex')}  ${file}`
      )
    );
    await writeFile(join(staging, 'SHA256SUMS'), hashes.join('\n') + '\n');
    await rm(destination, { recursive: true, force: true });
    await rename(staging, destination);

    return destination;
  } finally {
    await rm(staging, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.stdout.write(`Runtime package: ${await packageRelease()}\n`);
}
