import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFile, readdir, writeFile } from 'node:fs/promises';
import { connect } from 'node:net';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

async function verifySandbox(privateFile) {
  await assert.rejects(
    readFile(privateFile),
    { code: /^(EACCES|EPERM|ENOENT)$/ },
    'Build must not read private files.'
  );
  await assert.rejects(
    writeFile('package.json', '{}'),
    { code: /^(EACCES|EPERM|EROFS)$/ },
    'Build inputs must be read-only.'
  );

  const outcome = await new Promise((resolve) => {
    const socket = connect({ host: '192.0.2.1', port: 9 });

    socket.on('error', (failure) => {
      socket.destroy();
      resolve(failure.code);
    });
    socket.on('connect', () => {
      socket.destroy();
      resolve('CONNECTED');
    });
    socket.setTimeout(1000, () => {
      socket.destroy();
      resolve('TIMEOUT');
    });
  });

  assert.ok(['EACCES', 'EPERM', 'ENETUNREACH'].includes(outcome), `Build network restriction failed: ${outcome}`);
  assert.equal(process.env.NODE_OPTIONS, undefined);
  assert.equal(process.env.HOME, undefined);
}

function run(args) {
  const result = spawnSync(process.execPath, args, { env: process.env, encoding: 'utf8', maxBuffer: 32 * 1024 * 1024 });

  if (result.status !== 0 || result.error) {
    process.stderr.write(result.stdout ?? '');
    process.stderr.write(result.stderr ?? '');

    throw result.error ?? new Error(`Build check failed: ${args[0]}`);
  }

  const lines = result.stdout.trim().split('\n');

  process.stdout.write((args.includes('--test') ? lines.slice(-9).join('\n') : result.stdout.trim()) + '\n');

  if (result.stderr) process.stderr.write(result.stderr);
}

const [, , canary, output, mode] = process.argv;

await verifySandbox(canary);

const reviewPolicy = mode === '--review-policy';

if (!reviewPolicy) {
  for (const script of ['sync-edict.mjs', 'sync-edict-templates.mjs', 'sync-edict-guides.mjs'])
    run(['../scripts/' + script, '--check']);

  run(['node_modules/typescript/bin/tsc', '--noEmit']);

  const tests = (await readdir('tests')).filter(
    (name) => name.endsWith('.test.mjs') && !['server.test.mjs', 'release-package.test.mjs'].includes(name)
  );

  run(['--experimental-strip-types', '--test', ...tests.map((name) => 'tests/' + name)]);
}

const { buildVendor } = await import('./vendor-build.mjs');

process.env.HUB_VENDOR_DIRECTORY = await buildVendor(join(tmpdir(), 'vendor'), { generatePolicy: reviewPolicy });

if (!reviewPolicy) {
  run(['node_modules/vite/bin/vite.js', 'build', '--configLoader', 'native', '--outDir', output]);

  const { buildRuntimeProbe } = await import('./runtime-probe.mjs');
  await buildRuntimeProbe(join(tmpdir(), 'runtime-probe'));
}
