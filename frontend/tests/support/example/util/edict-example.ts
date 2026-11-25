import { EDICT_APPROVAL_GROUP } from '../../../../src/constant/edict.ts';
import { EDICT_BOOLEAN_REQUEST } from '../constant/example.ts';
import type { EdictConditionDraft } from '../../../../src/model/edict-builder.ts';
import type { EdictDocument } from '../../../../src/model/edict.ts';
import type { Json, JsonObject } from '../../../../src/model/hub.ts';
import type { PolicyPreview } from '../../../../src/model/policy-preview.ts';
import { readEdictCondition } from '../../../../src/util/edict-builder.ts';
import { parseJson } from '../../../../src/util/json.ts';
import { compareJsonNumbers, isJsonNumber } from '../../../../src/util/json-number.ts';

function conditionMatches(condition: EdictConditionDraft, input: JsonObject): boolean {
  if (condition.kind === 'collection') throw new Error('This published example needs the full policy engine.');
  if (condition.kind === 'group')
    return condition.join === 'and'
      ? condition.items.every((item) => conditionMatches(item, input))
      : condition.items.some((item) => conditionMatches(item, input));

  if (condition.kind === 'expression') {
    if (condition.source === 'true') return true;
    if (condition.source === 'false') return false;

    const boolean = EDICT_BOOLEAN_REQUEST.exec(condition.source);

    if (boolean && typeof input[boolean[2]] === 'boolean')
      return boolean[1] ? input[boolean[2]] !== true : input[boolean[2]] === true;

    throw new Error('This published example needs the full policy engine.');
  }

  const path = condition.left.split('.');

  if (path.shift() !== 'request') throw new Error('This published example needs the full policy engine.');

  let value: Json | undefined = input;

  for (const name of path) value = value && typeof value === 'object' ? (value as JsonObject)[name] : undefined;

  if (value === undefined) throw new Error('Complete the request fields.');

  const expected = parseJson(condition.right);

  const equal = (left: Json, right: Json) =>
    isJsonNumber(left) && isJsonNumber(right) ? compareJsonNumbers(left, right) === 0 : left === right;

  const compare =
    isJsonNumber(value) && isJsonNumber(expected) ? compareJsonNumbers(value, expected) : value === expected ? 0 : 1;

  switch (condition.operator) {
    case '==':
      return compare === 0;
    case '!=':
      return compare !== 0;
    case '<':
      return compare < 0;
    case '<=':
      return compare <= 0;
    case '>':
      return compare > 0;
    case '>=':
      return compare >= 0;
    case 'in':
      return Array.isArray(expected) && expected.some((item) => equal(item, value));
    case 'not in':
      return Array.isArray(expected) && !expected.some((item) => equal(item, value));
    default:
      throw new Error('This published example needs the full policy engine.');
  }
}

export function evaluatePublishedEdictExample(document: EdictDocument, input: JsonObject): PolicyPreview | null {
  try {
    const evaluated = document.rules
      .filter((rule) => rule.effect !== 'default')
      .map((rule) => ({
        rule,
        matched: !rule.condition || conditionMatches(readEdictCondition(rule.condition), input)
      }));
    const rules = evaluated
      .filter(({ rule }) => rule.effect !== 'require')
      .map(({ rule, matched }) => ({
        id: rule.label,
        outcome: rule.effect as 'allow' | 'deny',
        matched,
        conditions: [matched]
      }));
    const fallback = document.rules.find((rule) => rule.effect === 'default');
    const allow = evaluated.some(({ rule, matched }) => rule.effect === 'allow' && matched);
    const deny = evaluated.some(({ rule, matched }) => rule.effect === 'deny' && matched);
    const required = evaluated
      .filter(({ rule, matched }) => rule.effect === 'require' && matched)
      .map(({ rule }) => rule);
    const useFallback = !allow && !required.length;

    if (deny || (useFallback && fallback?.fallback !== 'allow'))
      return {
        outcome: 'blocked',
        reason: deny ? 'A deny rule matches.' : 'No rule matches. The fallback denies the request.',
        rules,
        groups: []
      };

    if (useFallback && fallback?.requirement) required.push(fallback);

    const groups = required.flatMap((rule) => {
      const group = EDICT_APPROVAL_GROUP.exec(rule.requirement ?? '');

      return rule.requirement
        ? [
            {
              rule: rule.label,
              threshold: group ? Number(group[1]) : 1,
              approvers: group ? group[2].split(',').map((name) => name.trim()) : [rule.requirement]
            }
          ]
        : [];
    });

    return {
      outcome: groups.length ? 'approval' : 'allowed',
      reason: groups.length
        ? 'Every matching approval requirement must be satisfied.'
        : useFallback ? 'The fallback allows the request.' : 'An allow rule matches.',
      rules,
      groups
    };
  } catch {
    return null;
  }
}
