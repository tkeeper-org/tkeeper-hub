export const APPROVER_NAME_MAX_LENGTH = 64;
export const APPROVER_NAME_PATTERN = '[A-Za-z][A-Za-z0-9]*(?:[ \\-][A-Za-z0-9]+)*';
export const APPROVER_NAME = new RegExp('^' + APPROVER_NAME_PATTERN + '$');
export const APPROVER_NAME_WORDS = /[A-Za-z0-9]+/g;
export const APPROVER_NAME_HINT = '1–64 Latin letters, numbers, spaces or hyphens. Start with a letter.';
export const APPROVER_PROFILE_FIELDS: ReadonlySet<string> = new Set(['displayName', 'email', 'team']);
