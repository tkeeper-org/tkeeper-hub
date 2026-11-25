import { EDICT_INTENTS, EDICT_NATIVE_UNITS } from '../constant/edict.ts';
import { EDICT_TEMPLATES } from '../constant/edict-templates.ts';
import { EDICT_AUTHORING_CONTRACT, EDICT_AUTHORING_INPUTS, EDICT_AUTHORING_WORKFLOW } from '../constant/edict-instructions.ts';
import { EDICT_ABI_MODULES, EDICT_NATIVE_MODULES, EDICT_WIRE_TYPES } from '../constant/edict-wire.ts';
import nativeTypes from '../constant/edict-native-types.json' with { type: 'json' };
import nativeCallTypes from '../constant/edict-native-call-types.json' with { type: 'json' };
import nativeNamedTypes from '../constant/edict-native-named-types.json' with { type: 'json' };
import grammar from '../../grammar/source.json' with { type: 'json' };
import { downloadText } from './download.ts';
import { edictFunctions } from './edict-functions.ts';

export async function edictInstructions(intent: string, modules?: string[]): Promise<string> {
  const docs = (await import('../constant/edict-docs.json', { with: { type: 'json' } })).default;
  const selected = EDICT_INTENTS.find((item) => item.id === intent);

  if (!selected) throw new Error('Choose a signing intent first.');

  const module = EDICT_NATIVE_MODULES[intent];
  const template = EDICT_TEMPLATES.filter((item) => item.type === intent)
    .map((item) => '```edict\n' + item.source + '```')
    .join('\n\n');
  const reference = docs.intents[intent as keyof typeof docs.intents];
  const functions = edictFunctions(intent, modules);

  return `# TKeeper Edict reference: ${selected.label}

## Task and response

${EDICT_AUTHORING_WORKFLOW}

## Edict behavior

${EDICT_AUTHORING_CONTRACT}

## Contract

Intent: ${intent}
Language: edict-v1
Grammar SHA-256: ${grammar.sha256}
${EDICT_AUTHORING_INPUTS[intent] ?? EDICT_NATIVE_UNITS[intent]}
${module ? `\nWire types for ${module}: ${EDICT_WIRE_TYPES[module].join(', ')}. Local structs can nest. ${EDICT_ABI_MODULES.has(module) ? 'Local structs map to ABI tuples; arrays may have a fixed size or use [].' : 'Use Vec<T> for lists and Option<T> for optional values.'}${module === 'solana' ? ' Borsh also supports array dimensions. Instruction discriminators and ordered account roles are required.' : ''}\n` : ''}
${module ? 'Contract/program declarations expose their methods automatically, with direct parameter fields: token.transfer.amount. Do not add separate input aliases. EVM and TRON methods become optional when more than one method is declared; guard the method against null before reading it. Solana and Soroban methods expose lists, including an empty list when absent.' : ''} Native helper annotations use the intent's registered types. An immutable value checked against null is narrowed only on that execution path.

The following JSON describes input types and compiler defaults; it is reference data, not the .edict document to return. Defaults describe absent decoded values, not the business limits to choose for my policy.

Available native inputs without contract/program declarations:

\`\`\`json
${JSON.stringify((nativeTypes as Record<string, unknown>)[intent], null, 2)}
\`\`\`

Registered native types for helper annotations:

\`\`\`json
${JSON.stringify((nativeNamedTypes as Record<string, unknown>)[intent], null, 2)}
\`\`\`
${module ? `\nWith native call declarations, the native inputs switch to the transaction facts below plus the declared method namespaces. These inputs replace the ordinary native roots above. Transaction uses this binding's transaction type, and a method's parameter type comes from its declaration, such as token.transfer:\n\n\`\`\`json\n${JSON.stringify((nativeCallTypes as Record<string, unknown>)[intent], null, 2)}\n\`\`\`\n` : ''}
${intent.endsWith('.mandate') ? '\nThe names in merchants and methods come from config.merchants and config.methods. Use payment.amount, payment.currency and payment.instrument for the current action. The purchases list covers the whole request. Use p.payment.amount for each purchase p. Check request.allAmountsKnown before applying a total.\n' : ''}

## Functions for this intent

Use the listed host functions, built-in collection operations, declared helpers, and requests declared in a PDP block. Do not use functions from another intent. Example variable names must be replaced with declared inputs or parameters. Time.now() cannot appear in constants or defaults.
${functions.some((fn) => fn.module === 'payment') ? '\nInside policy rules, the payment input shadows the payment function namespace. Call payment.minorUnits, payment.currencyScale or payment.matchesIdentity from a helper whose parameters use another name, such as value: Payment.\n' : ''}

${functions.map((fn) => `- ${fn.signature}\n  ${fn.detail}\n  Example: ${fn.insert}`).join('\n')}

## Complete examples

These are examples for the selected intent. Adapt their values and rules to my requirements.

${template}

## Check the policy in Hub

Paste the document into Write and review its rules in Understand. Simulate checks the current source, including unsaved edits. Review the decision, matching rules and approval thresholds. Hub skips external PDP calls during simulation and assumes true for those checks. Check the real PDP behavior separately before publishing.

## Reference material

The guides below cover the language and related intents. Use the selected intent's input contract and the function list above when applying them. Their example values are not my requirements.

<reference_material>

## Intent reference

Source: ${reference.path}

${reference.text}

## Language reference

${docs.common.map((document) => `Source: ${document.path}\n\n${document.path.endsWith('bytes-time-and-functions.md') ? document.text.split('## Protocol functions')[0] : document.text}`).join('\n\n')}

## Grammar

\`\`\`antlr
${docs.grammar.text}
\`\`\`

</reference_material>
`;
}

export async function downloadEdictInstructions(intent: string, modules?: string[]): Promise<void> {
  downloadText(
    await edictInstructions(intent, modules),
    `tkeeper-${intent.replaceAll('.', '-')}-instructions.md`,
    'text/markdown;charset=utf-8'
  );
}
