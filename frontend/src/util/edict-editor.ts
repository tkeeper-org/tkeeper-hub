import {
  EDICT_NON_WHITESPACE,
  EDICT_LEADING_INDENT,
  EDICT_CLOSING_BRACKET_RUN,
  EDICT_LINE_BREAK,
  EDICT_INDENT
} from '../constant/edict-editor.ts';
import type { EdictTextChange, EdictToken } from '../model/edict.ts';
import { parseEdict } from '../language/edict/parser.ts';

function delimiters(tokens: EdictToken[], stack: string[] = []): string[] {
  for (const token of tokens) {
    if (token.kind !== 'operator') continue;

    if (['{', '[', '('].includes(token.text)) stack.push(token.text);
    else if (['}', ']', ')'].includes(token.text)) stack.pop();
  }

  return stack;
}

export function edictIndentAt(source: string, position: number): string {
  return EDICT_INDENT.repeat(Math.min(128, delimiters(parseEdict(source.slice(0, position)).tokens).length));
}

export function edictNewline(source: string, from: number, to = from): { change: EdictTextChange; cursor: number } {
  const indent = edictIndentAt(source, from);
  const before = source
    .slice(source.lastIndexOf('\n', from - 1) + 1, from)
    .trimEnd()
    .at(-1);
  const after = source.slice(to).split('\n', 1)[0];
  const pair = before === '{' ? '}' : before === '[' ? ']' : before === '(' ? ')' : '';
  const closing = pair && after.trim() === pair;
  const insert = '\n' + indent + (closing ? '\n' + indent.slice(EDICT_INDENT.length) : '');

  return {
    change: { from, to: closing ? to + after.search(EDICT_NON_WHITESPACE) : to, insert },
    cursor: from + 1 + indent.length
  };
}

export function edictIndentChanges(source: string): EdictTextChange[] {
  const parsed = parseEdict(source);

  if (!parsed.tokens.length || parsed.issues.some((issue) => issue.detail?.startsWith('token recognition error')))
    return [];

  const changes: EdictTextChange[] = [];
  const stack: string[] = [];

  let from = 0;
  let tokenIndex = 0;

  for (const line of source.split('\n')) {
    const end = from + line.length;
    const lineTokens: EdictToken[] = [];

    while (tokenIndex < parsed.tokens.length && parsed.tokens[tokenIndex].from <= end) {
      lineTokens.push(parsed.tokens[tokenIndex++]);
    }

    const content = line.replace(EDICT_LEADING_INDENT, '');
    const leading = line.length - content.length;
    const closing = EDICT_CLOSING_BRACKET_RUN.exec(content)?.[0].length ?? 0;
    const indent = content.trim() ? EDICT_INDENT.repeat(Math.min(128, Math.max(0, stack.length - closing))) : '';

    if (line.slice(0, leading) !== indent) changes.push({ from, to: from + leading, insert: indent });

    delimiters(lineTokens, stack);

    from = end + 1;
  }

  return changes;
}

export function applyEdictChanges(source: string, changes: EdictTextChange[]): string {
  for (const change of [...changes].sort((a, b) => b.from - a.from))
    source = source.slice(0, change.from) + change.insert + source.slice(change.to);

  return source;
}

export function edictFormatChanges(source: string): EdictTextChange[] {
  const changes = edictIndentChanges(source);
  const tokens = parseEdict(source).tokens.filter((token) => token.kind !== 'comment');

  if (tokens[0]?.text !== 'language' || tokens[1]?.kind !== 'string') return changes;

  const end = source.indexOf('\n', tokens[1].to);

  if (end < 0 || !source.slice(end + 1).trim()) return changes;

  if (EDICT_LINE_BREAK.test(source.slice(end + 1))) return changes;

  const newline = source[end - 1] === '\r' ? '\r\n' : '\n';
  const indentation = changes.find((change) => change.from === end + 1);

  if (indentation) indentation.insert = newline + indentation.insert;
  else changes.push({ from: end + 1, to: end + 1, insert: newline });

  return changes.sort((left, right) => left.from - right.from);
}

export function formatEdict(source: string): string {
  return applyEdictChanges(source, edictFormatChanges(source));
}

export function edictSourceChange(before: string, after: string): EdictTextChange {
  let start = 0;
  let oldEnd = before.length;
  let newEnd = after.length;

  while (start < oldEnd && start < newEnd && before[start] === after[start]) start++;

  while (oldEnd > start && newEnd > start && before[oldEnd - 1] === after[newEnd - 1]) {
    oldEnd--;
    newEnd--;
  }

  return { from: start, to: oldEnd, insert: after.slice(start, newEnd) };
}
