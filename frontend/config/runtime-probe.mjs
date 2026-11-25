import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import webpack from 'webpack';
import LavaMoatPlugin from '@lavamoat/webpack';

export async function buildRuntimeProbe(root) {
  for (const name of ['yaml', 'authority']) await mkdir(join(root, 'node_modules', name), { recursive: true });

  await writeFile(
    join(root, 'package.json'),
    JSON.stringify({ name: 'hub-sandbox-probe', private: true, dependencies: { yaml: '2.9.1', authority: '1.0.0' } })
  );
  await writeFile(
    join(root, 'node_modules/yaml/package.json'),
    JSON.stringify({ name: 'yaml', version: '2.9.1', main: 'index.js' })
  );
  await writeFile(
    join(root, 'node_modules/authority/package.json'),
    JSON.stringify({ name: 'authority', version: '1.0.0', main: 'index.js' })
  );
  await writeFile(join(root, 'node_modules/authority/index.js'), 'module.exports = () => "privileged";');
  await writeFile(
    join(root, 'node_modules/yaml/index.js'),
    `'use strict'; exports.probe = function probe(action) {
    if (action === 'safe') return atob('c2FmZQ==');
    if (action === 'dom') return document.body;
    if (action === 'storage') return localStorage.getItem('credential');
    if (action === 'network') return fetch('/unexpected');
    if (action === 'global') return globalThis['fet' + 'ch']('/unexpected');
    if (action === 'websocket') return new WebSocket('ws://localhost:1');
    if (action === 'credential') return navigator.credentials.get({});
    if (action === 'prototype') { Object.prototype.infected = true; return true; }
    if (action === 'constructor') return ({}).constructor.constructor('return document')().body;
    if (action === 'import') return require('authority')();
  };`
  );
  await writeFile(join(root, 'entry.mjs'), 'export { probe } from "yaml";');

  const policy = JSON.parse(await readFile(new URL('./vendor-policy/policy.json', import.meta.url), 'utf8'));
  const compiler = webpack({
    mode: 'production',
    context: root,
    target: ['web', 'es2022'],
    entry: './entry.mjs',
    devtool: false,
    output: {
      path: join(root, 'out'),
      filename: 'probe.js',
      library: { type: 'global', name: '__hubProbe' },
      globalObject: 'globalThis'
    },
    optimization: { minimize: false },
    performance: false,
    plugins: [
      new LavaMoatPlugin({
        policy: { resources: { yaml: policy.resources.yaml, authority: {} } },
        policyLocation: join(root, 'policy'),
        inlineLockdown: /probe\.js$/,
        readableResourceIds: true
      })
    ]
  });

  await new Promise((resolve, reject) =>
    compiler.run((failure, stats) =>
      compiler.close((closeFailure) => {
        if (failure || closeFailure) reject(failure ?? closeFailure);
        else if (stats.hasErrors()) reject(new Error(stats.toString({ all: false, errors: true })));
        else resolve();
      })
    )
  );

  return join(root, 'out/probe.js');
}
