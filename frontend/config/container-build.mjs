import { spawnSync } from 'node:child_process';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildEnvironment, checkBrowserRuntime, checkBuildInputs } from './build.mjs';
import { packageRelease } from './package-release.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const [, , stage, input, destination] = process.argv;
const temporary = tmpdir();

if (stage === 'compile') {
  await checkBuildInputs(root);

  const result = spawnSync(process.execPath, [join(root, 'config/build-worker.mjs'), input, destination], {
    cwd: root,
    env: buildEnvironment(temporary),
    stdio: 'inherit'
  });

  if (result.error || result.status !== 0) throw result.error ?? new Error('Container build failed.');
} else if (stage === 'package') {
  const output = join(input, 'dist');
  const probe = join(input, 'tmp/runtime-probe/out/probe.js');

  checkBrowserRuntime(root, { temporary, output, probe });

  await packageRelease(root, destination, output);
} else {
  throw new Error('Choose the Docker compile or package stage.');
}
