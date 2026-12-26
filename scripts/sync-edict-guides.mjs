import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';

const hub = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const keeper = resolve(hub, 'external/tkeeper');
const target = resolve(hub, 'frontend/src/constant/edict-docs.json');
const common = [
  'getting-started',
  'syntax',
  'types-and-inputs',
  'expressions',
  'decisions-and-approvals',
  'policy-decision-points',
  'functions-and-collections',
  'bytes-time-and-functions',
  'native-policies',
  'errors-and-limits'
].map((name) => `docs/edict/${name}.md`);
const intents = {
  custom: 'docs/signing-and-authorities/edict.md',
  'jwt.claims': 'docs/signing-and-authorities/jwt.md',
  'evm.transaction': 'docs/digital-assets/evm.md',
  'evm.7702': 'docs/digital-assets/evm.md',
  'evm.2612': 'docs/digital-assets/evm.md',
  'evm.3009': 'docs/digital-assets/evm.md',
  'bitcoin.transaction': 'docs/digital-assets/bitcoin.md',
  'tron.transaction': 'docs/digital-assets/tron.md',
  'solana.transaction': 'docs/digital-assets/solana.md',
  'xrp.transaction': 'docs/digital-assets/xrp.md',
  'xlm.transaction': 'docs/digital-assets/xlm.md',
  'x509.tbs-certificate': 'docs/pki/x509.md',
  'ssh.certificate': 'docs/pki/ssh.md',
  'ap2.mandate': 'docs/ai/agentic-payments/ap2.md',
  'mcintent.mandate': 'docs/ai/agentic-payments/mcintent.md'
};

const hash = (text) => createHash('sha256').update(text).digest('hex');

if (process.argv.includes('--check')) {
  const saved = JSON.parse(readFileSync(target, 'utf8'));
  const requireKeeper = process.argv.includes('--require-keeper');

  for (const document of [...saved.common, ...Object.values(saved.intents), saved.grammar]) {
    const path = resolve(keeper, document.path);

    if (
      hash(document.text) !== document.sha256 ||
      ((requireKeeper || existsSync(path)) && hash(readFileSync(path)) !== document.sha256)
    )
      throw new Error(`Edict documentation changed: ${document.path}. Run node scripts/sync-edict-guides.mjs.`);
  }
} else {
  const read = (path) => {
    const text = readFileSync(resolve(keeper, path), 'utf8');

    return { path, sha256: hash(text), text };
  };

  writeFileSync(
    target,
    JSON.stringify(
      {
        common: common.map(read),
        intents: Object.fromEntries(Object.entries(intents).map(([intent, path]) => [intent, read(path)])),
        grammar: read('edict/core/src/main/antlr/Edict.g4')
      },
      null,
      2
    ) + '\n'
  );
}
