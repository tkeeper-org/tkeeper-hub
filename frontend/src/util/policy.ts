import {
  POLICY_FORMATS,
  POLICY_CONTROL_CHARACTER,
  POLICY_INDENT_CAPTURE,
  POLICY_JSON_COLON,
  POLICY_YAML_EXPRESSION,
  POLICY_YAML_KEY_PREFIX,
  POLICY_COMPLETION_END,
  POLICY_LEADING_WHITESPACE,
  POLICY_FILENAME_UNSAFE,
  COMPLETION_TOKEN,
  DIAGNOSTIC_LINE,
  JSON_FIELD_VALUES,
  POLICY_FIELDS,
  POLICY_ID,
  POLICY_ID_MAX_LENGTH,
  POLICY_MAX_BYTES,
  POLICY_TYPE_LABELS,
  YAML_KEY
} from '../constant/policy.ts';
import { analyzeEdict } from './edict-language.ts';
import { VERDICT_JSON_AUTHORITY_TYPE, VERDICT_YAML_AUTHORITY_TYPE } from '../constant/verdict-catalog.ts';
import type { Json } from '../model/hub.ts';
import type {
  PolicyCapabilities,
  PolicyCompletion,
  PolicyDraft,
  PolicyFormat,
  PolicyHelp,
  PolicyIdentity,
  PolicyIssue,
  PolicyPage,
  PolicySource,
  PolicySummary,
  PolicyTemplate,
  PolicyValidation,
  PolicyVersion,
  RegistryPolicy
} from '../model/policy.ts';
import { number, object, strings, text } from './json.ts';
import { parsePolicyDocument, policyObject } from './policy-document.ts';
import { functionsForAuthority, rootsForAuthority } from './verdict-catalog.ts';
import { downloadText } from './download.ts';

function requiredText(value: unknown): string {
  if (typeof value !== 'string') throw new Error('The Hub returned incomplete policy data.');

  return value;
}

export function policySource(value: Json): PolicySource {
  const row = object(value);
  const format = row.format;
  const unsupportedFormat = !POLICY_FORMATS.has(format);

  if (unsupportedFormat) throw new Error('The Hub returned an unsupported policy format.');

  return { source: requiredText(row.source), format: format as PolicyFormat };
}

export function policySummary(value: Json): PolicySummary {
  const row = object(value);

  if (!Number.isSafeInteger(row.revision) || number(row.revision) < 0)
    throw new Error('The Hub returned an invalid draft revision.');

  const state = row.state === 'DRAFT' || row.state === 'PUBLISHED' ? { state: row.state } as const : {};

  return {
    id: requiredText(row.id),
    type: requiredText(row.type),
    version: requiredText(row.version),
    revision: number(row.revision),
    updatedAt: requiredText(row.updatedAt),
    ...state
  };
}

export function policyDraft(value: Json): PolicyDraft {
  const row = object(value);

  return {
    ...policySummary(value),
    ...policySource(value),
    updatedByIssuer: text(row.updatedByIssuer, ''),
    updatedBySubject: text(row.updatedBySubject, '')
  };
}

export function policyPage<T>(decode: (value: Json) => T): (value: Json) => PolicyPage<T> {
  return (value) => {
    const row = object(value);

    if (!Array.isArray(row.items)) throw new Error('The Hub returned an invalid policy list.');

    return { items: row.items.map(decode), nextCursor: typeof row.nextCursor === 'string' ? row.nextCursor : null };
  };
}

export function policyVersion(value: Json): PolicyVersion {
  const row = object(value);

  if (row.state !== 'PENDING' && row.state !== 'PUBLISHED')
    throw new Error('The Hub returned an unknown publication state.');

  return {
    releaseId: requiredText(row.releaseId),
    id: requiredText(row.id),
    type: requiredText(row.type),
    version: requiredText(row.version),
    format: policySource({ source: '', format: row.format ?? null }).format,
    sourceDigest: requiredText(row.sourceDigest),
    registryUrl: requiredText(row.registryUrl),
    repository: requiredText(row.repository),
    digest: requiredText(row.digest),
    state: row.state,
    createdAt: requiredText(row.createdAt),
    publishedAt: typeof row.publishedAt === 'string' ? row.publishedAt : null,
    createdByIssuer: text(row.createdByIssuer, ''),
    createdBySubject: text(row.createdBySubject, ''),
    oci: requiredText(row.oci)
  };
}

