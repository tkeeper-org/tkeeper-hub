import {
  EDICT_CLOSING_BRACKET,
  EDICT_INDENTED_CLOSING_BRACKET,
  EDICT_COMPLETION_SUFFIX,
  EDICT_LEADING_SPACES,
  EDICT_AUTO_CLOSE_BOUNDARY,
  EDICT_BRACKET_PAIRS,
  EDICT_COMPLETION_LIMIT,
  EDICT_EDITOR_LINE_HEIGHT,
  EDICT_EDITOR_PADDING,
  EDICT_HIGHLIGHT_TOKEN_LIMIT,
  EDICT_VISIBLE_LINES
} from '../../constant/edict-editor.ts';
import { useEffect, useId, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { RefObject, TargetedKeyboardEvent } from 'preact';
import type { EdictCompletionContext, EdictToken, EdictType } from '../../model/edict.ts';
import type { EdictEdit, EdictEditorHandle, EdictFold, EdictSelection } from '../../model/edict-editor.ts';
import { edictCompletionAllowed, edictCompletions } from '../../util/edict-language.ts';
import {
  edictBackspaceEdit,
  edictClosingEdit,
  edictEnterEdit,
  edictFormatEdit,
  edictPasteEdit,
  edictReplace,
  edictTabEdit
} from '../../util/edict-text-editing.ts';
import { EdictHistory } from '../../util/edict-history.ts';
import {
  edictFoldRanges,
  edictSourcePosition,
  edictVisiblePosition,
  foldedEdict,
  visibleEdictFolds
} from '../../util/edict-folding.ts';
import { parseEdict } from '../../language/edict/parser.ts';
import { normalizeEdictAddresses } from '../../util/edict-document.ts';
import { EdictTextOverlay } from './EdictTextOverlay.tsx';
import { EdictCompletionMenu } from './EdictCompletionMenu.tsx';

export function EdictTextEditor({
  source,
  onChange,
  readOnly,
  tokens,
  api,
  inputTypes,
  completionContext,
  modules,
  compact,
  onCursor
}: {
  source: string;
  onChange: (source: string) => void;
  readOnly: boolean;
  tokens: EdictToken[];
  api: RefObject<EdictEditorHandle | null>;
  inputTypes: Record<string, EdictType>;
  completionContext?: EdictCompletionContext;
  modules: string[];
  compact: boolean;
  onCursor: (cursor: { position: number; line: number; column: number }) => void;
}) {
  const input = useRef<HTMLTextAreaElement>(null);
  const highlight = useRef<HTMLDivElement>(null);
  const gutter = useRef<HTMLDivElement>(null);

  const value = useRef(source);
  const selection = useRef<EdictSelection>({ from: 0, to: 0 });
  const history = useRef(new EdictHistory());

  const composing = useRef(false);
  const focusAfter = useRef(false);
  const compositionStart = useRef<EdictEdit | null>(null);

  const tabFocus = useRef(false);
  const activeFolds = useRef<EdictFold[]>([]);
  const completionsId = useId();

  const [position, setPosition] = useState(0);
  const [suggest, setSuggest] = useState(false);
  const [selected, setSelected] = useState(0);

  const [find, setFind] = useState(false);
  const [query, setQuery] = useState('');

  const [folds, setFolds] = useState<EdictFold[]>([]);
  const [top, setTop] = useState(0);

  const projected = useMemo(() => foldedEdict(source, folds), [source, folds]);

  const sourceLines = useMemo(() => {
    const starts = [0];

    for (let at = source.indexOf('\n'); at >= 0; at = source.indexOf('\n', at + 1)) starts.push(at + 1);

    return starts;
  }, [source]);

  const lines = useMemo(() => {
    let offset = 0;

    return projected.split('\n').map((text) => {
      const line = { text, offset };

      offset += text.length + 1;

      return line;
    });
  }, [projected]);

  const displayedTokens = useMemo(
    () => (folds.length ? parseEdict(projected).tokens : tokens),
    [projected, tokens, folds]
  );
  const foldMarkers = useMemo(
    () => visibleEdictFolds(folds).map((fold) => ({ position: edictVisiblePosition(fold.from, folds), fold })),
    [folds]
  );

  const candidates =
    suggest && !readOnly && (!compact || completionContext)
      ? edictCompletions(source, position, inputTypes, completionContext, modules).slice(0, EDICT_COMPLETION_LIMIT)
      : [];
  const activeOption = Math.min(selected, candidates.length - 1);

  const ranges = useMemo(() => edictFoldRanges(tokens), [tokens]);
  const first = Math.min(lines.length - 1, Math.max(0, Math.floor(top / EDICT_EDITOR_LINE_HEIGHT) - 2));
  const visible = lines.slice(first, first + EDICT_VISIBLE_LINES);
  const lastVisible = visible.at(-1)!;
  const endOfVisible = lastVisible.offset + lastVisible.text.length;

  const paintedTokens = displayedTokens
    .filter((token) => token.to >= visible[0].offset && token.from <= endOfVisible)
    .slice(0, EDICT_HIGHLIGHT_TOKEN_LIMIT);

  function lineAt(position: number): number {
    let from = 0;
    let to = sourceLines.length;

    while (from < to) {
      const middle = (from + to) >>> 1;

      if (sourceLines[middle] <= position) from = middle + 1;
      else to = middle;
    }

    return from;
  }

  function currentSelection(): EdictSelection {
    const field = input.current;

    return field
      ? {
          from: edictSourcePosition(field.selectionStart, activeFolds.current),
          to: edictSourcePosition(field.selectionEnd, activeFolds.current, field.selectionStart !== field.selectionEnd)
        }
      : selection.current;
  }

  function syncCursor(next = currentSelection()) {
    selection.current = next;
    setPosition(next.to);

    const before = value.current.slice(0, next.to);
    const line = before.split('\n').length;

    onCursor({ position: next.to, line, column: next.to - before.lastIndexOf('\n') });
  }

  function restoreSelection(next: EdictSelection, focus = false) {
    const field = input.current;

    if (!field) return;

    field.setSelectionRange(
      edictVisiblePosition(next.from, activeFolds.current),
      edictVisiblePosition(next.to, activeFolds.current)
    );

    if (focus) field.focus({ preventScroll: true });

    syncCursor(next);
  }

  function unfold(): EdictSelection {
    const next = currentSelection();

    if (activeFolds.current.length && input.current) {
      input.current.value = value.current;
      input.current.setSelectionRange(next.from, next.to);
      activeFolds.current = [];
      setFolds([]);
    }

    return next;
  }

  function commit(edit: EdictEdit, kind = '', remember = true) {
    if (readOnly || !input.current) return;

    finishComposition();

    const before = currentSelection();

    if (remember) history.current.record(value.current, edit.source, before, edit.selection, kind);

    value.current = edit.source;

    activeFolds.current = [];
    setFolds([]);
    setSuggest(false);

    input.current.value = edit.source;
    input.current.setSelectionRange(edit.selection.from, edit.selection.to);
    selection.current = edit.selection;
    focusAfter.current = true;

    onChange(edit.source);
    syncCursor(edit.selection);
    input.current.focus({ preventScroll: true });
  }

  function moveTo(from: number, to = from) {
    const field = input.current;

    if (!field) return;

    activeFolds.current = [];
    setFolds([]);
    field.value = value.current;
    field.setSelectionRange(from, to);

    const line = value.current.slice(0, from).split('\n').length - 1;

    field.scrollTop = Math.max(0, line * EDICT_EDITOR_LINE_HEIGHT - field.clientHeight / 2);
    field.focus({ preventScroll: true });
    syncCursor({ from, to });
    scroll();
  }

  function toggleFold(fold: EdictFold) {
    selection.current = currentSelection();
    focusAfter.current = true;
    setSuggest(false);
    setFolds((items) =>
      items.some((item) => item.from === fold.from) ? items.filter((item) => item.from !== fold.from) : [...items, fold]
    );
  }

  function scroll() {
    const field = input.current;

    if (!field) return;

    if (highlight.current) {
      highlight.current.scrollTop = field.scrollTop;
      highlight.current.scrollLeft = field.scrollLeft;
    }
    if (gutter.current) gutter.current.scrollTop = field.scrollTop;

    setTop(field.scrollTop);
  }

  function change(event: Event) {
    const field = input.current!;

    if (readOnly) {
      field.value = projected;

      return;
    }
    if (activeFolds.current.length) {
      unfold();

      return;
    }

    const kind = (event as InputEvent).inputType ?? '';

    if (!composing.current && !kind.includes('Composition')) finishComposition();

    let next = { from: field.selectionStart, to: field.selectionEnd };
    const shouldAlignClosingBracket =
      !composing.current &&
      EDICT_CLOSING_BRACKET.test((event as InputEvent).data ?? '') &&
      EDICT_INDENTED_CLOSING_BRACKET.test(
        field.value.slice(field.value.lastIndexOf('\n', next.from - 1) + 1, next.from)
      );

    if (shouldAlignClosingBracket) {
      const aligned = edictClosingEdit(field.value, next);

      field.value = aligned.source;
      next = aligned.selection;
      field.setSelectionRange(next.from, next.to);
    }
    if (!compositionStart.current) history.current.record(value.current, field.value, selection.current, next, kind);

    value.current = field.value;
    setFolds([]);
    onChange(field.value);
    syncCursor(next);
    setSuggest(
      !composing.current &&
        EDICT_COMPLETION_SUFFIX.test(field.value.slice(0, next.to)) &&
        edictCompletionAllowed(field.value, next.to)
    );
    setSelected(0);
  }

  function undo(redo = false) {
    finishComposition();

    const edit = redo ? history.current.redo(value.current) : history.current.undo(value.current);

    if (edit) commit(edit, '', false);
  }

  function finishComposition() {
    const start = compositionStart.current;

    if (!start || composing.current) return;

    compositionStart.current = null;
    history.current.record(start.source, value.current, start.selection, selection.current, 'composition');
  }

  function startComposition() {
    finishComposition();
    composing.current = true;
    setSuggest(false);
    compositionStart.current = { source: value.current, selection: unfold() };
  }

  function copy(event: ClipboardEvent, cut = false) {
    if (!activeFolds.current.length) return;

    const range = currentSelection();

    event.preventDefault();

    if (!event.clipboardData) {
      unfold();

      return;
    }

    event.clipboardData.setData('text/plain', value.current.slice(range.from, range.to));

    const canCutSelection = cut && !readOnly && range.from !== range.to;

    if (canCutSelection) commit(edictReplace(value.current, range, ''));
  }

  function accept(index = activeOption) {
    const candidate = candidates[index];

    if (!candidate) return;

    const before = value.current.slice(0, candidate.from);
    const indent = EDICT_LEADING_SPACES.exec(before.slice(before.lastIndexOf('\n') + 1))![0];
    const insert = candidate.apply.replaceAll('\n', '\n' + indent);

    commit(edictReplace(value.current, { from: candidate.from, to: position }, insert));
  }

  function search(back = false) {
    if (!query) return;

    const start = currentSelection();
    const from = back ? value.current.lastIndexOf(query, start.from - 1) : value.current.indexOf(query, start.to);
    const wrapped = from >= 0 ? from : back ? value.current.lastIndexOf(query) : value.current.indexOf(query);

    if (wrapped >= 0) moveTo(wrapped, wrapped + query.length);
  }

  function key(event: TargetedKeyboardEvent<HTMLTextAreaElement>) {
    const composingKey = event.isComposing || composing.current || event.keyCode === 229;

    if (composingKey) {
      event.stopPropagation();

      return;
    }

    finishComposition();

    const modifier = event.metaKey || event.ctrlKey;

    if (modifier && event.key.toLowerCase() === 'f') {
      event.preventDefault();
      setFind(true);
      setSuggest(false);

      return;
    }

    const findNextKey = modifier && event.key.toLowerCase() === 'g' && query;

    if (findNextKey) {
      event.preventDefault();
      search(event.shiftKey);

      return;
    }

    const dismissEditorPopup = event.key === 'Escape' && (candidates.length || find);

    if (dismissEditorPopup) {
      event.preventDefault();
      setSuggest(false);
      setFind(false);

      return;
    }
    if (event.key === 'Escape') {
      setSuggest(false);
      tabFocus.current = true;

      return;
    }

    if (readOnly) return;

    editingKey(event, modifier);
  }

  function editingKey(event: TargetedKeyboardEvent<HTMLTextAreaElement>, modifier: boolean) {
    const shortcut = event.key.toLowerCase();
    const historyKey = modifier && (shortcut === 'z' || shortcut === 'y');

    if (historyKey) {
      event.preventDefault();
      undo(event.shiftKey || shortcut === 'y');

      return;
    }

    const completionKey = (modifier && event.code === 'Space') || (event.ctrlKey && event.key === ' ');

    if (completionKey) {
      event.preventDefault();
      syncCursor();
      setSuggest(true);
      setSelected(0);

      return;
    }
    if (candidates.length && ['ArrowDown', 'ArrowUp'].includes(event.key)) {
      event.preventDefault();
      setSelected((index) => (index + (event.key === 'ArrowDown' ? 1 : candidates.length - 1)) % candidates.length);

      return;
    }
    if (event.key === 'Tab') {
      if (modifier || event.altKey) return;

      if (tabFocus.current) {
        tabFocus.current = false;

        return;
      }

      event.preventDefault();

      if (candidates.length && !event.shiftKey) accept();
      else commit(edictTabEdit(value.current, unfold(), event.shiftKey));

      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      commit(edictEnterEdit(value.current, unfold()));

      return;
    }

    const formatKey = event.altKey && event.shiftKey && shortcut === 'f';

    if (formatKey) {
      event.preventDefault();
      commit(edictFormatEdit(value.current, unfold()));

      return;
    }
    if (event.key === 'Backspace') {
      const edit = edictBackspaceEdit(value.current, currentSelection());

      if (edit) {
        event.preventDefault();
        commit(edit);

        return;
      }
    }

    bracketKey(event, modifier);
  }

  function bracketKey(event: TargetedKeyboardEvent<HTMLTextAreaElement>, modifier: boolean) {
    const range = currentSelection();
    const source = value.current;
    const close = EDICT_BRACKET_PAIRS[event.key];

    const canRemoveBracketPair =
      event.key === 'Backspace' &&
      range.from === range.to &&
      EDICT_BRACKET_PAIRS[source[range.from - 1]] === source[range.from] &&
      edictCompletionAllowed(source, range.from - 1);

    if (canRemoveBracketPair) {
      event.preventDefault();
      commit(edictReplace(source, { from: range.from - 1, to: range.to + 1 }, ''));

      return;
    }

    const canSkipClosingBracket =
      range.from === range.to &&
      source[range.from] === event.key &&
      (event.key === '"'
        ? !edictCompletionAllowed(source, range.from)
        : EDICT_CLOSING_BRACKET.test(event.key) && edictCompletionAllowed(source, range.from));

    if (canSkipClosingBracket) {
      event.preventDefault();
      restoreSelection({ from: range.from + 1, to: range.to + 1 });
      setSuggest(false);

      return;
    }

    const canInsertBracketPair =
      !modifier &&
      close &&
      edictCompletionAllowed(source, range.from) &&
      (range.from !== range.to ||
        !source[range.from] ||
        EDICT_AUTO_CLOSE_BOUNDARY.test(source[range.from]));

    if (canInsertBracketPair) {
      event.preventDefault();

      const next = edictReplace(source, range, event.key + source.slice(range.from, range.to) + close);

      next.selection = { from: range.from + 1, to: range.to + 1 };
      commit(next);
    }
  }

  useImperativeHandle(api, () => ({
    source: () => value.current,
    replace: (next, from = selection.current.from, to = from) => commit({ source: next, selection: { from, to } }),
    insert: (text) => commit(edictReplace(value.current, currentSelection(), text)),
    format: () => commit(edictFormatEdit(value.current, currentSelection())),
    focus: () => input.current?.focus({ preventScroll: true }),
    goToLine: (line) => {
      const at = value.current
        .split('\n')
        .slice(0, Math.max(0, line - 1))
        .join('\n').length;

      moveTo(line <= 1 ? 0 : Math.min(value.current.length, at + 1));
    }
  }));

  useLayoutEffect(() => {
    input.current?.setAttribute('spellcheck', 'false');

    if (source === value.current) return;

    const next = {
      from: Math.min(selection.current.from, source.length),
      to: Math.min(selection.current.to, source.length)
    };

    if (!compositionStart.current && source === normalizeEdictAddresses(value.current))
      history.current.normalizeLatest(value.current, source, next);
    else history.current.clear();

    value.current = source;
    compositionStart.current = null;
    composing.current = false;
    setFolds([]);
    setSuggest(false);

    if (input.current) {
      input.current.value = source;
      input.current.setSelectionRange(next.from, next.to);
    }

    syncCursor(next);
  }, [source]);

  useEffect(() => {
    setSuggest(false);
  }, [modules.join(',')]);

  useEffect(() => {
    if (find)
      input.current
        ?.closest('.edict-text-editor')
        ?.querySelector<HTMLInputElement>('[aria-label="Find in source"]')
        ?.focus({ preventScroll: true });
  }, [find]);

  useLayoutEffect(() => {
    activeFolds.current = folds;

    if (focusAfter.current) {
      focusAfter.current = false;
      restoreSelection(selection.current);
    }

    scroll();
  }, [projected, top]);

  return (
    <div class="edict-text-editor">
      {find && (
        <div class="edict-find">
          <input
            aria-label="Find in source"
            value={query}
            onInput={(event) => setQuery(event.currentTarget.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter') {
                event.preventDefault();
                search(event.shiftKey);
              }
              if (event.key === 'Escape') {
                event.preventDefault();
                setFind(false);
                input.current?.focus({ preventScroll: true });
              }
            }}
          />
          <button type="button" onClick={() => search(true)} aria-label="Previous match">
            ↑
          </button>
          <button type="button" onClick={() => search()} aria-label="Next match">
            ↓
          </button>
          <button
            type="button"
            onClick={() => {
              setFind(false);
              input.current?.focus({ preventScroll: true });
            }}
            aria-label="Close search"
          >
            ×
          </button>
        </div>
      )}
      <div class="edict-text-surface">
        <div class="edict-editor-gutter" ref={gutter} aria-label="Source lines">
          <div style={{ height: lines.length * EDICT_EDITOR_LINE_HEIGHT + EDICT_EDITOR_PADDING * 2 }}>
            <div style={{ paddingTop: EDICT_EDITOR_PADDING + first * EDICT_EDITOR_LINE_HEIGHT }}>
              {visible.map((line, index) => {
                const at = edictSourcePosition(line.offset, folds);
                const number = lineAt(at);

                const range = ranges.find((item) => item.line === number);
                const folded = range && folds.some((item) => item.from === range.from);

                return (
                  <div class="edict-gutter-line" key={first + index}>
                    <span>{number}</span>
                    {range && (
                      <button
                        type="button"
                        class="edict-fold-toggle"
                        aria-label={`${folded ? 'Expand' : 'Fold'} block at line ${number}`}
                        aria-expanded={!folded}
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => toggleFold(range)}
                      >
                        <svg viewBox="0 0 16 16" aria-hidden="true">
                          <path d={folded ? 'm6 3 5 5-5 5' : 'm3 6 5 5 5-5'} />
                        </svg>
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
        <div class="edict-editor-highlight" ref={highlight} aria-hidden="true">
          <pre
            style={{
              minHeight: lines.length * EDICT_EDITOR_LINE_HEIGHT + EDICT_EDITOR_PADDING * 2,
              minWidth: input.current?.scrollWidth || undefined
            }}
          >
            <code style={{ display: 'block', paddingTop: first * EDICT_EDITOR_LINE_HEIGHT }}>
              {visible.map((line, index) => (
                <div class="edict-overlay-line" key={first + index}>
                  <EdictTextOverlay
                    source={line.text}
                    tokens={paintedTokens}
                    offset={line.offset}
                    folds={foldMarkers}
                    onExpand={toggleFold}
                  />
                </div>
              ))}
            </code>
          </pre>
        </div>
        <textarea
          class="edict-editor-input"
          ref={input}
          aria-label={readOnly ? 'Published authority source' : 'Authority source editor'}
          readOnly={readOnly}
          value={projected}
          wrap="off"
          spellcheck={false}
          autoComplete="off"
          autoCapitalize="off"
          autoCorrect="off"
          aria-autocomplete="list"
          aria-expanded={candidates.length > 0}
          aria-controls={candidates.length ? completionsId : undefined}
          aria-activedescendant={candidates.length ? `${completionsId}-${activeOption}` : undefined}
          onInput={change}
          onSelect={() => {
            syncCursor();
          }}
          onClick={() => {
            syncCursor();
            setSuggest(false);
          }}
          onScroll={scroll}
          onKeyDown={key}
          onKeyUp={(event) => {
            if (composing.current || event.isComposing) return;

            syncCursor();

            if (['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) setSuggest(false);
          }}
          onBlur={() => setSuggest(false)}
          onBeforeInput={(event) => {
            if (readOnly || composing.current) return;
            if ((event as InputEvent).isComposing) return;

            if (
              (event as InputEvent).inputType === 'historyUndo' ||
              (event as InputEvent).inputType === 'historyRedo'
            ) {
              event.preventDefault();
              undo((event as InputEvent).inputType === 'historyRedo');
            } else unfold();
          }}
          onCopy={(event) => copy(event)}
          onCut={(event) => copy(event, true)}
          onPaste={(event) => {
            if (readOnly || composing.current) return;

            const text = event.clipboardData?.getData('text/plain');

            if (!text) return;

            event.preventDefault();
            commit(edictPasteEdit(value.current, unfold(), text));
          }}
          onCompositionStart={startComposition}
          onCompositionEnd={() => {
            composing.current = false;
          }}
        />
        {candidates.length > 0 && (
          <EdictCompletionMenu
            field={input}
            source={projected}
            from={edictVisiblePosition(candidates[0].from, folds)}
            caret={edictVisiblePosition(position, folds)}
            items={candidates}
            selected={activeOption}
            id={completionsId}
            onSelect={setSelected}
            onAccept={accept}
            onDismiss={() => setSuggest(false)}
          />
        )}
      </div>
    </div>
  );
}
