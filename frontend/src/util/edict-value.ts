import { EDICT_FUNCTION_MODE_PREFIX } from '../constant/edict-value.ts';
import type { EdictCalculationDraft } from '../model/edict-value.ts';
import { child, children, terminals } from '../language/edict/parser.ts';
import { edictExpressionNode } from './edict-record.ts';

export function readEdictCalculation(source: string): EdictCalculationDraft {
  const result: EdictCalculationDraft = {
    operation: 'expression',
    arguments: [],
    collection: '',
    parameter: 'item',
    projection: ''
  };
  let node = edictExpressionNode(source);

  while (node) {
    const nested = node.children.filter((item) => item.kind !== 'token');

    if (['addition', 'multiplication'].includes(node.kind) && nested.length === 2)
      return { ...result, operation: terminals(node)[0].text, arguments: nested.map((item) => item.text) };

    if (node.kind === 'postfix') {
      const suffixes = children(node, 'suffix');
      const args = suffixes.at(-1) && child(suffixes.at(-1)!, 'argumentList');
      const argumentsList = args ? children(args, 'expression') : [];
      const member = suffixes.at(-2) && child(suffixes.at(-2)!, 'memberName');

      if (member && ['sum', 'count'].includes(member.text)) {
        const lambda = argumentsList[0];

        return {
          ...result,
          operation: member.text,
          collection: node.text.slice(0, suffixes.at(-2)!.from - node.from),
          parameter:
            lambda && terminals(lambda).some((item) => item.text === '->') ? terminals(lambda)[0].text : 'item',
          projection: (lambda && children(lambda, 'expression')[0]?.text) || ''
        };
      }
      if (suffixes.length === 1 && terminals(suffixes[0])[0]?.text === '(') {
        const name = child(node, 'primary')?.text ?? '';

        return {
          ...result,
          operation: ['integer', 'divide'].includes(name) ? name : 'fn:' + name,
          arguments: argumentsList.map((item) => item.text)
        };
      }
    }

    node = nested.length === 1 ? nested[0] : undefined;
  }

  return result;
}

export function writeEdictCalculation(value: EdictCalculationDraft): string {
  if (value.operation === 'sum' || value.operation === 'count')
    return value.collection
      ? `${value.collection}.${value.operation}(${value.projection ? `${value.parameter} -> (${value.projection})` : ''})`
      : '';
  if (['+', '-', '*', '/', '%'].includes(value.operation))
    return `(${value.arguments[0] ?? ''}) ${value.operation} (${value.arguments[1] ?? ''})`;

  return `${value.operation.replace(EDICT_FUNCTION_MODE_PREFIX, '')}(${value.arguments.join(', ')})`;
}