export function policyCapabilities(value: Json): PolicyCapabilities {
  const row = object(value);

  return {
    engineVersion: requiredText(row.engineVersion ?? row.verdictVersion),
    read: row.read === true,
    write: row.write === true,
    publish: row.publish === true,
    registryConfigured: row.registryConfigured === true,
    registryUrl: typeof row.registryUrl === 'string' ? row.registryUrl : null,
    repository: text(row.repository, ''),
    authorityTypes: strings(row.authorityTypes),
    maxSourceBytes: number(row.maxSourceBytes, POLICY_MAX_BYTES)
  };
}

export function policyValidation(value: Json): PolicyValidation {
  const row = object(value);

  if (typeof row.valid !== 'boolean') throw new Error('The Hub returned an invalid validation result.');

  return {
    valid: row.valid,
    engineVersion: text(row.engineVersion ?? row.verdictVersion, ''),
    authority: row.authority ? object(row.authority) : null,
    inputTypes: row.inputTypes as unknown as PolicyValidation['inputTypes'],
    rootVariables: strings(row.rootVariables),
    errors: Array.isArray(row.errors)
      ? row.errors.map((value) => {
          const issue = object(value);

          return {
            stage: text(issue.stage, 'document'),
            message: text(issue.message, 'Invalid authority document.'),
            line: typeof issue.line === 'number' ? issue.line : undefined,
            column: typeof issue.column === 'number' ? issue.column : undefined,
            code: typeof issue.code === 'string' ? issue.code : undefined,
            severity: issue.severity === 'warning' ? 'warning' : 'error'
          };
        })
      : [],
    warnings: strings(row.warnings)
  };
}

export function policyHelp(value: Json): PolicyHelp {
  const row = object(value);
  const roots: Record<string, string[]> = Object.create(null);

  for (const [type, values] of Object.entries(object(row.rootVariables))) roots[type] = strings(values);

  return {
    engineVersion: text(row.engineVersion ?? row.verdictVersion),
    documentation: text(row.documentation, ''),
    inputTypes: row.inputTypes as unknown as PolicyHelp['inputTypes'],
    rootVariables: roots
  };
}

export function policyTemplates(value: Json): PolicyTemplate[] {
  if (!Array.isArray(value)) throw new Error('The Hub returned an invalid template list.');

  return value.map((value) => {
    const row = object(value);

    return {
      id: requiredText(row.id),
      type: requiredText(row.type),
      source: requiredText(row.source),
      documentation: text(row.documentation, '')
    };
  });
}

export function registryPolicy(value: Json): RegistryPolicy {
  const row = object(value);

  return { digest: requiredText(row.digest), oci: requiredText(row.oci), source: policySource(row.source ?? null) };
}

export function policyIdentity(source: string, format: PolicyFormat): PolicyIdentity {
  if (format === 'EDICT') {
    const doc = analyzeEdict(source).document;

    return { id: doc?.id ?? '', type: doc?.intent ?? '', version: doc?.version ?? '' };
  }

  const row = parsePolicyDocument(source, format).document ?? {};

  return { id: text(row.id, ''), type: text(row.type, ''), version: text(row.version, '') };
}

