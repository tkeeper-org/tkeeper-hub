import { useLayoutEffect, useRef } from 'preact/hooks';
import type { RefObject } from 'preact';
import type { EdictCompletion } from '../../model/edict.ts';
import { scrollOptionIntoView } from '../../util/focus.ts';
import {
  EDICT_COMPLETION_GAP,
  EDICT_COMPLETION_HEIGHT,
  EDICT_COMPLETION_MARGIN,
  EDICT_COMPLETION_WIDTH,
  EDICT_EDITOR_LINE_HEIGHT
} from '../../constant/edict-editor.ts';

export function EdictCompletionMenu({
  field,
  source,
  from,
  caret,
  items,
  selected,
  id,
  onSelect,
  onAccept,
  onDismiss
}: {
  field: RefObject<HTMLTextAreaElement | null>;
  source: string;
  from: number;
  caret: number;
  items: EdictCompletion[];
  selected: number;
  id: string;
  onSelect: (index: number) => void;
  onAccept: (index: number) => void;
  onDismiss: () => void;
}) {
  const mirror = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const cursor = useRef<HTMLSpanElement>(null);
  const menu = useRef<HTMLUListElement>(null);

  const before = source.slice(0, from);
  const lineStart = before.lastIndexOf('\n') + 1;
  const line = before.split('\n').length - 1;

  useLayoutEffect(() => {
    const input = field.current;
    const list = menu.current;
    const measure = mirror.current;

    if (!input || !list) return;

    if (!measure) return;

    const place = () => {
      const surface = input.parentElement!.getBoundingClientRect();
      const viewport = input.getBoundingClientRect();

      if (!input.clientWidth || !input.clientHeight) return;

      measure.style.left = `${input.offsetLeft - input.scrollLeft}px`;
      measure.style.top = `${line * EDICT_EDITOR_LINE_HEIGHT - input.scrollTop}px`;

      const word = anchor.current!.getBoundingClientRect();
      const caret = cursor.current!.getBoundingClientRect();

      const left = Math.max(viewport.left, 0) - surface.left + EDICT_COMPLETION_MARGIN;
      const right =
        Math.min(viewport.left + input.clientWidth, window.innerWidth) - surface.left - EDICT_COMPLETION_MARGIN;
      const top = Math.max(viewport.top, 0) - surface.top + EDICT_COMPLETION_MARGIN;
      const bottom =
        Math.min(viewport.top + input.clientHeight, window.innerHeight) - surface.top - EDICT_COMPLETION_MARGIN;

      const caretOutsideViewport =
        caret.bottom <= top + surface.top ||
        caret.top >= bottom + surface.top ||
        caret.left < viewport.left ||
        caret.left > viewport.left + input.clientWidth ||
        right <= left;

      if (caretOutsideViewport) {
        onDismiss();

        return;
      }

      list.style.maxWidth = `${Math.min(EDICT_COMPLETION_WIDTH, right - left)}px`;
      list.style.minWidth = `${Math.min(240, right - left)}px`;

      const below = bottom - (word.bottom - surface.top) - EDICT_COMPLETION_GAP;
      const above = word.top - surface.top - top - EDICT_COMPLETION_GAP;
      const height = Math.min(EDICT_COMPLETION_HEIGHT, list.scrollHeight + 2);
      const up = below < height && above > below;
      const available = up ? above : below;

      if (available < 28) {
        onDismiss();

        return;
      }

      list.style.maxHeight = `${Math.min(EDICT_COMPLETION_HEIGHT, available)}px`;

      const leftEdge = Math.max(left, Math.min(word.left - surface.left, right - list.offsetWidth));
      const topEdge = up
        ? word.top - surface.top - list.offsetHeight - EDICT_COMPLETION_GAP
        : word.bottom - surface.top + EDICT_COMPLETION_GAP;

      list.style.left = `${leftEdge}px`;
      list.style.top = `${topEdge}px`;
      list.dataset.side = up ? 'above' : 'below';
      list.style.visibility = 'visible';
    };

    function scroll(event: Event) {
      if (!(event.target instanceof Node) || !menu.current?.contains(event.target)) place();
    }

    place();

    const observer = typeof ResizeObserver === 'undefined' ? undefined : new ResizeObserver(place);

    observer?.observe(input);
    window.addEventListener('resize', place);
    window.addEventListener('scroll', scroll, true);

    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', scroll, true);
    };
  }, [source, from, caret, items, onDismiss]);

  useLayoutEffect(() => {
    const list = menu.current;
    const row = list?.children[selected] as HTMLElement | undefined;

    if (!list || !row) return;

    scrollOptionIntoView(list, row);
  }, [selected, items]);

  return (
    <>
      <div class="edict-completion-measure" ref={mirror} aria-hidden="true">
        {source.slice(lineStart, from)}
        <span ref={anchor} />
        {source.slice(from, caret)}
        <span ref={cursor} />
      </div>
      <ul class="edict-completions" ref={menu} role="listbox" id={id} aria-label="Code suggestions">
        {items.map((item, index) => (
          <li
            role="option"
            id={`${id}-${index}`}
            aria-selected={index === selected}
            key={`${item.label}:${index}`}
            onMouseDown={(event) => event.preventDefault()}
            onMouseMove={() => onSelect(index)}
          >
            <button
              type="button"
              tabIndex={-1}
              onClick={() => onAccept(index)}
              title={[item.detail, item.info].filter(Boolean).join('\n')}
            >
              <span>{item.label}</span>
              <span>{item.detail}</span>
            </button>
          </li>
        ))}
      </ul>
    </>
  );
}
