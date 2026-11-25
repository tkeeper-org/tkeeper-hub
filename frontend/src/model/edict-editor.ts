import type { EdictTextChange } from './edict.ts';

export interface EdictSelection {
  from: number;
  to: number;
}
export interface EdictEdit {
  source: string;
  selection: EdictSelection;
}
export interface EdictHistoryEntry {
  change: EdictTextChange;
  deleted: string;
  before: EdictSelection;
  after: EdictSelection;
  time: number;
  kind: string;
}
export interface EdictFold {
  from: number;
  to: number;
  line: number;
}
export interface EdictFoldMarker {
  position: number;
  fold: EdictFold;
}
export interface EdictEditorHandle {
  source(): string;
  replace(source: string, from?: number, to?: number): void;
  insert(source: string): void;
  format(): void;
  focus(): void;
  goToLine(line: number): void;
}
