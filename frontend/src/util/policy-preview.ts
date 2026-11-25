import { POLICY_EXACT_NUMERIC_TYPES } from '../constant/policy-function-form.ts';
import { BUILDER_DECIMAL, BUILDER_INTEGER } from '../constant/policy-builder.ts';
import type { BuilderCondition, BuilderField, PolicyBuilderModel } from '../model/policy-builder.ts';
import type { PolicyPreview } from '../model/policy-preview.ts';

function inputValue(field: BuilderField, value: string | undefined): string {
  if (value === undefined || value === '') {
    if (field.required) throw new Error(`Enter ${field.name} to try this example.`);
    else if (field.hasDefault) value = field.defaultValue;
    else throw new Error(`This preview needs a value for ${field.name}. Keeper handles omitted optional fields.`);
  }

  if (value.length > 512) throw new Error(`Use a shorter value for ${field.name} in this preview.`);

  const invalidBoolean = field.type === 'bool' && value !== 'true' && value !== 'false';

  if (invalidBoolean) throw new Error(`Choose yes or no for ${field.name}.`);
  if (field.type === 'decimal' && !BUILDER_DECIMAL.test(value))
    throw new Error(`Enter an exact amount for ${field.name}, such as 10.50.`);

  const invalidInteger = (field.type === 'int' || field.type === 'bigint') && !BUILDER_INTEGER.test(value);

  if (invalidInteger) throw new Error(`Enter a whole number for ${field.name}.`);

  const integerOutOfRange = field.type === 'int' && (BigInt(value) < -(2n ** 63n) || BigInt(value) >= 2n ** 63n);

  if (integerOutOfRange) throw new Error(`${field.name} is outside the signed 64-bit range.`);

  return value;
}

export function compareExactAmounts(left: string, right: string): number {
  if (!BUILDER_DECIMAL.test(left) || !BUILDER_DECIMAL.test(right))
    throw new Error('Use ordinary decimal amounts of up to 512 characters.');
  if (left.length > 512 || right.length > 512) throw new Error('Use ordinary decimal amounts of up to 512 characters.');

  const [leftWhole, leftFraction = ''] = left.split('.');
  const [rightWhole, rightFraction = ''] = right.split('.');
  const scale = Math.max(leftFraction.length, rightFraction.length);

  const scaled = (whole: string, fraction: string) => BigInt(`${whole}${fraction.padEnd(scale, '0')}`);

  const a = scaled(leftWhole, leftFraction);
  const b = scaled(rightWhole, rightFraction);

  return a < b ? -1 : a > b ? 1 : 0;
}

function matches(condition: BuilderCondition, fields: BuilderField[], values: Record<string, string>): boolean {
  const field = fields.find((candidate) => candidate.uid === condition.field);

  if (!field) throw new Error(`The rule refers to an unknown input: ${condition.field}.`);

  const left = values[field.name];
  const right = condition.value;
  const numeric = POLICY_EXACT_NUMERIC_TYPES.has(field.type);
  const comparison = numeric ? compareExactAmounts(left, right) : left === right ? 0 : 1;

  if (!numeric && !['eq', 'ne'].includes(condition.operator))
    throw new Error('This comparison needs Keeper to evaluate it.');

  switch (condition.operator) {
    case 'eq':
      return comparison === 0;
    case 'ne':
      return comparison !== 0;
    case 'lt':
      return comparison < 0;
    case 'lte':
      return comparison <= 0;
    case 'gt':
      return comparison > 0;
    case 'gte':
      return comparison >= 0;
  }
}

export function previewPolicy(model: PolicyBuilderModel, input: Record<string, string>): PolicyPreview {
  const values: Record<string, string> = Object.create(null);

  for (const field of model.fields) values[field.name] = inputValue(field, input[field.name]);

  const rules = model.rules.map((rule) => {
    const conditions =
      rule.match === 'all' ? rule.conditions.map((condition) => matches(condition, model.fields, values)) : [];

    return {
      id: rule.id,
      outcome: rule.outcome,
      matched: rule.match === 'always' || (rule.match === 'all' && conditions.every(Boolean)),
      conditions
    };
  });

  if (rules.some((rule) => rule.outcome === 'deny' && rule.matched))
    return {
      outcome: 'blocked',
      reason: 'A blocking rule matches this example. Blocking rules take priority.',
      rules,
      groups: []
    };

  const allowed = rules.filter((rule) => rule.outcome === 'allow' && rule.matched);

  if (!allowed.length)
    return {
      outcome: 'blocked',
      reason: 'No allowing rule matches. Other requests are blocked by default.',
      rules,
      groups: []
    };

  const groups = model.rules
    .filter(
      (rule) => rule.outcome === 'allow' && rule.approvers.length && allowed.some((match) => match.id === rule.id)
    )
    .map((rule) => ({ rule: rule.id, threshold: Number(rule.threshold), approvers: rule.approvers }));

  return groups.length
    ? { outcome: 'approval', reason: 'Every approval group from the matching rules must be satisfied.', rules, groups }
    : { outcome: 'allowed', reason: 'An allowing rule matches and no blocking rule matches.', rules, groups: [] };
}
