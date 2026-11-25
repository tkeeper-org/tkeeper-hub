import { EDICT_WHITESPACE_RUN, EDICT_APPROVAL_GROUP } from '../constant/edict.ts';
import type { EdictConditionDraft, EdictRuleDraft } from '../model/edict-builder.ts';
import type { EdictNode, EdictRule } from '../model/edict.ts';
import { child, children, terminals } from '../language/edict/parser.ts';
import { edictText } from './edict-document.ts';

export function readEdictCondition(node: EdictNode): EdictConditionDraft {
  const nested = node.children.filter((item) => item.kind !== 'token' && item.kind !== 'comparisonOperator');

  if (node.kind === 'whenExpression') {
    return { kind: 'group', join: 'and', items: children(node, 'expression').map(readEdictCondition) };
  }

  if (['orExpression', 'andExpression'].includes(node.kind) && nested.length > 1) {
    return { kind: 'group', join: node.kind === 'orExpression' ? 'or' : 'and', items: nested.map(readEdictCondition) };
  }
  if (node.kind === 'comparison' && nested.length === 2)
    return {
      kind: 'comparison',
      left: nested[0].text,
      operator: child(node, 'comparisonOperator')?.text.replaceAll(EDICT_WHITESPACE_RUN, ' ') ?? '==',
      right: nested[1].text
    };

  if (node.kind === 'postfix') {
    const suffixes = children(node, 'suffix');
    const method = suffixes.at(-2) && child(suffixes.at(-2)!, 'memberName')?.text;
    const argumentsNode = suffixes.at(-1) && child(suffixes.at(-1)!, 'argumentList');
    const lambda = argumentsNode && children(argumentsNode, 'expression')[0];
    const body = lambda && children(lambda, 'expression')[0];
    const collectionLambda =
      (method === 'all' || method === 'any') && lambda && body && terminals(lambda).some((item) => item.text === '->');

    if (collectionLambda) {
      return {
        kind: 'collection',
        collection: node.text.slice(0, suffixes.at(-2)!.from - node.from).trim(),
        operation: method,
        parameter: terminals(lambda)[0].text,
        condition: readEdictCondition(body)
      };
    }
  }

  if (nested.length === 1 && !(['postfix', 'unary'].includes(node.kind) && terminals(node).length))
    return readEdictCondition(nested[0]);

  return { kind: 'expression', source: node.text };
}

export function writeEdictCondition(condition: EdictConditionDraft): string {
  if (condition.kind === 'expression') return condition.source.trim();
  if (condition.kind === 'comparison') return `${condition.left} ${condition.operator} ${condition.right}`;
  if (condition.kind === 'collection')
    return `${condition.collection}.${condition.operation}(${condition.parameter} -> (${writeEdictCondition(condition.condition)}))`;

  return condition.items.map((item) => '(' + writeEdictCondition(item) + ')').join(` ${condition.join} `);
}

export function validEdictCondition(condition: EdictConditionDraft): boolean {
  if (condition.kind === 'expression') return Boolean(condition.source.trim());
  if (condition.kind === 'comparison') return Boolean(condition.left.trim() && condition.right.trim());
  if (condition.kind === 'collection')
    return Boolean(
      condition.collection.trim() && condition.parameter.trim() && validEdictCondition(condition.condition)
    );

  return condition.items.length > 0 && condition.items.every(validEdictCondition);
}

export function readEdictRule(rule?: EdictRule): EdictRuleDraft {
  const requirement = rule?.requirement;
  const group = requirement && EDICT_APPROVAL_GROUP.exec(requirement);

  return {
    effect: rule?.effect === 'deny' ? 'deny' : rule?.effect === 'require' ? 'require' : 'allow',
    label: rule && rule.effect !== 'require' ? rule.label : '',
    condition: rule?.condition ? readEdictCondition(rule.condition) : { kind: 'group', join: 'and', items: [] },
    unconditional: Boolean(rule && !rule.condition),
    approvers: group ? group[2].split(',').map((name) => name.trim()) : requirement ? [requirement] : [],
    threshold: group ? group[1] : '1'
  };
}

export function writeEdictRequirement(approvers: string[], threshold: string): string {
  return approvers.length === 1 && threshold === '1' ? approvers[0] : `${threshold} of [${approvers.join(', ')}]`;
}

export function writeEdictRule(rule: EdictRuleDraft): string {
  const effect =
    rule.effect === 'require'
      ? 'require ' + writeEdictRequirement(rule.approvers, rule.threshold)
      : `${rule.effect}${rule.label.trim() ? ' ' + edictText(rule.label.trim()) : ''}`;

  if (rule.unconditional && rule.effect === 'require') return effect;

  const condition = rule.unconditional ? 'true' : writeEdictCondition(rule.condition);

  return `${effect} if (${condition})`;
}
