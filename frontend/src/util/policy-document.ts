import { CAMEL_CASE_PATTERN } from '../constant/schema.ts';
import { EDICT_LABEL_SEPARATORS } from '../constant/edict.ts';
import { FIRST_CHARACTER } from '../constant/text.ts';
import { isAlias, isMap, LineCounter, parseDocument, stringify, visit } from 'yaml';
import { POLICY_MAX_BYTES } from '../constant/policy.ts';
import { UNSAFE_KEYS } from '../constant/ui.ts';
import { POLICY_EXAMPLE_APPROVER_PUBLIC_KEY, POLICY_EXAMPLE_APPROVER_WARNING } from '../constant/policy-builder.ts';
import { POLICY_INPUT_LABELS } from '../constant/policy-language.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type {
  ParsedPolicyDocument,
  PolicyApprovalExplanation,
  PolicyExplanationModel,
  PolicyExpressionExplanation,
  PolicyRuleExplanation
} from '../model/policy-document.ts';
import type { PolicyFormat, PolicyIssue } from '../model/policy.ts';
import { explainExpression } from './policy-explain.ts';
import { decimalIdentity } from './json-number.ts';

export function policyObject(value: unknown): JsonObject {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? (value as JsonObject) : {};
}

function jsonValue(value: unknown, seen = new Set<object>()): Json {
  if (typeof value === 'bigint') {
    if (value < BigInt(Number.MIN_SAFE_INTEGER) || value > BigInt(Number.MAX_SAFE_INTEGER))
      throw new Error('Quote large integers to preserve every digit in the editor.');

    return Number(value);
  }

  if (value === null || typeof value === 'string') return value;
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value !== 'object' || value === null)
    throw new Error('Use text, numbers, booleans, lists and objects only.');

  const unsupportedPrototype =
    !Array.isArray(value) && Object.getPrototypeOf(value) !== Object.prototype && Object.getPrototypeOf(value) !== null;

  if (unsupportedPrototype) throw new Error('Use standard YAML values; quote dates and tagged values as text.');
  if (seen.has(value)) throw new Error('Recursive YAML aliases cannot be edited as a policy document.');

  seen.add(value);

  const result: Json = Array.isArray(value)
    ? value.map((item) => jsonValue(item, seen))
    : Object.fromEntries(
        Object.entries(value).map(([key, item]) => {
          if (UNSAFE_KEYS.has(key)) throw new Error(`The field name “${key}” is not supported.`);

          return [key, jsonValue(item, seen)];
        })
      );

  seen.delete(value);

  return result;
}

export function parsePolicyDocument(source: string, format: PolicyFormat): ParsedPolicyDocument {
  const issue = (message: string, line?: number): ParsedPolicyDocument => ({
    document: null,
    issues: [{ stage: 'document', message, line }]
  });

  if (!source.trim()) return issue('Add a policy document.', 1);
  if (new TextEncoder().encode(source).length > POLICY_MAX_BYTES) return issue('The policy document exceeds 1024 KB.');

  if (format === 'JSON') {
    try {
      JSON.parse(source);
    } catch (error) {
      return issue(error instanceof Error ? error.message : 'Enter valid JSON.');
    }
  }

  try {
    const lineCounter = new LineCounter();
    const parsed = parseDocument(source, {
      lineCounter,
      uniqueKeys: true,
      intAsBigInt: true,
      strict: true,
      stringKeys: true,
      schema: format === 'JSON' ? 'json' : 'core'
    });

    if (parsed.errors.length)
      return {
        document: null,
        issues: parsed.errors.map((error) => ({
          stage: 'document',
          message: error.message,
          line: error.linePos?.[0]?.line
        }))
      };
    if (parsed.warnings.length) return issue(parsed.warnings[0].message, parsed.warnings[0].linePos?.[0]?.line);
    if (!isMap(parsed.contents)) return issue('A policy document must be an object with named fields.', 1);

    const issues: PolicyIssue[] = [];

    visit(parsed, {
      Scalar(_key, node) {
        const unsafeInteger =
          typeof node.value === 'bigint' &&
          (node.value < BigInt(Number.MIN_SAFE_INTEGER) || node.value > BigInt(Number.MAX_SAFE_INTEGER));

        if (unsafeInteger)
          issues.push({
            stage: 'document',
            message: 'Quote large integers to preserve every digit in the editor.',
            line: node.range ? lineCounter.linePos(node.range[0]).line : undefined
          });

        const inexactNumber =
          typeof node.value === 'number' &&
          (!Number.isFinite(node.value) ||
            decimalIdentity((node.source ?? '').replaceAll('_', '')) !== decimalIdentity(String(node.value)));

        if (inexactNumber) {
          issues.push({
            stage: 'document',
            message: 'Quote this number to preserve every digit in the editor.',
            line: node.range ? lineCounter.linePos(node.range[0]).line : undefined
          });
        }
      },
      Alias(_key, node) {
        if (isAlias(node) && !node.resolve(parsed))
          issues.push({ stage: 'document', message: 'This YAML alias has no matching anchor.' });
      }
    });

    if (issues.length) return { document: null, issues };

    const value = jsonValue(parsed.toJS({ maxAliasCount: 100 }));

    return { document: value as JsonObject, issues: [] };
  } catch (error) {
    return issue(error instanceof Error ? error.message : 'Could not read this policy document.');
  }
}

export function serializePolicyDocument(document: Record<string, unknown>, format: PolicyFormat): string {
  const value = jsonValue(document);

  return format === 'JSON'
    ? JSON.stringify(value, null, 2)
    : stringify(value, { lineWidth: 0, aliasDuplicateObjects: false });
}