export function lintPolicySource(source: string, format: PolicyFormat, maxBytes = POLICY_MAX_BYTES): PolicyIssue[] {
  if (format === 'EDICT') return analyzeEdict(source).issues;
  if (new TextEncoder().encode(source).length > maxBytes)
    return [{ stage: 'document', message: `The document exceeds ${Math.round(maxBytes / 1024)} KB.` }];

  const parsed = parsePolicyDocument(source, format);

  if (!parsed.document) return parsed.issues;

  const document = parsed.document;
  const issues: PolicyIssue[] = [];

  const add = (message: string) => issues.push({ stage: 'document', message });

  for (const field of ['schemaVersion', 'id', 'type', 'version', 'policy']) {
    if (!Object.hasOwn(document, field) || document[field] === null) add(`Add the required ${field} field.`);
  }

  if ('schemaVersion' in document && document.schemaVersion !== 'verdict.authority/v1')
    add('Set schemaVersion to verdict.authority/v1.');

  const invalidAuthorityId =
    'id' in document && (typeof document.id !== 'string' || !POLICY_ID.test(document.id) || document.id.length > 255);

  if (invalidAuthorityId) add('Choose a lowercase authority id using letters, numbers and separators (- _ : /).');

  const invalidAuthorityType =
    'type' in document && (typeof document.type !== 'string' || !Object.hasOwn(POLICY_TYPE_LABELS, document.type));

  if (invalidAuthorityType) add('Choose a supported authority type. Raw signing does not use a policy document.');

  const invalidVersion =
    'version' in document &&
    (typeof document.version !== 'string' ||
      !document.version.trim() ||
      document.version.length > 255 ||
      POLICY_CONTROL_CHARACTER.test(document.version));

  if (invalidVersion) add('Choose a nonempty version up to 255 characters.');

  const invalidPolicyShape =
    'policy' in document &&
    (document.policy === null || typeof document.policy !== 'object' || Array.isArray(document.policy));

  if (invalidPolicyShape) add('The policy field must be an object.');

  const policy = policyObject(document.policy);
  const hasPolicyObject = document.policy && typeof document.policy === 'object' && !Array.isArray(document.policy);

  if (hasPolicyObject) {
    if (typeof policy.id !== 'string' || !policy.id.trim()) add('Choose a policy id.');
    if (
      typeof policy.fallback !== 'string' ||
      !['DENY', 'ALLOW', 'REQUIRES_APPROVAL'].includes(policy.fallback.toUpperCase())
    )
      add('Choose a fallback: deny, allow or require approvals.');

    const ids = new Set<string>();
    const aliases = policyObject(policy.approvers);

    const checkApproval = (value: Json | undefined, location: string) => {
      if (value == null) return;

      const group = policyObject(value);
      const names = Array.isArray(group.approvers) ? group.approvers : [];
      const invalidApprovalThreshold =
        !Number.isInteger(group.threshold) || Number(group.threshold) < 1 || Number(group.threshold) > names.length;

      if (invalidApprovalThreshold) add(`Choose an approval count from 1 to the group size in ${location}.`);

      const invalidApproverNames =
        !names.length ||
        names.some((name) => typeof name !== 'string' || !Object.hasOwn(aliases, name)) ||
        new Set(names).size !== names.length;

      if (invalidApproverNames) add(`Choose distinct, defined approvers in ${location}.`);
    };

    const fallback = typeof policy.fallback === 'string' ? policy.fallback.toUpperCase() : '';

    if (fallback === 'REQUIRES_APPROVAL' && policy.fallbackApprovals == null)
      add('Choose an approval group for the fallback.');
    if (fallback !== 'REQUIRES_APPROVAL' && policy.fallbackApprovals != null)
      add('Fallback approvals require the fallback to wait for approvals.');

    checkApproval(policy.fallbackApprovals, 'the fallback');

    for (const effect of ['allow', 'deny']) {
      const invalidRuleList = policy[effect] !== undefined && policy[effect] !== null && !Array.isArray(policy[effect]);

      if (invalidRuleList) {
        add(`${effect} must be a list of rules.`);

        continue;
      }

      for (const value of Array.isArray(policy[effect]) ? (policy[effect] as Json[]) : []) {
        const rule = policyObject(value);

        if (typeof rule.id !== 'string' || !rule.id.trim()) add(`Every ${effect} rule needs an id.`);
        else if (ids.has(rule.id)) add(`The rule id ${rule.id} appears more than once.`);
        else ids.add(rule.id);

        for (const group of ['where', 'unless']) {
          const invalidConditionGroup =
            rule[group] !== undefined &&
            rule[group] !== null &&
            (!Array.isArray(rule[group]) ||
              (rule[group] as Json[]).some((item) => typeof item !== 'string' || !item.trim()));

          if (invalidConditionGroup)
            add(`${group} in ${String(rule.id ?? 'this rule')} must be a list of nonempty expressions.`);
        }

        if (effect === 'deny' && rule.approvals != null) add('Deny rules cannot have approval groups.');
        else checkApproval(rule.approvals, String(rule.id ?? 'this rule'));
      }
    }
  }

  return issues;
}

function yamlPath(source: string, caret: number): string[] {
  const lines = source.slice(0, caret).split('\n');
  const currentIndent = POLICY_INDENT_CAPTURE.exec(lines.pop() ?? '')![1].length;
  const stack: Array<{ indent: number; key: string }> = [];

  for (const line of lines) {
    const match = YAML_KEY.exec(line);

    if (!match) continue;

    const indent = match[1].length;

    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();

    stack.push({ indent, key: match[2] });
  }

  while (stack.length && stack[stack.length - 1].indent >= currentIndent) stack.pop();

  return stack.map((item) => item.key);
}

