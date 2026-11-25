import type { EdictNode } from '../model/edict.ts';
import type { EdictWireShape, EdictWireStruct } from '../model/edict-interface.ts';
import { child, children, fieldName, parseEdict, terminals } from '../language/edict/parser.ts';
import { findEdictNode } from './edict-record.ts';
import { EDICT_ABI_MODULES } from '../constant/edict-wire.ts';

export function edictWireShape(node: EdictNode): EdictWireShape {
  const tokens = terminals(node);
  const dimensions: string[] = [];

  for (let index = 0; index < tokens.length; index++)
    if (tokens[index].text === '[')
      dimensions.push(tokens[index + 1]?.text === ']' ? '' : (tokens[index + 1]?.text ?? ''));

  return {
    name: child(node, 'qualifiedName')?.text ?? '',
    arguments: children(node, 'wireType').map(edictWireShape),
    dimensions,
    optional: tokens.at(-1)?.text === '?'
  };
}

export function parseEdictWire(source: string): EdictWireShape | null {
  const parsed = parseEdict(
    `authority "wire" {\ncontract c: evm {\nfn f(value: ${source})\n}\npolicy "p" {\ndefault deny\n}\n}`
  );
  const node = parsed.document && findEdictNode(parsed.document.node, 'wireType');

  return !parsed.issues.length && node ? edictWireShape(node) : null;
}

export function writeEdictWire(value: EdictWireShape): string {
  return (
    value.name +
    (value.arguments.length ? '<' + value.arguments.map(writeEdictWire).join(', ') + '>' : '') +
    value.dimensions.map((size) => '[' + size + ']').join('') +
    (value.optional ? '?' : '')
  );
}

export function readEdictWireStruct(node: EdictNode): EdictWireStruct {
  return {
    name: fieldName(child(node, 'memberName')?.text ?? ''),
    fields: children(node, 'wireParameter').map((field) => ({
      name: fieldName(child(field, 'memberName')?.text ?? ''),
      type: child(field, 'wireType')?.text ?? ''
    }))
  };
}

export function readEdictWireType(source: string) {
  const optional = source.startsWith('Option<') && source.endsWith('>');
  const type = optional ? source.slice(7, -1) : source;
  const vector = type.startsWith('Vec<') && type.endsWith('>');
  const array = type.endsWith('[]');

  return { element: vector ? type.slice(4, -1) : array ? type.slice(0, -2) : type, list: vector || array, optional };
}

export function writeEdictWireType(value: ReturnType<typeof readEdictWireType>, module: string): string {
  const type = value.list
    ? EDICT_ABI_MODULES.has(module)
      ? value.element + '[]'
      : `Vec<${value.element}>`
    : value.element;

  return value.optional ? `Option<${type}>` : type;
}
