import assert from 'node:assert/strict';
import test from 'node:test';
import { checkRuntimePackage, productionBuildGuard } from '../config/production-build.mjs';

function check(modules) {
  productionBuildGuard().generateBundle.call(
    {
      error(message) {
        throw new Error(message);
      }
    },
    {},
    {
      'app.js': { type: 'chunk', modules: Object.fromEntries(modules.map((id) => [id, {}])) },
      'image.svg': { type: 'asset', source: 'not executable code' }
    }
  );
}

test('production chunks allow the Hub runtime and reject test fixtures and removed dependencies', () => {
  assert.equal(productionBuildGuard().apply, 'build');
  assert.doesNotThrow(() => check(['/project/src/App.tsx']));
  assert.throws(() => check(['/project/node_modules/preact/dist/preact.module.js']), /bypasses its compartment/);

  for (const path of [
    'tests/support/example/service/ExampleHub.ts',
    'node_modules/preact-render-to-string/dist/index.js',
    'node_modules/lucide-preact/dist/index.js',
    'node_modules/@codemirror/state/dist/index.js',
    'node_modules/codemirror/dist/index.js',
    'node_modules/@lezer/common/dist/index.js',
    'node_modules/@marijn/find-cluster-break/src/index.js',
    'node_modules/crelt/index.js',
    'node_modules/style-mod/src/style-mod.js',
    'node_modules/w3c-keyname/index.js'
  ]) {
    assert.throws(() => check(['/project/' + path]), /production bundle includes an excluded module/, path);
    assert.throws(
      () => check(['C:\\project\\' + path.replaceAll('/', '\\')]),
      /production bundle includes an excluded module/,
      path
    );
  }
});

test('new runtime packages and changed versions or integrity require a dependency review', () => {
  const approved = { preact: { version: '1.0.0', integrity: 'sha512-reviewed' } };
  const path = '/project/node_modules/preact/dist/preact.module.js';

  for (const row of [
    undefined,
    { version: '1.0.1', integrity: 'sha512-reviewed' },
    { version: '1.0.0', integrity: 'sha512-changed' }
  ]) {
    assert.throws(
      () => checkRuntimePackage(path, { packages: { 'node_modules/preact': row } }, approved),
      /Review the production dependency/
    );
  }

  assert.doesNotThrow(() =>
    checkRuntimePackage(path, { packages: { 'node_modules/preact': approved.preact } }, approved)
  );
  assert.throws(
    () =>
      checkRuntimePackage(
        '/project/node_modules/unreviewed/index.js',
        { packages: { 'node_modules/unreviewed': approved.preact } },
        approved
      ),
    /Review the production dependency/
  );
  assert.throws(
    () =>
      checkRuntimePackage(
        '/project/node_modules/other/node_modules/preact/index.js',
        {
          packages: {
            'node_modules/preact': approved.preact,
            'node_modules/other/node_modules/preact': { version: '1.0.1', integrity: 'sha512-other' }
          }
        },
        approved
      ),
    /Review the production dependency/
  );
});

test('production chunks cannot import runtime code from outside the bundle', () => {
  const guard = productionBuildGuard();
  const context = {
    error(message) {
      throw new Error(message);
    }
  };

  for (const id of ['https://cdn.example/payload.js', 'node:fs', 'external-package']) {
    assert.throws(
      () =>
        guard.generateBundle.call(
          context,
          {},
          { 'app.js': { type: 'chunk', modules: {}, imports: [id], dynamicImports: [] } }
        ),
      /external module/
    );
  }

  assert.doesNotThrow(() =>
    guard.generateBundle.call(
      context,
      {},
      {
        'app.js': { type: 'chunk', modules: {}, imports: ['local.js'], dynamicImports: [] },
        'local.js': { type: 'chunk', modules: {}, imports: [], dynamicImports: [] }
      }
    )
  );
});
