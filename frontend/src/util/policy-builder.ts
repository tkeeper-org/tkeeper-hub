import { OPENING_BRACKETS, CLOSING_BRACKETS } from '../constant/text.ts';
import {
  BUILDER_BOOLEAN,
  BUILDER_CAMEL_WORDS,
  BUILDER_COMPARISON,
  BUILDER_DECIMAL,
  BUILDER_FIELD_NAME,
  BUILDER_FIELD_TYPES,
  BUILDER_INTEGER,
  BUILDER_NUMERIC_CALL,
  BUILDER_OPERATORS,
  BUILDER_QUOTED_STRING,
  BUILDER_RESERVED_NAMES,
  BUILDER_STRING_ESCAPES,
  BUILDER_UNDERSCORES
} from '../constant/policy-builder.ts';
import { POLICY_ID } from '../constant/policy.ts';
import type { Json, JsonObject } from '../model/hub.ts';
import type {
  BuilderCondition,
  BuilderField,
  BuilderFieldType,
  BuilderIssue,
  BuilderOperator,
  BuilderReadResult,
  BuilderRule,
  PolicyBuilderModel
} from '../model/policy-builder.ts';

export function readPolicyBuilder(document: unknown): BuilderReadResult {
  try {
    const original = record(document, 'The document must be an object.');

    if (original.schemaVersion !== 'verdict.authority/v1' || original.type !== 'custom')
      throw new Error(
        'The builder supports custom actions. Use Source to edit transaction, certificate or payment authorities.'
      );

    const config = record(original.config, 'Add an input configuration in Source.');

    onlyKeys(config, ['fields', 'effects'], 'This input configuration has settings the builder cannot edit.');

    const hasCustomEffects = config.effects !== undefined && (!Array.isArray(config.effects) || config.effects.length);

    if (hasCustomEffects)
      throw new Error('This policy describes custom effects. Edit it in Source to keep those effects intact.');

    const fields = Object.entries(record(config.fields, 'The input fields must be an object.')).map(
      ([name, value], index) => readField(name, value, index)
    );
    const policy = record(original.policy, 'Add a policy in Source.');

    onlyKeys(
      policy,
      ['id', 'fallback', 'variables', 'approvers', 'fallbackApprovals', 'allow', 'deny'],
      'This policy has settings the builder cannot edit.'
    );

    if (policy.fallback !== 'DENY' || policy.fallbackApprovals != null)
      throw new Error(
        'The builder keeps unmatched requests blocked. This policy uses a different fallback; edit it in Source to preserve its behavior.'
      );

    const variables = policy.variables == null ? {} : record(policy.variables, 'Policy constants must be an object.');
    const approvers = Object.fromEntries(
      Object.entries(policy.approvers == null ? {} : record(policy.approvers, 'Approvers must be an object.')).map(
        ([alias, value]) => [alias, record(value, `Approver ${alias} is not supported.`)]
      )
    );
    const rules = (['allow', 'deny'] as const).flatMap((outcome) => {
      const rows = policy[outcome] ?? [];

      if (!Array.isArray(rows)) throw new Error(`${outcome === 'allow' ? 'Allow' : 'Block'} rules must be a list.`);

      return rows.map((row, index) => readRule(row, outcome, index, fields, variables));
    });
    const metadata = original.metadata == null ? {} : record(original.metadata, 'Policy metadata must be an object.');

    if (metadata.title !== undefined && typeof metadata.title !== 'string')
      throw new Error('The title is not text. Edit it in Source to preserve its value.');

    const model: PolicyBuilderModel = {
      original,
      id: string(original.id),
      version: string(original.version),
      title: typeof metadata.title === 'string' ? metadata.title : '',
      policyId: string(policy.id),
      fields,
      rules,
      approvers
    };
    const issues = validatePolicyBuilder(model);

    if (issues.length) return { model: null, reasons: issues.map((issue) => issue.message) };

    return { model, reasons: [] };
  } catch (error) {
    return { model: null, reasons: [(error as Error).message] };
  }
}

