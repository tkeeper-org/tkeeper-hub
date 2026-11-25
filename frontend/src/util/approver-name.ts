import {
  APPROVER_NAME,
  APPROVER_NAME_MAX_LENGTH,
  APPROVER_NAME_HINT,
  APPROVER_NAME_WORDS
} from '../constant/approver.ts';
import { EDICT_IDENTIFIER, EDICT_KEYWORDS } from '../constant/edict.ts';

export function approverNameProblem(value: string): string | null {
  if (!value) return 'Enter a name.';

  return value.length <= APPROVER_NAME_MAX_LENGTH && APPROVER_NAME.test(value) ? null : APPROVER_NAME_HINT;
}

export function edictApproverName(displayName: string, usedNames: string[] = []): string {
  const words = displayName.match(APPROVER_NAME_WORDS) ?? [];

  let base =
    words
      .map((word, index) => (index ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word.toLowerCase()))
      .join('') || 'approver';

  if (!EDICT_IDENTIFIER.test(base)) base = 'approver' + base;

  if (EDICT_KEYWORDS.has(base)) base += 'Approver';

  base = base.slice(0, APPROVER_NAME_MAX_LENGTH);

  const used = new Set(usedNames);

  let name = base;
  let suffix = 2;

  while (used.has(name)) {
    const ending = String(suffix++);

    name = base.slice(0, APPROVER_NAME_MAX_LENGTH - ending.length) + ending;
  }

  return name;
}
