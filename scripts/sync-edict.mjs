import { copyFileSync, existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { resolve, dirname, join, relative, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';

const hub = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const keeper = join(hub, 'external/tkeeper');
const grammar = 'edict/core/src/main/antlr/Edict.g4';
const target = join(hub, 'frontend/grammar/Edict.g4');

const digest = (value) => createHash('sha256').update(value).digest('hex');

const generated = join(hub, 'frontend/src/language/edict/generated');
const manifest = join(hub, 'frontend/grammar/source.json');
const check = process.argv.includes('--check');
const requireKeeper = process.argv.includes('--require-keeper');
const regenerate = 'Run the Gradle syncEdict task.';

if (check) {
  const source = readFileSync(target);
  const recorded = JSON.parse(readFileSync(manifest));

  if (digest(source) !== recorded.sha256) throw new Error(`Edict grammar changed. ${regenerate}`);
  if ((requireKeeper || existsSync(join(keeper, grammar))) && digest(readFileSync(join(keeper, grammar))) !== digest(source)) {
    throw new Error(`Keeper grammar changed. ${regenerate}`);
  }

  for (const [path, hash] of Object.entries(recorded.files)) {
    if (digest(readFileSync(join(hub, path))) !== hash)
      throw new Error(`Generated Edict file changed: ${path}. ${regenerate}`);
  }

  for (const [path, hash] of Object.entries(recorded.upstream)) {
    if ((requireKeeper || existsSync(join(keeper, path))) && digest(readFileSync(join(keeper, path))) !== hash)
      throw new Error(`Keeper contract changed: ${path}. ${regenerate}`);
  }

  process.exit(0);
}

const classpath = process.env.ANTLR4_CLASSPATH ?? process.env.ANTLR4_JAR;

if (!classpath) throw new Error(regenerate);

mkdirSync(dirname(target), { recursive: true });
mkdirSync(generated, { recursive: true });
copyFileSync(join(keeper, grammar), target);

const files = {};
const upstream = {};

const record = (output, input) => {
  files[relative(hub, output).split(sep).join('/')] = digest(readFileSync(output));

  if (input) upstream[input] = digest(readFileSync(join(keeper, input)));
};

record(target, grammar);

execFileSync(
  process.env.JAVA_EXECUTABLE ?? 'java',
  [
    '-cp',
    classpath,
    'org.antlr.v4.Tool',
    '-Dlanguage=TypeScript',
    '-visitor',
    '-no-listener',
    '-o',
    generated,
    'Edict.g4'
  ],
  { cwd: dirname(target), stdio: 'inherit' }
);

for (const name of readdirSync(generated).filter((name) => name.endsWith('.ts')).sort()) {
  const file = join(generated, name);

  writeFileSync(
    file,
    '// @ts-nocheck\n' +
      readFileSync(file, 'utf8')
        .replaceAll(/(\.\/Edict\w+)\.js/g, '$1.ts')
        .replace(/[\t ]+$/gm, '')
        .replace(/^[\t ]* \t[\t ]*/gm, (indent) => indent.replaceAll('\t', '    '))
        .replace(
          /import\s*\{([\s\S]*?)\}\s*from (['"])antlr4\2;/g,
          (_all, names) =>
            `import {${names
              .split(',')
              .filter((name) => !['DecisionState', 'TokenStream'].includes(name.trim()))
              .join(',')}} from 'antlr4';`
        )
  );
  record(file);
}

const model = join(hub, 'src/main/kotlin/org/exploit/tkeeper/hub');
const snapshot = join(model, 'constant/policy/edict');

mkdirSync(snapshot, { recursive: true });

const typeFiles = [
  'src/main/kotlin/org/exploit/keeper/constant/authority/AuthorityType.kt',
  'src/main/kotlin/org/exploit/keeper/constant/authority/AuthorityPolicyTypes.kt',
  'src/main/kotlin/org/exploit/keeper/constant/authority/AuthorityPolicyLimits.kt',
  'src/main/kotlin/org/exploit/keeper/constant/authority/PolicyCallerFields.kt',
  'features/digital-assets/evm/src/main/kotlin/org/exploit/keeper/authority/evm/constant/EvmSigningPolicyTypes.kt',
  ...['evm', 'bitcoin', 'tron', 'solana', 'xrp', 'xlm'].map(
    (type) =>
      `features/digital-assets/${type}/src/main/kotlin/org/exploit/keeper/authority/${type}/constant/${{ evm: 'Evm', bitcoin: 'Bitcoin', tron: 'Tron', solana: 'Solana', xrp: 'Xrp', xlm: 'Xlm' }[type]}PolicyTypes.kt`
  ),
  'features/authority-x509/src/main/kotlin/org/exploit/keeper/authority/x509/constant/X509PolicyTypes.kt',
  'features/authority-ssh/src/main/kotlin/org/exploit/keeper/authority/ssh/constant/SshIntents.kt',
  'features/authority-ssh/src/main/kotlin/org/exploit/keeper/authority/ssh/constant/SshPolicyTypes.kt',
  'src/main/kotlin/org/exploit/keeper/util/authority/PolicyTypes.kt',
  'src/main/kotlin/org/exploit/keeper/util/authority/AuthorityValues.kt'
];

for (const path of typeFiles) {
  const text = readFileSync(join(keeper, path), 'utf8')
    .replace(/^package .*$/m, 'package org.exploit.tkeeper.hub.constant.policy.edict')
    .replaceAll(/org\.exploit\.keeper\.constant\.authority\./g, 'org.exploit.tkeeper.hub.constant.policy.edict.')
    .replaceAll(/org\.exploit\.keeper\.util\.authority\./g, 'org.exploit.tkeeper.hub.util.policy.edict.');
  const utility = path.includes('/util/');
  const output = utility ? join(model, 'util/policy/edict') : snapshot;

  mkdirSync(output, { recursive: true });

  const file = join(output, path.split('/').at(-1));

  writeFileSync(
    file,
    utility
      ? text.replace(
          'package org.exploit.tkeeper.hub.constant.policy.edict',
          'package org.exploit.tkeeper.hub.util.policy.edict'
        )
      : text
  );
  record(file, path);
}

const functionSources = [
  ...['CommonFunctions', 'ByteFunctions', 'TextFunctions', 'TimeFunctions', 'CryptoFunctions'].map(
    (name) => `edict/fn-commons/src/main/java/org/exploit/edict/function/${name}.java`
  ),
  'edict/digital-assets/evm/src/main/java/org/exploit/edict/format/evm/function/EvmFunctions.java',
  'edict/digital-assets/bitcoin/src/main/java/org/exploit/edict/format/bitcoin/function/BitcoinFunctions.java',
  'edict/digital-assets/tron/src/main/java/org/exploit/edict/format/tron/function/TronFunctions.java',
  'edict/agentic-payments/src/main/java/org/exploit/edict/format/payment/function/PaymentFunctions.java'
];

for (const path of functionSources) upstream[path] = digest(readFileSync(join(keeper, path)));

const extensionSources = [
  'edict/digital-assets/evm/src/main/java/org/exploit/edict/extension/evm/AbiExtension.java',
  ...['evm', 'tron', 'solana'].map(
    (module) =>
      `edict/digital-assets/${module}/src/main/java/org/exploit/edict/extension/${module}/${module[0].toUpperCase() + module.slice(1)}Extension.java`
  ),
  'edict/digital-assets/xlm/soroban/src/main/java/org/exploit/edict/extension/soroban/SorobanExtension.java'
];

for (const path of extensionSources) upstream[path] = digest(readFileSync(join(keeper, path)));

const paymentContract =
  'features/agentic-payments/src/main/kotlin/org/exploit/keeper/payment/constant/PaymentPolicyTypes.kt';

record(join(snapshot, 'PaymentPolicyTypes.kt'), paymentContract);

const paymentReader =
  'edict/agentic-payments/src/main/java/org/exploit/edict/format/payment/util/PaymentRequestReader.java';

upstream[paymentReader] = digest(readFileSync(join(keeper, paymentReader)));

const fixtures = join(hub, 'frontend/tests/fixtures/edict');

mkdirSync(fixtures, { recursive: true });

for (const name of readdirSync(join(keeper, 'edict/src/test/resources/examples')).sort()) {
  if (name.endsWith('.edict')) {
    const path = 'edict/src/test/resources/examples/' + name;

    copyFileSync(join(keeper, path), join(fixtures, name));
    record(join(fixtures, name), path);
  }
}

writeFileSync(
  manifest,
  JSON.stringify({ source: grammar, antlr: '4.13.2', sha256: digest(readFileSync(target)), files, upstream }, null, 2) +
    '\n'
);
console.log('Updated Edict grammar, TypeScript parser, Keeper input contracts and example corpus.');