export function writePolicyBuilder(model: PolicyBuilderModel): JsonObject {
  const issues = validatePolicyBuilder(model);

  if (issues.length) throw new Error(issues[0].message);

  const original = model.original;
  const config = record(original.config, 'Missing input configuration.');
  const policy = record(original.policy, 'Missing policy.');
  const metadata = original.metadata == null ? {} : record(original.metadata, 'Invalid metadata.');
  const fields = Object.fromEntries(model.fields.map((field) => [field.name, writeField(field)]));

  const rules = (outcome: 'allow' | 'deny') =>
    model.rules.filter((rule) => rule.outcome === outcome).map((rule) => writeRule(rule, model.fields));

  const nextPolicy: JsonObject = { ...policy, id: model.policyId, fallback: 'DENY', allow: rules('allow') };

  if (model.rules.some((rule) => rule.outcome === 'deny') || 'deny' in policy) nextPolicy.deny = rules('deny');
  if (Object.keys(model.approvers).length || 'approvers' in policy) nextPolicy.approvers = model.approvers;

  const result: JsonObject = {
    ...original,
    id: model.id,
    version: model.version,
    config: { ...config, fields },
    policy: nextPolicy
  };

  if (model.title || 'title' in metadata) result.metadata = { ...metadata, title: model.title };

  return result;
}

export function validatePolicyBuilder(model: PolicyBuilderModel): BuilderIssue[] {
  const issues: BuilderIssue[] = [];

  const add = (path: string, message: string) => issues.push({ path, message });

  if (!POLICY_ID.test(model.id)) add('id', 'Use a lowercase identifier such as office-purchases.');
  if (!model.version.trim()) add('version', 'Enter a version for this policy.');
  if (!model.policyId.trim()) add('policyId', 'Enter a rule set name.');

  const variables = record(model.original.policy, 'Missing policy.').variables;
  const variableNames = Object.keys(
    variables && typeof variables === 'object' && !Array.isArray(variables) ? variables : {}
  );
  const names = new Set<string>();

  model.fields.forEach((field) => {
    if (!BUILDER_FIELD_NAME.test(field.name) || BUILDER_RESERVED_NAMES.has(field.name))
      add(
        `field.${field.uid}.name`,
        'Use a field name beginning with a letter, followed by letters, numbers or underscores.'
      );
    if (names.has(field.name))
      add(`field.${field.uid}.name`, `The field ${field.name} already exists. Give each input a different name.`);
    if (variableNames.includes(field.name))
      add(`field.${field.uid}.name`, `The name ${field.name} is already used by a policy constant.`);

    names.add(field.name);

    if (field.hasDefault) {
      const issue = valueIssue(field.type, field.defaultValue);

      if (issue) add(`field.${field.uid}.default`, `${humanFieldName(field.name)} default: ${issue}`);
    }
  });

  const ruleNames = new Set<string>();

  model.rules.forEach((rule) => {
    if (!rule.id.trim()) add(`rule.${rule.uid}.id`, 'Give this rule a name.');
    if (ruleNames.has(rule.id)) add(`rule.${rule.uid}.id`, `The rule name ${rule.id} is already in use.`);

    ruleNames.add(rule.id);

    if (rule.match === 'all' && !rule.conditions.length)
      add(`rule.${rule.uid}.conditions`, 'Add a condition, or explicitly choose Every request.');

    rule.conditions.forEach((condition) => {
      const field = model.fields.find((item) => item.uid === condition.field);

      if (!field) {
        add(`condition.${condition.uid}`, 'Choose an input for this condition.');

        return;
      }

      const unsupportedBooleanComparison =
        (field.type === 'string' || field.type === 'bool') && !['eq', 'ne'].includes(condition.operator);

      if (unsupportedBooleanComparison)
        add(`condition.${condition.uid}`, 'Text and yes-or-no inputs support equality comparisons.');

      const issue = valueIssue(field.type, condition.value);

      if (issue) add(`condition.${condition.uid}`, `${humanFieldName(field.name)}: ${issue}`);
    });

    if (rule.outcome === 'allow' && rule.approvers.length) {
      const threshold = Number(rule.threshold);
      const invalidApprovalThreshold =
        !Number.isSafeInteger(threshold) || threshold < 1 || threshold > rule.approvers.length;

      if (invalidApprovalThreshold)
        add(`rule.${rule.uid}.threshold`, `Require between 1 and ${rule.approvers.length} approvals.`);
      if (
        new Set(rule.approvers).size !== rule.approvers.length ||
        rule.approvers.some((alias) => !model.approvers[alias])
      )
        add(`rule.${rule.uid}.approvers`, 'Choose distinct, available approvers.');
    }
  });

  return issues;
}

export function newBuilderField(): BuilderField {
  return {
    uid: crypto.randomUUID(),
    name: '',
    type: 'string',
    required: true,
    hasDefault: false,
    defaultValue: '',
    original: {}
  };
}

export function newBuilderRule(outcome: 'allow' | 'deny'): BuilderRule {
  return {
    uid: crypto.randomUUID(),
    id: '',
    outcome,
    match: 'never',
    conditions: [],
    approvers: [],
    threshold: '1',
    original: {}
  };
}

