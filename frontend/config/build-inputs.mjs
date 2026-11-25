import { cp, realpath, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';

const FRONTEND_INPUTS = [
  'src',
  'tests',
  'config',
  'public',
  'grammar',
  'vendor',
  'package.json',
  'package-lock.json',
  'tsconfig.json',
  'vite.config.mjs',
  'index.html'
];
const PROJECT_INPUTS = [
  'scripts/sync-edict.mjs',
  'scripts/sync-edict-guides.mjs',
  'scripts/sync-edict-templates.mjs',
  'src/main/kotlin/org/exploit/tkeeper/hub/constant/policy/edict',
  'src/main/kotlin/org/exploit/tkeeper/hub/util/policy/edict',
  'src/main/resources/policies/guide.md',
  'src/main/resources/policies/templates',
  'src/test/resources/approvers/names.json',
  'src/test/resources/policies',
  'openapi.yaml'
];
const ENV_FILE = /(?:^|\/)\.env(?:\.|$)/;

async function includeSource(path) {
  if (ENV_FILE.test(path)) return false;

  if ((await realpath(path)) !== path) throw new Error(`Build input must not traverse a symbolic link: ${path}`);

  return true;
}

export async function copyBuildSources(frontend, workspace) {
  const root = dirname(await realpath(frontend));
  const inputs = [...FRONTEND_INPUTS.map((path) => 'frontend/' + path), ...PROJECT_INPUTS];

  for (const path of inputs)
    await cp(join(root, path), join(workspace, path), { recursive: true, filter: includeSource });

  await writeFile(
    join(workspace, 'frontend/.npmrc'),
    'ignore-scripts=true\nsave-exact=true\nregistry=https://registry.npmjs.org/\n'
  );
}
