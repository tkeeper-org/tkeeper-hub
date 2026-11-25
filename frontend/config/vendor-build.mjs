import { readFile, mkdir, rename, copyFile, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isDeepStrictEqual } from 'node:util';
import webpack from 'webpack';
import LavaMoatPlugin from '@lavamoat/webpack';
import { checkRuntimePackage } from './production-build.mjs';

const ROOT = fileURLToPath(new URL('..', import.meta.url));
const POLICY = fileURLToPath(new URL('./vendor-policy', import.meta.url));

async function runtimeNotices(root) {
  const notices = [];

  for (const name of ['preact', 'yaml', 'oidc-client-ts', 'ses', 'lavamoat-core', '@lavamoat/webpack']) {
    const directory = join(root, 'node_modules', name);
    const manifest = JSON.parse(await readFile(join(directory, 'package.json'), 'utf8'));

    notices.push(`${name} ${manifest.version}\n${await readFile(join(directory, 'LICENSE'), 'utf8')}`);

    if (name === 'ses')
      for (const suffix of ['corejs', 'caja', 'v8', 'aura']) {
        notices.push(
          `SES third-party notice: ${suffix}\n${await readFile(join(directory, 'LICENSE-' + suffix), 'utf8')}`
        );
      }
  }

  return notices.join('\n\n');
}

export async function buildVendor(destination, { root = ROOT, generatePolicy = false } = {}) {
  const policy = join(destination, 'policy');

  await mkdir(policy, { recursive: true });
  await copyFile(join(POLICY, 'policy-override.json'), join(policy, 'policy-override.json'));

  const compiler = webpack({
    mode: 'production',
    context: root,
    target: ['web', 'es2022'],
    devtool: false,
    entry: './config/vendor/entry.mjs',
    cache: false,
    performance: false,
    output: {
      path: destination,
      filename: 'hub-vendor.js',
      library: { type: 'global', name: '__hubVendor' },
      globalObject: 'globalThis'
    },
    plugins: [
      new LavaMoatPlugin({
        policyLocation: policy,
        generatePolicy: true,
        readableResourceIds: true,
        lockdown: { errorTaming: 'safe', stackFiltering: 'concise', overrideTaming: 'severe', localeTaming: 'unsafe' }
      })
    ]
  });

  const stats = await new Promise((resolve, reject) =>
    compiler.run((failure, result) =>
      compiler.close((closeFailure) => {
        if (failure || closeFailure) reject(failure ?? closeFailure);
        else if (result.hasErrors()) reject(new Error(result.toString({ all: false, errors: true })));
        else resolve(result);
      })
    )
  );

  const lock = JSON.parse(await readFile(join(root, 'package-lock.json'), 'utf8'));

  for (const module of stats.compilation.modules) if (module.resource) checkRuntimePackage(module.resource, lock);

  const actual = JSON.parse(await readFile(join(policy, 'policy.json'), 'utf8'));

  if (generatePolicy) await copyFile(join(policy, 'policy.json'), join(destination, 'proposed-policy.json'));
  else {
    const approved = JSON.parse(await readFile(join(POLICY, 'policy.json'), 'utf8'));

    if (!isDeepStrictEqual(actual, approved)) {
      const names = new Set([...Object.keys(actual.resources), ...Object.keys(approved.resources)]);
      const changes = [...names]
        .filter((name) => !isDeepStrictEqual(actual.resources[name], approved.resources[name]))
        .map((name) => ({ package: name, expected: approved.resources[name], actual: actual.resources[name] }));

      throw new Error(
        'Runtime dependency capabilities changed. Review config/vendor-policy/policy.json: ' + JSON.stringify(changes)
      );
    }
  }

  await rename(join(destination, 'lockdown'), join(destination, 'hub-lockdown.js'));
  await writeFile(join(destination, 'runtime-licenses.txt'), await runtimeNotices(root));
  await rm(policy, { recursive: true });

  return destination;
}