export function newBuilderCondition(field: BuilderField): BuilderCondition {
  return { uid: crypto.randomUUID(), field: field.uid, operator: 'eq', value: field.type === 'bool' ? 'true' : '' };
}

export function humanFieldName(name: string): string {
  const words = name.replace(BUILDER_CAMEL_WORDS, '$1 $2').replace(BUILDER_UNDERSCORES, ' ');

  return words ? words[0].toUpperCase() + words.slice(1) : 'Unnamed input';
}

export function conditionSentence(condition: BuilderCondition, fields: BuilderField[]): string {
  const field = fields.find((item) => item.uid === condition.field);

  if (!field) return 'Choose an input';

  const operator = BUILDER_OPERATORS.find((item) => item.value === condition.operator)!.label;
  const value =
    field.type === 'bool'
      ? condition.value === 'true'
        ? 'yes'
        : 'no'
      : field.type === 'string'
        ? `“${condition.value}”`
        : condition.value;

  return `${humanFieldName(field.name)} ${operator} ${value || '…'}`;
}

function readField(name: string, value: Json, index: number): BuilderField {
  const original = record(value, `The input ${name} has an unsupported definition.`);

  onlyKeys(
    original,
    ['type', 'required', 'nullable', 'default'],
    `The input ${name} uses nested or advanced settings. Keep editing it in Source.`
  );

  const type = original.type;

  if (!BUILDER_FIELD_TYPES.some((item) => item.value === type))
    throw new Error(
      `The input ${name} uses ${String(type)}. The builder supports text, amounts, whole numbers and yes-or-no inputs.`
    );
  if (original.nullable === true || original.default === null)
    throw new Error(`The input ${name} accepts null. Keep editing it in Source to preserve that behavior.`);
  if (original.nullable !== undefined && typeof original.nullable !== 'boolean')
    throw new Error(`The input ${name} has an invalid nullable setting.`);
  if (original.required !== undefined && typeof original.required !== 'boolean')
    throw new Error(`The input ${name} has an invalid required setting.`);

  if ('default' in original) {
    const value = original.default;

    if (type === 'string' && typeof value !== 'string')
      throw new Error(`The default for ${name} cannot be represented without changing its type.`);
    if (type === 'bool' && typeof value !== 'boolean')
      throw new Error(`The default for ${name} cannot be represented without changing its type.`);

    const invalidLiteralType =
      type !== 'string' && type !== 'bool' && typeof value !== 'string' && typeof value !== 'number';

    if (invalidLiteralType) throw new Error(`The default for ${name} cannot be represented without changing its type.`);

    const inexactNumber =
      typeof value === 'number' && (!Number.isFinite(value) || (type !== 'decimal' && !Number.isSafeInteger(value)));

    if (inexactNumber)
      throw new Error(`The default for ${name} is not exact. Quote large numbers in Source before editing them here.`);
  }

  return {
    uid: `input-${index}`,
    name,
    type: type as BuilderFieldType,
    required: original.required !== false,
    hasDefault: 'default' in original,
    defaultValue: original.default === undefined ? '' : String(original.default),
    original
  };
}