export function policyDocumentLine(
  source: string,
  format: PolicyFormat,
  path: Array<string | number>
): number | undefined {
  try {
    const parsed = parseDocument(source, { schema: format === 'JSON' ? 'json' : 'core' });
    const node = parsed.getIn(path, true);

    return node && typeof node === 'object' && 'range' in node && Array.isArray(node.range)
      ? source.slice(0, node.range[0]).split('\n').length
      : undefined;
  } catch {
    return undefined;
  }
}

export function policyLabel(name: string): string {
  return (
    POLICY_INPUT_LABELS[name] ??
    name
      .replace(CAMEL_CASE_PATTERN, '$1 $2')
      .replaceAll(EDICT_LABEL_SEPARATORS, ' ')
      .replace(FIRST_CHARACTER, (first) => first.toUpperCase())
  );
}

export function policyApproverName(alias: string, aliases: JsonObject): string {
  const approver = policyObject(aliases[alias]);
  const displayName = policyObject(approver.metadata).displayName;

  if (typeof displayName === 'string' && displayName.trim()) return displayName;
  if (typeof approver.ref === 'string') return policyLabel(approver.ref.split('@')[0]);

  return policyLabel(typeof approver.id === 'string' ? approver.id : alias);
}

export function explainPolicyExpression(source: string, document: JsonObject): PolicyExpressionExplanation {
  return { source, ...explainExpression(source, document) };
}

function approvalExplanation(value: Json | undefined, aliases: JsonObject): PolicyApprovalExplanation | null {
  if (value === undefined || value === null) return null;

  const approval = policyObject(value);
  const names = Array.isArray(approval.approvers)
    ? approval.approvers.filter((name): name is string => typeof name === 'string')
    : [];
  const threshold = typeof approval.threshold === 'number' ? approval.threshold : 0;

  return {
    threshold,
    approvers: names,
    valid:
      Number.isInteger(threshold) &&
      threshold > 0 &&
      threshold <= names.length &&
      new Set(names).size === names.length &&
      names.every((name) => Object.hasOwn(aliases, name))
  };
}

export function explainPolicyDocument(document: JsonObject): PolicyExplanationModel {
  const policy = policyObject(document.policy);
  const aliases = policyObject(policy.approvers);

  const rules = (effect: 'allow' | 'deny'): PolicyRuleExplanation[] =>
    (Array.isArray(policy[effect]) ? (policy[effect] as Json[]) : []).map((value, index) => {
      const rule = policyObject(value);
      const where = (Array.isArray(rule.where) ? rule.where : [])
        .filter((item): item is string => typeof item === 'string')
        .map((expression) => explainPolicyExpression(expression, document));
      const unless = (Array.isArray(rule.unless) ? rule.unless : [])
        .filter((item): item is string => typeof item === 'string')
        .map((expression) => explainPolicyExpression(expression, document));

      return {
        id: typeof rule.id === 'string' ? rule.id : `Rule ${index + 1}`,
        effect,
        index,
        where,
        unless,
        unconditional:
          where.every((expression) => expression.source.trim() === 'true') &&
          unless.every((expression) => expression.source.trim() === 'false'),
        approvals: approvalExplanation(rule.approvals, aliases)
      };
    });

  const allow = rules('allow');
  const deny = rules('deny');
  const fallback = typeof policy.fallback === 'string' ? policy.fallback.toUpperCase() : '';
  const warnings: string[] = [];

  if (fallback === 'ALLOW')
    warnings.push('Requests with no matching allow or deny rule are allowed without policy approvals.');
  if (!['DENY', 'ALLOW', 'REQUIRES_APPROVAL'].includes(fallback))
    warnings.push('Choose an explicit fallback decision before relying on this policy.');

  for (const rule of [...allow, ...deny]) {
    if (rule.unconditional)
      warnings.push(
        rule.effect === 'allow'
          ? `“${rule.id}” matches every request, subject to any deny rules${rule.approvals ? ' and its approval group' : ', without its own approvals'}.`
          : `“${rule.id}” denies every request.`
      );

    const invalidRuleApprovals = rule.approvals && (rule.effect === 'deny' || !rule.approvals.valid);

    if (invalidRuleApprovals)
      warnings.push(`Review the approval group in “${rule.id}”; its configuration is not valid.`);
  }

  const fallbackApprovals = approvalExplanation(policy.fallbackApprovals, aliases);
  const approvalAliases = [...allow, ...deny]
    .flatMap((rule) => rule.approvals?.approvers ?? [])
    .concat(fallbackApprovals?.approvers ?? []);

  if (approvalAliases.some((alias) => policyObject(aliases[alias]).publicKey64 === POLICY_EXAMPLE_APPROVER_PUBLIC_KEY))
    warnings.push(POLICY_EXAMPLE_APPROVER_WARNING);
  if (fallback === 'REQUIRES_APPROVAL' && !fallbackApprovals?.valid)
    warnings.push('The fallback needs a valid approval group.');

  const untranslatedCount = [...allow, ...deny]
    .flatMap((rule) => [...rule.where, ...rule.unless])
    .filter((expression) => expression.text === null).length;

  return {
    title:
      typeof policyObject(document.metadata).title === 'string'
        ? String(policyObject(document.metadata).title)
        : typeof document.id === 'string'
          ? policyLabel(document.id)
          : 'Policy',
    type: typeof document.type === 'string' ? document.type : '',
    version: typeof document.version === 'string' ? document.version : '',
    fallback,
    fallbackApprovals,
    allow,
    deny,
    warnings,
    approverCount: Object.keys(aliases).length,
    untranslatedCount
  };
}
