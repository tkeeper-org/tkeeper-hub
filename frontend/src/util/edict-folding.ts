import type { EdictFold } from '../model/edict-editor.ts';
import type { EdictToken } from '../model/edict.ts';

export function edictFoldRanges(tokens: EdictToken[]): EdictFold[] {
  const stack: EdictToken[] = [];
  const ranges: EdictFold[] = [];

  for (const token of tokens) {
    if (token.kind !== 'operator') continue;

    if (token.text === '{') {
      stack.push(token);
    } else if (token.text === '}') {
      const open = stack.pop();

      if (!open) continue;

      if (token.line > open.line) ranges.push({ from: open.to, to: token.from, line: open.line });
    }
  }

  return ranges;
}

export function visibleEdictFolds(folds: EdictFold[]): EdictFold[] {
  const visible: EdictFold[] = [];

  for (const fold of [...folds].sort((a, b) => a.from - b.from || b.to - a.to))
    if (!visible.some((item) => item.to >= fold.to)) visible.push(fold);

  return visible;
}

export function foldedEdict(source: string, folds: EdictFold[]): string {
  for (const fold of visibleEdictFolds(folds).reverse())
    source = source.slice(0, fold.from) + '…' + source.slice(fold.to);

  return source;
}

export function edictVisiblePosition(position: number, folds: EdictFold[]): number {
  let offset = 0;

  for (const fold of visibleEdictFolds(folds)) {
    if (position < fold.from) break;

    if (position < fold.to) return fold.from - offset;

    offset += fold.to - fold.from - 1;
  }

  return position - offset;
}

export function edictSourcePosition(position: number, folds: EdictFold[], end = false): number {
  let offset = 0;

  for (const fold of visibleEdictFolds(folds)) {
    const from = fold.from - offset;

    if (position < from) break;

    if (position < from + 1) return end ? fold.to : fold.from;

    offset += fold.to - fold.from - 1;
  }

  return position + offset;
}
