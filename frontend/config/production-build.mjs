import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const EXCLUDED_MODULE =
  /(?:^|\/)tests\/support\/|(?:^|\/)node_modules\/(?:preact-render-to-string|lucide-preact|@codemirror\/[^/]+|@lezer\/[^/]+|@marijn\/[^/]+|codemirror|crelt|style-mod|w3c-keyname)(?:\/|$)/;
const APPROVED = JSON.parse(readFileSync(new URL('./runtime-dependencies.json', import.meta.url), 'utf8'));
export const VENDOR_ASSETS = ['assets/hub-lockdown.js', 'assets/hub-vendor.js'];

export function checkRuntimePackage(path, lock, approved = APPROVED) {
  const normalized = path.replaceAll('\\', '/');
  const start = normalized.indexOf('/node_modules/');

  if (start < 0) return;

  const end = normalized.lastIndexOf('/node_modules/') + '/node_modules/'.length;
  const local = normalized.slice(end);
  const parts = local.split('/');
  const name = parts.slice(0, parts[0].startsWith('@') ? 2 : 1).join('/');
  const expected = Object.hasOwn(approved, name) ? approved[name] : null;
  const installed = lock.packages[normalized.slice(start + 1, end) + name];
  const owned = expected?.source && installed?.link && installed.resolved === expected.source;
  const version = owned ? lock.packages[installed.resolved]?.version : installed?.version;

  if (
    !expected ||
    !installed ||
    expected.version !== version ||
    (expected.source ? !owned : expected.integrity !== installed.integrity)
  ) {
    throw new Error(`Review the production dependency before building: ${name}`);
  }
}

export function productionBuildGuard() {
  const lock = JSON.parse(readFileSync(new URL('../package-lock.json', import.meta.url), 'utf8'));

  return {
    name: 'hub-production-dependencies',
    apply: 'build',
    transformIndexHtml() {
      return VENDOR_ASSETS.map((src) => ({ tag: 'script', attrs: { src: '/' + src }, injectTo: 'head' }));
    },
    buildStart() {
      const directory = process.env.HUB_VENDOR_DIRECTORY;

      if (!directory) this.error('Build the protected runtime with npm run build.');

      for (const fileName of VENDOR_ASSETS) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(join(directory, fileName.split('/').at(-1))) });
      }

      this.emitFile({
        type: 'asset',
        fileName: 'licenses/runtime.txt',
        source: readFileSync(join(directory, 'runtime-licenses.txt'))
      });
    },
    generateBundle(_options, bundle) {
      for (const chunk of Object.values(bundle)) {
        if (chunk.type !== 'chunk') continue;

        const excluded = Object.keys(chunk.modules).find((id) => EXCLUDED_MODULE.test(id.replaceAll('\\', '/')));

        if (excluded) this.error(`Hub production bundle includes an excluded module: ${excluded}`);

        for (const id of Object.keys(chunk.modules)) {
          checkRuntimePackage(id, lock);

          if (id.replaceAll('\\', '/').includes('/node_modules/'))
            this.error(`Runtime dependency bypasses its compartment: ${id}`);
        }

        for (const id of [...(chunk.imports ?? []), ...(chunk.dynamicImports ?? [])]) {
          if (!Object.hasOwn(bundle, id)) this.error(`Hub production imports an external module: ${id}`);
        }
      }
    }
  };
}
