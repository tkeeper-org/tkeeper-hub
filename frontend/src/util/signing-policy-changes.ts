import type { EdictAnalysis, EdictDocument, EdictNode, EdictRule } from '../model/edict.ts';
import type { OperationPolicy } from '../model/hub.ts';
import type { PolicySource } from '../model/policy.ts';
import type { SigningPolicyChange, SigningRuleChange } from '../model/review.ts';
import { child, children } from '../language/edict/parser.ts';
import { analyzeEdict } from './edict-language.ts';

export function policyName(policy: OperationPolicy): string {
  if (policy.reference === 'arbitrary') return 'Raw data signing';

  return policy.id ?? 'Signing policy';
}

export function signingPolicyChanges(before: OperationPolicy[] | null, after: OperationPolicy[]): SigningPolicyChange[] {
  if (!before) return after.map((policy) => ({ kind: 'proposed', after: policy }));

  const previous = new Map(before.map((policy) => [policy.reference, policy]));
  const exact = new Set(after.map((policy) => policy.reference));
  const replaced = new Map(before.filter((policy) => policy.id && !exact.has(policy.reference)).map((policy) => [policy.id, policy]));
  const changes: SigningPolicyChange[] = [];

  for (const policy of after) {
    const same = previous.get(policy.reference);
    const old = same ?? replaced.get(policy.id);
    const kind = same ? 'unchanged' : old ? 'updated' : 'added';

    if (old) previous.delete(old.reference);
    if (policy.id) replaced.delete(policy.id);

    changes.push({ kind, before: old, after: policy });
  }

  for (const policy of previous.values()) changes.push({ kind: 'removed', before: policy });

  return changes;
}

export function signingRuleChanges(before: PolicySource, after: PolicySource) {
  if (before.format !== 'EDICT' || after.format !== 'EDICT') return null;

  const old = analyzeEdict(before.source);
  const next = analyzeEdict(after.source);

  if (!comparable(old) || !comparable(next)) return null;

  const previous = new Map(old.document.rules.map((rule) => [ruleKey(rule), rule]));
  const changes: SigningRuleChange[] = [];

  for (const rule of next.document.rules) {
    const key = ruleKey(rule);
    const earlier = previous.get(key);

    previous.delete(key);

    if (!earlier) changes.push({ kind: 'added', after: rule });
    else if (nodeSource(earlier.node) !== nodeSource(rule.node))
      changes.push({ kind: 'updated', before: earlier, after: rule });
  }

  for (const rule of previous.values()) changes.push({ kind: 'removed', before: rule });

  const settingsChanged = settingsTokens(old) !== settingsTokens(next);
  const nextKeys = new Set(next.document.rules.map(ruleKey));
  const beforeOrder = old.document.rules.map(ruleKey).filter((key) => nextKeys.has(key));
  const beforeKeys = new Set(beforeOrder);
  const afterOrder = next.document.rules.map(ruleKey).filter((key) => beforeKeys.has(key));
  const orderChanged = beforeOrder.some((key, index) => key !== afterOrder[index]);

  return { changes, settingsChanged, orderChanged, before: old.document, after: next.document };
}

export function changedSigningConditions(before: EdictRule, after: EdictRule) {
  if (!before.condition || !after.condition || before.effect !== after.effect || before.requirement !== after.requirement) return null;

  const previous = conditions(before.condition);
  const next = conditions(after.condition);
  const previousOrder = [...previous.keys()].filter((key) => next.has(key));
  const nextOrder = [...next.keys()].filter((key) => previous.has(key));

  if (previousOrder.some((key, index) => key !== nextOrder[index])) return null;

  const removed = [...previous].filter(([key]) => !next.has(key)).map(([, node]) => node);
  const added = [...next].filter(([key]) => !previous.has(key)).map(([, node]) => node);

  if (!removed.length && !added.length) return null;

  return { removed, added, unchanged: previousOrder.length };
}

function conditions(condition: EdictNode): Map<string, EdictNode> {
  const when = child(condition, 'whenExpression');
  const clauses = children(when ?? condition, 'expression');
  const counts = new Map<string, number>();

  return new Map(clauses.map((clause) => {
    const source = nodeSource(clause);
    const count = (counts.get(source) ?? 0) + 1;

    counts.set(source, count);

    return [`${count}:${source}`, clause];
  }));
}

function ruleKey(rule: EdictRule): string {
  return rule.effect === 'default' ? 'default' : `rule:${rule.label}`;
}

function comparable(analysis: EdictAnalysis): analysis is EdictAnalysis & { document: EdictDocument } {
  if (!analysis.document || analysis.issues.some(({ stage }) => stage === 'syntax')) return false;

  return new Set(analysis.document.rules.map(ruleKey)).size === analysis.document.rules.length;
}

function nodeSource(root: EdictNode): string {
  const tokens: string[] = [];

  function collect(node: EdictNode) {
    if (node.kind === 'token') tokens.push(node.text);
    else node.children.forEach(collect);
  }

  collect(root);

  return JSON.stringify(tokens);
}

function settingsTokens(analysis: EdictAnalysis & { document: EdictDocument }): string {
  const { rules, properties } = analysis.document;
  const metadata = properties.filter(({ name }) => ['version', 'title', 'description'].includes(name));
  const omitted = [...rules, ...metadata].sort((left, right) => left.from - right.from);
  const tokens: string[] = [];
  let index = 0;

  for (const token of analysis.tokens) {
    if (token.kind === 'comment') continue;

    while (omitted[index] && omitted[index].to <= token.from) index++;

    if (!omitted[index] || token.from < omitted[index].from) tokens.push(token.text);
  }

  return JSON.stringify(tokens);
}
