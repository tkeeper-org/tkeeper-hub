import { EDICT_MIXED_CASE_ADDRESS, EDICT_CONFIG_FIELDS, EDICT_DECLARED_INPUTS, EDICT_KEYWORDS } from '../constant/edict.ts';
import { EDICT_EVM_ADDRESS } from '../constant/edict-wire.ts';
import type { EdictDeclaration, EdictDocument, EdictNode } from '../model/edict.ts';
import { child, children, parseEdict, terminals, unquote } from '../language/edict/parser.ts';

export function edictText(value: string): string {
  return JSON.stringify(value);
}

export function normalizeEdictAddresses(source: string): string {
  if (!EDICT_MIXED_CASE_ADDRESS.test(source)) return source;

  const document = parseEdict(source).document;

  if (document?.intent !== 'evm.transaction') return source;

  const edits = document.declarations
    .filter((item) => item.kind === 'extensionDeclaration' && terminals(item.node)[3]?.text === 'evm')
    .flatMap((item) =>
      children(item.node, 'extensionItem').flatMap((item) => {
        const property = child(item, 'property');
        const expression = property && child(property, 'expression');

        if (!expression || terminals(property!)[0]?.text !== 'address') return [];

        const value = unquote(expression.text);

        return EDICT_EVM_ADDRESS.test(value) && value !== value.toLowerCase()
          ? [{ ...expression, text: edictText(value.toLowerCase()) }]
          : [];
      })
    );

  return editEdict(source, edits);
}

export function createEdict(intent = 'custom', id = 'new-authority'): string {
  const config = EDICT_CONFIG_FIELDS[intent]?.map((field) => `        ${field.name} = ${field.initial}`).join('\n');

  const declared = EDICT_DECLARED_INPUTS[intent];
  const settings = config ? `\n    config {\n${config}\n    }\n` : '';
  const input = declared ? `\n    input ${declared.name} {\n${declared.fields}    }\n` : '';

  return `language "edict-v1"\n\nauthority ${edictText(id)} {\n    intent = ${edictText(intent)}\n    version = "1"\n${settings}${input}\n    policy "request-rules" {\n        default deny\n    }\n}\n`;
}

export function editEdict(source: string, edits: Array<{ from: number; to: number; text: string }>): string {
  let boundary = source.length;

  for (const edit of [...edits].sort((a, b) => b.from - a.from)) {
    if (edit.from < 0 || edit.to < edit.from)
      throw new Error('The policy changed. Reopen this field before applying it.');
    if (edit.to > boundary) throw new Error('The policy changed. Reopen this field before applying it.');

    source = source.slice(0, edit.from) + edit.text + source.slice(edit.to);
    boundary = edit.from;
  }

  return source;
}

export function setEdictProperty(source: string, document: EdictDocument, name: string, value: string): string {
  if (name === 'id') {
    const token = terminals(document.node).find((token) => token.text.startsWith('"'));

    if (!token) throw new Error('Complete the authority declaration first.');

    return editEdict(source, [{ ...token, text: edictText(value) }]);
  }

  const property = document.properties.find((item) => item.name === name);
  const expression = property && child(property.node, 'expression');

  if (expression) return editEdict(source, [{ ...expression, text: edictText(value) }]);

  const open = child(document.node, 'objectOpen');

  if (!open) throw new Error('Complete the authority declaration first.');

  return editEdict(source, [{ from: open.to, to: open.to, text: `    ${name} = ${edictText(value)}\n` }]);
}

export function setEdictVersion(source: string, version: string): string {
  const parsed = parseEdict(source);

  if (!parsed.document || parsed.issues.length) throw new Error('Correct the policy before creating a new version.');

  return setEdictProperty(source, parsed.document, 'version', version);
}

export function appendEdictDeclaration(source: string, document: EdictDocument, declaration: string): string {
  const at = document.policy?.from ?? Math.max(0, document.node.to - 1);

  return editEdict(source, [{ from: at, to: at, text: declaration.trim() + '\n\n    ' }]);
}

export function appendEdictRule(source: string, document: EdictDocument, rule: string): string {
  if (!document.policy) throw new Error('Add a policy block before adding a rule.');

  const at = terminals(document.policy).at(-1)!.from;

  return editEdict(source, [{ from: at, to: at, text: `    ${rule.trim().replaceAll('\n', '\n    ')}\n    ` }]);
}

export function replaceEdictNode(source: string, node: EdictNode, text: string): string {
  return editEdict(source, [{ ...node, text }]);
}

export function replaceEdictDeclaration(
  source: string,
  document: EdictDocument,
  declaration: EdictDeclaration | undefined,
  text: string
): string {
  return declaration
    ? replaceEdictNode(source, declaration.node, text)
    : appendEdictDeclaration(source, document, text);
}

export function edictFieldSource(name: string, type: string, defaultSource?: string, jsonName?: string): string {
  const escaped = EDICT_KEYWORDS.has(name) ? '`' + name + '`' : name;
  const alias = jsonName === undefined ? '' : ` as ${edictText(jsonName)}`;

  return `${escaped}: ${type}${alias}${defaultSource?.trim() ? ' = ' + defaultSource : ''}`;
}

export function switchEdictIntent(
  source: string,
  document: EdictDocument,
  intent: string,
  drafts: Map<string, string>
): string {
  if (intent === document.intent) return source;

  drafts.set(document.intent, source);

  let next = drafts.get(intent) ?? createEdict(intent);

  for (const [key, value] of Object.entries({
    id: document.id,
    version: document.version,
    title: document.title,
    description: document.description
  })) {
    const parsed = parseEdict(next).document;
    const canUpdateProperty = parsed && (value || document.properties.some((property) => property.name === key));

    if (canUpdateProperty) next = setEdictProperty(next, parsed, key, value);
  }

  return next;
}
