import { EDICT_IDENTIFIER, EDICT_KEYWORDS } from '../constant/edict.ts';
import type { EdictNode } from '../model/edict.ts';
import { child, children, parseEdict, terminals, unquote } from '../language/edict/parser.ts';

export function edictValueNode(source: string): EdictNode | undefined {
  const document = parseEdict(
    `authority "value" {\nlet value = ${source}\npolicy "value" {\ndefault deny\n}\n}`
  ).document;

  return document?.declarations.find((item) => item.kind === 'binding')?.node;
}

export function edictExpressionNode(source: string): EdictNode | undefined {
  const document = parseEdict(`authority "expression" {\npolicy "expression" {\nallow if (${source})\n}\n}`).document;
  const condition = document?.rules[0]?.condition;

  return condition ? child(condition, 'expression') : undefined;
}

export function findEdictNode(node: EdictNode | undefined, kind: string): EdictNode | undefined {
  if (!node) return;
  if (node.kind === kind) return node;

  for (const nested of node.children) {
    const result = findEdictNode(nested, kind);

    if (result) return result;
  }
}

export function edictRecordValues(node: EdictNode | undefined): Record<string, string> {
  const record = findEdictNode(node, 'recordLiteral');

  return Object.fromEntries(
    (record ? children(record, 'recordField') : []).map((field) => [
      unquote(terminals(field)[0]?.text ?? ''),
      child(field, 'expression')?.text ?? 'null'
    ])
  );
}

export function edictRecordSource(fields: Record<string, string>, indent = '        '): string {
  return (
    '{\n' +
    Object.entries(fields)
      .map(
        ([name, value]) =>
          `${indent}${EDICT_IDENTIFIER.test(name) && !EDICT_KEYWORDS.has(name) ? name : JSON.stringify(name)} = ${value}`
      )
      .join('\n') +
    '\n' +
    indent.slice(0, -4) +
    '}'
  );
}