function jsonContext(source: string): { path: string[]; insideString: boolean; key: string } {
  const stack: Array<{ path: string[]; object: boolean; key: string }> = [];
  let insideString = false;
  let escaped = false;
  let stringStart = 0;

  for (let index = 0; index < source.length; index++) {
    const character = source[index];

    if (insideString) {
      if (escaped) {
        escaped = false;

        continue;
      }
      if (character === '\\') {
        escaped = true;

        continue;
      }

      if (character !== '"') continue;

      insideString = false;

      if (stack.at(-1)?.object && POLICY_JSON_COLON.test(source.slice(index + 1))) {
        try {
          stack[stack.length - 1].key = JSON.parse(source.slice(stringStart, index + 1));
        } catch {}
      }

      continue;
    }
    if (character === '"') {
      insideString = true;
      stringStart = index;

      continue;
    }
    if (character === '{' || character === '[') {
      const parent = stack.at(-1);

      stack.push({
        path: [...(parent?.path ?? []), ...(parent?.key ? [parent.key] : [])],
        object: character === '{',
        key: ''
      });
    } else if (character === '}' || character === ']') stack.pop();
    else if (character === ',' && stack.at(-1)?.object) stack[stack.length - 1].key = '';
  }

  return { path: stack.at(-1)?.path ?? [], insideString, key: stack.at(-1)?.key ?? '' };
}

export function policyDocumentNames(
  source: string,
  format: PolicyFormat,
  section: 'fields' | 'variables' | 'approvers'
): string[] {
  const root = parsePolicyDocument(source, format).document;

  if (!root) return [];

  return Object.keys(policyObject(policyObject(section === 'fields' ? root.config : root.policy)[section]));
}

export function policyCompletions(
  source: string,
  format: PolicyFormat,
  caret: number,
  roots: string[] = []
): PolicyCompletion[] {
  const before = source.slice(0, caret);
  const line = before.slice(before.lastIndexOf('\n') + 1);
  const token = COMPLETION_TOKEN.exec(line)?.[0] ?? '';
  const start = caret - token.length;
  const authorityType = completionAuthorityType(source, format);
  const json = format === 'JSON' ? jsonContext(before) : null;
  const path = format === 'YAML' ? yamlPath(source, caret) : json!.path;
  const expression =
    format === 'YAML'
      ? path.some((key) => key === 'where' || key === 'unless') || POLICY_YAML_EXPRESSION.test(line)
      : path.some((key) => key === 'where' || key === 'unless');
  const currentKey = format === 'YAML' ? POLICY_YAML_KEY_PREFIX.exec(line)?.[1] : json?.key;
  const end = caret + (POLICY_COMPLETION_END.exec(source.slice(caret))?.[0].length ?? 0);
  let choices: Array<[string, string, string]>;

  if (currentKey === 'type' && path.length === 0) {
    choices = Object.entries(POLICY_TYPE_LABELS).map(([type, label]) => [type, type, label]);
  } else if (currentKey === 'type' && path.includes('fields')) {
    choices = ['string', 'bool', 'int', 'bigint', 'decimal', 'time', 'bytes', 'object', 'list'].map((type) => [
      type,
      type,
      'Custom input field type'
    ]);
  } else if (currentKey === 'fallback') {
    choices = [
      ['DENY', 'DENY', 'Deny when no allow rule matches'],
      ['ALLOW', 'ALLOW', 'Allow when no rule matches'],
      ['REQUIRES_APPROVAL', 'REQUIRES_APPROVAL', 'Require fallbackApprovals when no rule matches']
    ];
  } else if (expression) {
    const variables = policyDocumentNames(source, format, 'variables');
    const document = parsePolicyDocument(source, format).document;
    const fields = rootsForAuthority(authorityType, document ? policyObject(document.config) : undefined);
    const custom = authorityType === 'custom' ? policyDocumentNames(source, format, 'fields') : [];

    choices = fields.map((field) => [
      field.path,
      field.path,
      `${field.label} · ${field.type}${field.optional ? ' · may be null' : ''}`
    ]);
    choices.push(
      ...[...new Set([...roots, ...custom])]
        .filter((name) => !fields.some((field) => field.path === name))
        .map((name): [string, string, string] => [name, name, 'Input available to this authority'])
    );
    choices.push(...variables.map((name): [string, string, string] => [name, name, 'Constant from policy.variables']));

    const functions = functionsForAuthority(authorityType);

    for (const fn of functions.filter(
      (fn, index) => functions.findIndex((other) => other.name === fn.name) === index
    )) {
      choices.push([fn.name, fn.example, `${fn.label} · returns ${fn.returns}`]);

      if (fn.receiver !== 'value') continue;

      for (const field of fields.filter((field) => fn.receiverType === 'any' || fn.receiverType === field.type)) {
        const name = `${field.path}.${fn.name.slice(fn.name.lastIndexOf('.') + 1)}`;

        choices.push([
          name,
          `${name}(${fn.arguments.map((argument) => argument.example ?? argument.name).join(', ')})`,
          `${fn.label} · ${field.label}`
        ]);
      }
    }
  } else {
    const category =
      path.includes('where') || path.includes('unless')
        ? 'rule'
        : path.includes('approvals') || path.includes('fallbackApprovals')
          ? 'approvals'
          : path.includes('allow') || path.includes('deny')
            ? 'rule'
            : path.at(-1) === 'fields'
              ? 'fields'
              : path.at(-1) === 'config'
                ? 'config'
                : path.at(-1) === 'policy'
                  ? 'policy'
                  : path.length
                    ? ''
                    : 'root';

    choices = POLICY_FIELDS[category] ?? [];

    const indent = POLICY_LEADING_WHITESPACE.exec(line)![0];

    choices = choices.map(([label, insert, detail]) => [
      label,
      format === 'YAML'
        ? POLICY_JSON_COLON.test(source.slice(end))
          ? label
          : insert.replaceAll('\n', `\n${indent}`)
        : json!.insideString
          ? label
          : `${JSON.stringify(label)}: ${JSON.stringify(JSON_FIELD_VALUES[label] ?? '')}`,
      detail
    ]);
  }

  return choices
    .filter(([label]) => !token || label.toLowerCase().startsWith(token.toLowerCase()))
    .slice(0, 40)
    .map(([label, insert, detail]) => ({ label, insert, detail, start, end }));
}

