import { EDICT_INDENT_STEP, EDICT_SPACES_ONLY, EDICT_INDENT } from '../constant/edict-editor.ts';
import type { EdictEdit, EdictSelection } from '../model/edict-editor.ts';
import type { EdictTextChange } from '../model/edict.ts';
import { applyEdictChanges, edictFormatChanges, edictIndentChanges, edictNewline } from './edict-editor.ts';

export function edictReplace(source: string, selection: EdictSelection, insert: string): EdictEdit {
  const next = source.slice(0, selection.from) + insert + source.slice(selection.to);
  const position = selection.from + insert.length;

  return { source: next, selection: { from: position, to: position } };
}

export function edictMapPosition(position: number, changes: EdictTextChange[]): number {
  let offset = 0;

  for (const change of changes) {
    if (position < change.from) break;
    if (position <= change.to) return change.from + offset + Math.min(position - change.from, change.insert.length);

    offset += change.insert.length - (change.to - change.from);
  }

  return position + offset;
}

export function edictApplyEdit(source: string, selection: EdictSelection, changes: EdictTextChange[]): EdictEdit {
  return {
    source: applyEdictChanges(source, changes),
    selection: { from: edictMapPosition(selection.from, changes), to: edictMapPosition(selection.to, changes) }
  };
}

export function edictEnterEdit(source: string, selection: EdictSelection): EdictEdit {
  const next = edictNewline(source, selection.from, selection.to);

  return { source: applyEdictChanges(source, [next.change]), selection: { from: next.cursor, to: next.cursor } };
}

export function edictTabEdit(source: string, selection: EdictSelection, less = false): EdictEdit {
  const start = source.lastIndexOf('\n', selection.from - 1) + 1;
  const end = selection.to > selection.from && source[selection.to - 1] === '\n' ? selection.to - 1 : selection.to;

  if (!less && selection.from === selection.to)
    return edictReplace(source, selection, EDICT_INDENT.slice((selection.from - start) % EDICT_INDENT.length));

  const changes: EdictTextChange[] = [];

  for (let at = start; at <= end; ) {
    const remove = less ? (EDICT_INDENT_STEP.exec(source.slice(at))?.[0].length ?? 0) : 0;

    changes.push({ from: at, to: at + remove, insert: less ? '' : EDICT_INDENT });

    const next = source.indexOf('\n', at);

    if (next < 0) break;

    at = next + 1;
  }

  const next = edictApplyEdit(source, selection, changes);

  if (!less && selection.from === start) next.selection.from += EDICT_INDENT.length;

  return next;
}

export function edictBackspaceEdit(source: string, selection: EdictSelection): EdictEdit | null {
  const start = source.lastIndexOf('\n', selection.from - 1) + 1;
  const before = source.slice(start, selection.from);

  if (selection.from !== selection.to || !EDICT_SPACES_ONLY.test(before)) return null;

  return edictReplace(
    source,
    { from: selection.from - (before.length % EDICT_INDENT.length || EDICT_INDENT.length), to: selection.to },
    ''
  );
}

export function edictPasteEdit(source: string, selection: EdictSelection, text: string): EdictEdit {
  const next = edictReplace(source, selection, text.replaceAll('\r\n', '\n').replaceAll('\r', '\n'));

  return edictApplyEdit(next.source, next.selection, edictIndentChanges(next.source));
}

export function edictFormatEdit(source: string, selection: EdictSelection): EdictEdit {
  return edictApplyEdit(source, selection, edictFormatChanges(source));
}

export function edictClosingEdit(source: string, selection: EdictSelection): EdictEdit {
  const start = source.lastIndexOf('\n', selection.from - 1) + 1;

  return edictApplyEdit(
    source,
    selection,
    edictIndentChanges(source).filter((change) => change.from === start)
  );
}
