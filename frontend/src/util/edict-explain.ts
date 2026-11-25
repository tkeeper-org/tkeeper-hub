import {
  EDICT_REQUEST_PREFIX,
  EDICT_LABEL_SEPARATORS,
  EDICT_WHITESPACE_RUN,
  EDICT_NUMERIC_PREFIX
} from '../constant/edict.ts';
import { BUILDER_CAMEL_WORDS } from '../constant/policy-builder.ts';
import { FIRST_CHARACTER } from '../constant/text.ts';
import type { EdictNode, EdictPhrase } from '../model/edict.ts';
import { child, children, terminals, unquote } from '../language/edict/parser.ts';

export function edictLabel(value: string): string {
  return value
    .replace(EDICT_REQUEST_PREFIX, '')
    .replaceAll('`', '')
    .replace(BUILDER_CAMEL_WORDS, '$1 $2')
    .replaceAll(EDICT_LABEL_SEPARATORS, ' ')
    .replace(FIRST_CHARACTER, (value) => value.toUpperCase());
}

const phrase = (text: string, exact = true): EdictPhrase => ({ text, exact });

export function explainEdictExpression(node: EdictNode, depth = 0, external = new Set<string>()): EdictPhrase {
  if (depth > 64) return phrase(node.text, false);

  const nested = node.children.filter((item) => item.kind !== 'token' && item.kind !== 'comparisonOperator');

  const read = (item: EdictNode) => explainEdictExpression(item, depth + 1, external);

  const scalar = (value: EdictPhrase) => value.exact && !value.children?.length;

  const conditionGroup =
    node.kind === 'whenExpression' || (['orExpression', 'andExpression'].includes(node.kind) && nested.length > 1);

  if (conditionGroup) {
    const list = node.kind === 'whenExpression' ? children(node, 'expression') : nested;

    return {
      text: node.kind === 'orExpression' ? 'At least one of these conditions' : 'All of these conditions',
      exact: true,
      join: node.kind === 'orExpression' ? 'any' : 'all',
      children: list.map(read)
    };
  }

  if (node.kind === 'comparison' && nested.length === 2) {
    const left = read(nested[0]);
    const right = read(nested[1]);
    const operator = child(node, 'comparisonOperator')?.text.replaceAll(EDICT_WHITESPACE_RUN, ' ');

    const nullComparison = scalar(left) && nested[1].text === 'null' && (operator === '==' || operator === '!=');

    if (nullComparison) return phrase(`${left.text} is ${operator === '!=' ? 'present' : 'absent or null'}`);

    const words: Record<string, string> = {
      '==': 'is',
      '!=': 'is not',
      '<': 'is less than',
      '<=': 'is at most',
      '>': 'is greater than',
      '>=': 'is at least',
      in: 'is in',
      'not in': 'is not in'
    };
    const knownComparison = operator && words[operator] && scalar(left) && scalar(right);

    if (knownComparison) return phrase(`${left.text} ${words[operator]} ${right.text}`);
  }

  if (node.kind === 'unary' && terminals(node).length) {
    const operators = terminals(node).map((item) => item.text);
    const operand = nested[0] && read(nested[0]);

    if (operand?.exact && operators.length === 1) {
      if (operators[0] === 'not')
        return { text: 'This condition must not match', exact: true, children: [operand], join: 'all' };
      if (scalar(operand)) return phrase(`${operators[0]}(${operand.text})`);
    }
  }

  if (['addition', 'multiplication'].includes(node.kind) && nested.length > 1) {
    const values = nested.map(read);

    if (values.every(scalar))
      return phrase(
        values.map((value, index) => `${index ? terminals(node)[index - 1]?.text + ' ' : ''}(${value.text})`).join(' ')
      );
  }
  if (node.kind === 'primary' && !nested.length) {
    const value = terminals(node)[0]?.text ?? '';

    if (value.startsWith('"')) return phrase('“' + unquote(value) + '”');
    if (EDICT_NUMERIC_PREFIX.test(value)) return phrase(value);
    if (value === 'true') return phrase('Always true');
    if (value === 'false') return phrase('Never true');
    if (value === 'null') return phrase('Absent');

    return phrase(edictLabel(value));
  }
  if (node.kind === 'listLiteral') {
    const values = children(node, 'expression').map(read);

    return values.every(scalar)
      ? phrase(values.length ? '[' + values.map((value) => value.text).join(', ') + ']' : 'an empty list')
      : phrase(node.text, false);
  }
  if (node.kind === 'postfix') {
    const base = child(node, 'primary');

    if (!base) return phrase(node.text, false);

    let value = read(base);
    let path = base.text;
    let simplePath = base.kind === 'primary' && !base.children.some((item) => item.kind !== 'token');
    let member = '';
    const suffixes = children(node, 'suffix');

    for (const [index, suffix] of suffixes.entries()) {
      const field = child(suffix, 'memberName');

      if (field) {
        if (!value.exact) return phrase(node.text, false);

        member = field.text;
        path += '.' + member;

        if (suffixes[index + 1] && terminals(suffixes[index + 1])[0]?.text === '(') continue;
        if (!simplePath) return phrase(node.text, false);

        value = phrase(edictLabel(path));

        continue;
      }
      if (terminals(suffix)[0]?.text === '[') {
        const lookup = child(suffix, 'expression');
        const index = lookup && read(lookup);

        value =
          index && scalar(index) && scalar(value) ? phrase(`${value.text} at ${index.text}`) : phrase(node.text, false);
        simplePath = false;

        continue;
      }

      const args = child(suffix, 'argumentList');
      const values = args ? children(args, 'expression') : [];
      const lambda = values[0] && terminals(values[0]).some((item) => item.text === '->');
      const body = lambda ? children(values[0], 'expression')[0] : values[0];
      const condition = body && read(body);

      if (!scalar(value)) return phrase(node.text, false);

      if (simplePath && external.has(path)) {
        const inputs = values.map(read);

        value = phrase(
          `${edictLabel(base.text)} accepts ${edictLabel(member).toLowerCase()}${inputs.length ? ` (${inputs.map((item) => item.text).join(', ')})` : ''}`,
          inputs.every(scalar)
        );
      } else if (member === 'all' || member === 'any')
        value = {
          text: `${member === 'all' ? 'Every item' : 'At least one item'} in ${value.text}`,
          exact: true,
          children: condition ? [condition] : [],
          join: 'all',
          notes: [
            member === 'all'
              ? 'An empty list satisfies this condition.'
              : 'An empty list does not satisfy this condition.'
          ]
        };
      else if (member === 'count')
        value = phrase(
          `${condition ? 'Number of matching items' : 'Number of items'} in ${value.text}${condition ? ` (${condition.text})` : ''}`,
          !condition || scalar(condition)
        );
      else if (member === 'sum')
        value = phrase(
          `Total of ${condition?.text ?? value.text}${condition ? ` over ${value.text}` : ''}`,
          !condition || scalar(condition)
        );
      else if (member === 'filter')
        value = phrase(
          `Items in ${value.text} where ${condition?.text ?? 'the condition matches'}`,
          Boolean(condition && scalar(condition))
        );
      else if (member === 'map')
        value = phrase(
          `${condition?.text ?? 'Calculated values'} for each item in ${value.text}`,
          Boolean(condition && scalar(condition))
        );
      else if (['keys', 'values', 'entries'].includes(member))
        value = phrase(`${edictLabel(member)} of ${value.text} in sorted-key order`);
      else if (!member && base.text === 'integer')
        value = phrase(`Exact whole-number value of ${condition?.text ?? ''}`, Boolean(condition && scalar(condition)));
      else if (!member && base.text === 'divide') {
        const parts = values.length === 4 ? values.map(read) : [];

        value =
          parts.length === 4 && parts.every(scalar)
            ? phrase(
                `${parts[0].text} divided by ${parts[1].text}, rounded to ${parts[2].text} decimal places using ${parts[3].text}`
              )
            : phrase(node.text, false);
      } else value = phrase(node.text, false);

      if (!value.exact) return phrase(node.text, false);

      simplePath = false;
      member = '';
    }

    return value;
  }

  if (nested.length === 1) return read(nested[0]);

  return phrase(node.text, false);
}