function completionAuthorityType(source: string, format: PolicyFormat): string {
  const identity = policyIdentity(source, format);

  if (identity.type) return identity.type;
  if (format === 'YAML') return VERDICT_YAML_AUTHORITY_TYPE.exec(source)?.[1] ?? '';

  for (const match of source.matchAll(VERDICT_JSON_AUTHORITY_TYPE)) {
    if (!jsonContext(source.slice(0, match.index)).path.length) return match[1];
  }

  return '';
}

export function diagnosticLine(issue: PolicyIssue, source: string): number | undefined {
  if (issue.line) return issue.line;
  if (issue.stage !== 'document') return undefined;

  const match = DIAGNOSTIC_LINE.exec(issue.message);
  const line = match ? Number(match[2] ?? match[1]) : 0;

  return line > 0 && line <= source.split('\n').length ? line : undefined;
}

export function policyIdProblem(source: string, format: PolicyFormat, existingId?: string): string | null {
  const { id } = policyIdentity(source, format);
  const problem = authorityNameProblem(id);

  if (problem) return problem;
  if (existingId && id !== existingId)
    return `This draft belongs to ${existingId}. Restore its id or create a new policy.`;

  return null;
}

export function authorityNameProblem(name: string): string | null {
  if (!name) return 'Enter an authority name.';
  if (name.length > POLICY_ID_MAX_LENGTH) return `Use no more than ${POLICY_ID_MAX_LENGTH} characters.`;

  return POLICY_ID.test(name)
    ? null
    : 'Use lowercase letters, numbers and separators (- _ : /). Put a letter or number on each side of a separator.';
}

export function policyDate(value: string): string {
  return new Date(value).toLocaleString(undefined, {
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  });
}

export function downloadPolicySource(source: PolicySource, name: string): void {
  const extension = source.format === 'EDICT' ? 'edict' : source.format === 'JSON' ? 'json' : 'yaml';

  downloadText(
    source.source,
    `${name.replace(POLICY_FILENAME_UNSAFE, '-')}.${extension}`,
    source.format === 'EDICT'
      ? 'text/plain;charset=utf-8'
      : source.format === 'JSON'
        ? 'application/json'
        : 'application/yaml'
  );
}
