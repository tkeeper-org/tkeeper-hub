import { child, parseEdict } from '../language/edict/parser.ts';
import type { EdictNode } from '../model/edict.ts';
import { edictRecordValues, edictValueNode } from './edict-record.ts';

export function policyScenarioDefaults(source: string) {
  const document = parseEdict(source).document;
  const declarations = document?.declarations ?? [];
  const config = edictRecordValues(declarations.find((item) => item.kind === 'configDeclaration')?.node);
  const bindings = new Map(declarations.filter((item) => item.kind === 'binding').map((item) => [item.name, item.value]));
  const comparisons: [string, string][] = [];

  function visit(node: EdictNode) {
    if (node.kind === 'comparison' && child(node, 'comparisonOperator')?.text === '==') {
      const operands = node.children.filter((child) => child.kind !== 'token' && child.kind !== 'comparisonOperator');

      if (operands.length === 2) {
        const [left, right] = operands.map((item) => item.text.trim());
        comparisons.push([left, right], [right, left]);
      }
    }

    node.children.forEach(visit);
  }

  if (document) visit(document.node);

  function literal(expression: string | undefined): string | undefined {
    const source = expression && (bindings.get(expression) ?? expression);

    if (!source || !source.startsWith('"')) return undefined;

    try {
      const value: unknown = JSON.parse(source);
      return typeof value === 'string' ? value : undefined;
    } catch {
      return undefined;
    }
  }

  return {
    config: (name: string) => literal(config[name]),
    catalog: (name: string) => {
      const record = edictRecordValues(edictValueNode(config[name] ?? '{}'));

      return Object.fromEntries(Object.entries(record).map(([key, definition]) => {
        const fields = edictRecordValues(edictValueNode(definition));
        const identity = Object.fromEntries(Object.entries(fields).flatMap(([field, expression]) => {
          const value = literal(expression);
          return value === undefined ? [] : [[field, value]];
        }));

        return [key, identity];
      }));
    },
    suggest: (...paths: string[]): string | undefined => {
      const candidates = new Set<string>();

      for (const [path, expression] of comparisons) {
        if (!paths.some((suffix) => path === suffix || path.endsWith('.' + suffix))) continue;

        const value = literal(expression);
        if (value) candidates.add(value);
      }

      return candidates.size === 1 ? candidates.values().next().value : undefined;
    }
  };
}