function readRule(
  value: Json,
  outcome: 'allow' | 'deny',
  index: number,
  fields: BuilderField[],
  variables: JsonObject
): BuilderRule {
  const original = record(value, 'A rule is not an object.');

  onlyKeys(original, ['id', 'where', 'unless', 'approvals'], 'A rule has advanced settings that require Source.');

  const hasUnsupportedExceptions =
    original.unless !== undefined && (!Array.isArray(original.unless) || original.unless.length);

  if (hasUnsupportedExceptions)
    throw new Error(
      `The rule ${String(original.id)} has exceptions. Edit it in Source to keep those exceptions intact.`
    );

  const where = original.where ?? [];

  if (!Array.isArray(where) || where.some((item) => typeof item !== 'string'))
    throw new Error('Rule conditions must be expressions.');

  const expressions = (where as string[]).flatMap(splitConjunction);
  let match: BuilderRule['match'] =
    expressions.length === 0 || expressions.every((item) => item === 'true') ? 'always' : 'all';

  if (expressions[0] === 'false') match = 'never';

  const checks = match === 'never' ? expressions.slice(1) : expressions;
  const conditions =
    match !== 'always'
      ? checks.map((expression, number) =>
          readCondition(expression, fields, variables, `${outcome}-${index}-${number}`)
        )
      : [];

  if (
    expressions.length > where.length &&
    conditions.some((condition) =>
      fields.some((field) => field.uid === condition.field && !field.required && !field.hasDefault)
    )
  )
    throw new Error(
      `The rule ${String(original.id)} combines checks on optional inputs without defaults. Keep it in Source to preserve how missing values are handled.`
    );

  const approvals =
    original.approvals == null ? null : record(original.approvals, 'Approval settings are not supported.');

  if (approvals && outcome === 'deny') throw new Error('Block rules with approval settings must be edited in Source.');

  if (approvals)
    onlyKeys(approvals, ['threshold', 'approvers'], 'An approval group has advanced settings that require Source.');

  const invalidApprovalGroup =
    approvals &&
    (!Array.isArray(approvals.approvers) ||
      approvals.approvers.some((item) => typeof item !== 'string') ||
      !Number.isSafeInteger(approvals.threshold));

  if (invalidApprovalGroup) throw new Error('An approval group has invalid members or threshold.');

  const invalidApprovalThreshold =
    approvals &&
    (Number(approvals.threshold) < 1 || Number(approvals.threshold) > (approvals.approvers as Json[]).length);

  if (invalidApprovalThreshold)
    throw new Error(
      'An approval group requires a threshold between one and the number of selected people. Correct it in Source.'
    );

  return {
    uid: `${outcome}-${index}`,
    id: string(original.id),
    outcome,
    match,
    conditions,
    approvers: approvals ? (approvals.approvers as string[]) : [],
    threshold: approvals ? String(approvals.threshold) : '1',
    original
  };
}

function readCondition(
  expression: string,
  fields: BuilderField[],
  variables: JsonObject,
  uid: string
): BuilderCondition {
  const numeric = BUILDER_NUMERIC_CALL.exec(expression);
  const comparison = BUILDER_COMPARISON.exec(expression);
  const boolean = BUILDER_BOOLEAN.exec(expression);
  const fieldName = numeric?.[3] ?? comparison?.[1] ?? boolean?.[2];
  const field = fields.find((item) => item.name === fieldName);

  if (!field) throw new Error(`The condition “${expression}” needs the Source editor. Its behavior will be preserved.`);
  if (numeric && numeric[1] !== field.type)
    throw new Error(`The condition “${expression}” compares a different value type. Keep it in Source.`);
  if (!numeric && ['bigint', 'decimal'].includes(field.type))
    throw new Error(`The condition “${expression}” uses a comparison the builder cannot safely rewrite.`);

  const operator =
    (numeric?.[2] as BuilderOperator | undefined) ??
    BUILDER_OPERATORS.find((item) => item.symbol === comparison?.[2])?.value ??
    'eq';
  const operand = numeric?.[4] ?? comparison?.[3] ?? (boolean?.[1] ? 'false' : 'true');

  if (boolean && field.type !== 'bool') throw new Error(`The condition “${expression}” is not a yes-or-no comparison.`);

  const optionalBoolean = boolean && !field.required && !field.hasDefault;

  if (optionalBoolean)
    throw new Error(
      `The condition “${expression}” directly checks an optional yes-or-no input without a default. Keep it in Source to preserve missing-value behavior.`
    );

  const literal = readOperand(operand.trim(), field.type, variables);

  return {
    uid,
    field: field.uid,
    operator,
    value: literal.value,
    ...(literal.variable ? { variable: literal.variable } : {})
  };
}

function readOperand(
  operand: string,
  type: BuilderFieldType,
  variables: JsonObject
): { value: string; variable?: string } {
  if (BUILDER_FIELD_NAME.test(operand) && Object.prototype.hasOwnProperty.call(variables, operand)) {
    const value = variables[operand];

    if (type === 'bool' && typeof value !== 'boolean')
      throw new Error(`The constant ${operand} cannot be represented safely in this condition.`);
    if (type === 'string' && typeof value !== 'string')
      throw new Error(`The constant ${operand} cannot be represented safely in this condition.`);
    if (value === null || typeof value === 'object')
      throw new Error(`The constant ${operand} cannot be represented safely in this condition.`);

    const invalidInteger = type === 'int' && (typeof value !== 'number' || !Number.isSafeInteger(value));

    if (invalidInteger) throw new Error(`The constant ${operand} is not an exact whole number.`);

    return { value: String(value), variable: operand };
  }
  if (type === 'bool') {
    if (operand !== 'true' && operand !== 'false')
      throw new Error('A yes-or-no condition uses a complex value. Keep it in Source.');

    return { value: operand };
  }
  if (type === 'int') {
    if (!BUILDER_INTEGER.test(operand))
      throw new Error('A whole-number condition uses a complex value. Keep it in Source.');

    return { value: operand };
  }
  if (operand.startsWith('"')) {
    try {
      const parsed: unknown = JSON.parse(operand);

      if (typeof parsed === 'string') return { value: parsed };
    } catch {}
  }

  if (BUILDER_QUOTED_STRING.test(operand))
    return {
      value: operand
        .slice(1, -1)
        .replace(
          BUILDER_STRING_ESCAPES,
          (_, escape: string) => ({ n: '\n', r: '\r', t: '\t', "'": "'", '\\': '\\' })[escape]!
        )
    };

  throw new Error(`The value “${operand}” needs the Source editor. It has not been changed.`);
}

