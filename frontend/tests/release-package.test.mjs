import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, cp, writeFile, readFile, rm, readdir, symlink } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { once } from 'node:events';
import { packageRelease } from '../config/package-release.mjs';
import { OPERATION_ICON_FILES } from '../config/security.mjs';

test('deploy package runs without node_modules and excludes source, credentials and unlisted assets', async (t) => {
  const root = await mkdtemp(join(tmpdir(), 'tkeeper-release-'));

  t.after(() => rm(root, { recursive: true, force: true }));

  for (const path of ['config', 'dist/assets', 'dist/licenses', 'dist/operation-icons', 'dist/private', 'node_modules/unreviewed'])
    await mkdir(join(root, path), { recursive: true });

  for (const file of ['server.mjs', 'config/security.mjs', 'package.json'])
    await cp(new URL('../' + file, import.meta.url), join(root, file));

  for (const [file, source] of Object.entries({
    'index.html': '<html><head></head><body>Hub</body></html>',
    'appearance.js': '/* local */',
    'tkeeper-logo.svg': '<svg/>',
    'licenses/lucide.txt': 'License notice',
    'licenses/antlr4.txt': 'ANTLR notice',
    'licenses/runtime.txt': 'Runtime notices',
    'assets/app.js': 'export const hub = true;',
    'assets/app.css': 'body {}',
    ...Object.fromEntries(OPERATION_ICON_FILES.map((file) => [file, '<svg/>'])),
    'operation-icons/private.svg': 'exclude',
    'private/private.png': 'exclude'
  }))
    await writeFile(join(root, 'dist', file), source);

  await writeFile(join(root, '.env'), 'private-marker');
  await writeFile(join(root, 'node_modules/unreviewed/index.js'), 'throw new Error("must not execute");');
  const output = await packageRelease(root);

  assert.deepEqual((await readdir(output)).sort(), ['SHA256SUMS', 'config', 'dist', 'package.json', 'server.mjs']);
  assert.deepEqual((await readdir(join(output, 'dist'))).sort(), [
    'appearance.js',
    'assets',
    'index.html',
    'licenses',
    'operation-icons',
    'tkeeper-logo.svg'
  ]);

  const manifest = JSON.parse(await readFile(join(output, 'package.json'), 'utf8'));

  assert.equal(manifest.dependencies, undefined);
  assert.equal(manifest.devDependencies, undefined);

  const hashes = (await readFile(join(output, 'SHA256SUMS'), 'utf8')).trim().split('\n');

  for (const line of hashes) {
    const [hash, file] = line.split('  ');

    assert.equal(
      createHash('sha256')
        .update(await readFile(join(output, file)))
        .digest('hex'),
      hash,
      file
    );
  }

  const { createFrontendServer } = await import(pathToFileURL(join(output, 'server.mjs')).href);

  const server = createFrontendServer();

  server.listen(0, '127.0.0.1');

  await once(server, 'listening');

  t.after(() => {
    server.closeAllConnections();
    server.close();
  });

  const origin = `http://127.0.0.1:${server.address().port}`;

  for (const path of ['/', '/assets/app.js', '/licenses/lucide.txt'])
    assert.equal((await fetch(origin + path)).status, 200, path);

  for (const file of OPERATION_ICON_FILES) {
    const response = await fetch(origin + '/' + file);

    assert.equal(response.status, 200, file);
    assert.equal(response.headers.get('content-type'), 'image/svg+xml', file);
  }

  for (const path of ['/.env', '/private', '/private/private.png', '/operation-icons/private.svg', '/node_modules/unreviewed/index.js'])
    assert.equal((await fetch(origin + path)).status, 404, path);

  await symlink(join(root, '.env'), join(root, 'dist/assets/leak.js'));

  await assert.rejects(packageRelease(root), /regular file/);
  assert.equal((await fetch(origin)).status, 200);
});
