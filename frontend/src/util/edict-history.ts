import { EDICT_HISTORY_BYTES, EDICT_HISTORY_GROUP_MS, EDICT_HISTORY_LIMIT } from '../constant/edict-editor.ts';
import type { EdictEdit, EdictHistoryEntry, EdictSelection } from '../model/edict-editor.ts';
import { edictSourceChange } from './edict-editor.ts';

export class EdictHistory {
  private past: EdictHistoryEntry[] = [];
  private future: EdictHistoryEntry[] = [];

  clear(): void {
    this.past = [];
    this.future = [];
  }

  normalizeLatest(before: string, after: string, selection: EdictSelection): void {
    const entry = this.past.pop();

    if (!entry) {
      this.future = [];

      return;
    }

    const original =
      before.slice(0, entry.change.from) + entry.deleted + before.slice(entry.change.from + entry.change.insert.length);

    this.record(original, after, entry.before, selection, entry.kind);
  }

  record(before: string, after: string, selection: EdictSelection, next: EdictSelection, kind = ''): void {
    if (before === after) return;

    const change = edictSourceChange(before, after);
    const entry = {
      change,
      deleted: before.slice(change.from, change.to),
      before: selection,
      after: next,
      time: Date.now(),
      kind
    };
    const previous = this.past.at(-1);
    const continuesInsertion =
      kind === 'insertText' &&
      previous?.kind === kind &&
      !entry.deleted &&
      !previous.deleted &&
      !change.insert.includes('\n') &&
      change.from === previous.change.from + previous.change.insert.length &&
      entry.time - previous.time < EDICT_HISTORY_GROUP_MS;

    if (continuesInsertion) {
      previous.change.insert += change.insert;
      previous.after = next;
      previous.time = entry.time;
    } else this.past.push(entry);

    this.future = [];

    let bytes = this.past.reduce((size, item) => size + (item.change.insert.length + item.deleted.length) * 2, 0);

    while (this.past.length > EDICT_HISTORY_LIMIT || bytes > EDICT_HISTORY_BYTES) {
      const removed = this.past.shift()!;

      bytes -= (removed.change.insert.length + removed.deleted.length) * 2;
    }
  }

  undo(source: string): EdictEdit | null {
    const entry = this.past.pop();

    if (!entry) return null;

    this.future.push(entry);

    return {
      source:
        source.slice(0, entry.change.from) +
        entry.deleted +
        source.slice(entry.change.from + entry.change.insert.length),
      selection: entry.before
    };
  }

  redo(source: string): EdictEdit | null {
    const entry = this.future.pop();

    if (!entry) return null;

    this.past.push(entry);

    return {
      source:
        source.slice(0, entry.change.from) +
        entry.change.insert +
        source.slice(entry.change.from + entry.deleted.length),
      selection: entry.after
    };
  }
}