function splitConjunction(expression: string): string[] {
  const parts: string[] = [];

  let start = 0;
  let depth = 0;
  let quote = '';
  let escaped = false;

  for (let index = 0; index < expression.length; index++) {
    const character = expression[index];

    if (quote) {
      if (escaped) escaped = false;
      else if (character === '\\') escaped = true;
      else if (character === quote) quote = '';

      continue;
    }
    if (character === "'" || character === '"') quote = character;
    else if (OPENING_BRACKETS.has(character)) depth++;
    else if (CLOSING_BRACKETS.has(character)) depth--;
    else if (!depth && expression.slice(index, index + 2) === '&&') {
      parts.push(expression.slice(start, index).trim());
      start = index + 2;
      index++;
    }

    if (depth < 0) throw new Error('A condition has unmatched brackets. Correct it in Source.');
  }

  if (quote || depth) throw new Error('A condition has an unfinished quote or bracket. Correct it in Source.');

  parts.push(expression.slice(start).trim());

  return parts;
}

function writeField(field: BuilderField): JsonObject {
  const result: JsonObject = { ...field.original, type: field.type };

  if (!field.required || 'required' in result) result.required = field.required;
  if (!field.hasDefault) delete result.default;
  else if (field.type === 'bool') result.default = field.defaultValue === 'true';
  else if (field.type === 'int' && Number.isSafeInteger(Number(field.defaultValue)))
    result.default = Number(field.defaultValue);
  else result.default = field.defaultValue;

  return result;
}

function writeRule(rule: BuilderRule, fields: BuilderField[]): JsonObject {
  const conditions = rule.conditions.map((condition) => conditionExpression(condition, fields));
  const where = rule.match === 'never' ? ['false', ...conditions] : rule.match === 'always' ? [] : conditions;
  const result: JsonObject = { ...rule.original, id: rule.id, where };

  if (rule.outcome === 'allow' && rule.approvers.length)
    result.approvals = { threshold: Number(rule.threshold), approvers: rule.approvers };
  else delete result.approvals;

  return result;
}

function conditionExpression(condition: BuilderCondition, fields: BuilderField[]): string {
  const field = fields.find((item) => item.uid === condition.field)!;
  const operand =
    condition.variable ??
    (field.type === 'int' || field.type === 'bool' ? condition.value : JSON.stringify(condition.value));

  if (field.type === 'decimal' || field.type === 'bigint')
    return `${field.type}.${condition.operator}(${field.name}, ${operand})`;

  return `${field.name} ${BUILDER_OPERATORS.find((item) => item.value === condition.operator)!.symbol} ${operand}`;
}

function valueIssue(type: BuilderFieldType, value: string): string | null {
  if (type === 'bool') return ['true', 'false'].includes(value) ? null : 'Choose yes or no.';
  if (type === 'decimal')
    return BUILDER_DECIMAL.test(value) ? null : 'Enter an exact amount, such as 100.00, without a currency symbol.';

  if (type === 'int' || type === 'bigint') {
    if (!BUILDER_INTEGER.test(value)) return 'Enter a whole number without spaces or separators.';

    const integerOutOfRange =
      type === 'int' && (BigInt(value) < -9223372036854775808n || BigInt(value) > 9223372036854775807n);

    if (integerOutOfRange)
      return 'This whole number is outside the signed 64-bit range. Choose Large whole number instead.';
  }

  return null;
}

function record(value: unknown, message: string): JsonObject {
  if (!value || typeof value !== 'object') throw new Error(message);
  if (Array.isArray(value)) throw new Error(message);

  return value as JsonObject;
}

function string(value: Json | undefined): string {
  return typeof value === 'string' ? value : '';
}

function onlyKeys(value: JsonObject, keys: string[], message: string) {
  if (Object.keys(value).some((key) => !keys.includes(key))) throw new Error(message);
}
