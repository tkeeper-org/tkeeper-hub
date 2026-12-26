import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseEdict } from '../frontend/src/language/edict/parser.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const names = [
  'typed-purchase',
  'typed-approvals',
  'evm-transfer',
  'evm-7702',
  'evm-2612',
  'evm-3009',
  'bitcoin-transfer',
  'solana-transfer',
  'tron-transfer',
  'tron-contract',
  'xrp-payment',
  'xlm-payment',
  'soroban-call',
  'x509-server',
  'ssh-command',
  'jwt-access',
  'ap2-payment',
  'mcintent-payment'
];
const directory = resolve(root, 'src/main/resources/policies/templates');
const templates = names.map((id) => {
  if (!readdirSync(directory).includes(id + '.edict')) throw new Error('Missing template: ' + id);

  const source = readFileSync(resolve(directory, id + '.edict'), 'utf8');
  const parsed = parseEdict(source);

  if (!parsed.document || parsed.issues.length) throw new Error('Invalid template: ' + id);

  return { id, type: parsed.document.intent, source, documentation: 'docs/edict/README.md' };
});
const output =
  "import type { PolicyTemplate } from '../model/policy.ts';\n\nexport const EDICT_TEMPLATES: PolicyTemplate[] = " +
  JSON.stringify(templates, null, 2) +
  ';\n';
const target = resolve(root, 'frontend/src/constant/edict-templates.ts');

if (process.argv.includes('--check')) {
  if (readFileSync(target, 'utf8') !== output)
    throw new Error('Run node scripts/sync-edict-templates.mjs to update browser templates.');
} else writeFileSync(target, output);

const help =
  'export const EDICT_HELP_DOCUMENTATION = ' +
  JSON.stringify(readFileSync(resolve(root, 'src/main/resources/policies/guide.md'), 'utf8')) +
  ';\n';
const helpTarget = resolve(root, 'frontend/src/constant/edict-help.ts');

if (process.argv.includes('--check')) {
  if (readFileSync(helpTarget, 'utf8') !== help)
    throw new Error('Run node scripts/sync-edict-templates.mjs to update the browser guide.');
} else writeFileSync(helpTarget, help);
