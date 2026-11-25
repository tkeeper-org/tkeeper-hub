import { EDICT_LEADING_SPACES, EDICT_INDENT } from '../../constant/edict-editor.ts';
import type { EdictToken } from '../../model/edict.ts';
import type { EdictFold, EdictFoldMarker } from '../../model/edict-editor.ts';

export function EdictTextOverlay({
  source,
  tokens,
  offset = 0,
  folds = [],
  onExpand
}: {
  source: string;
  tokens: EdictToken[];
  offset?: number;
  folds?: EdictFoldMarker[];
  onExpand?: (fold: EdictFold) => void;
}) {
  let position = 0;

  const indent = EDICT_LEADING_SPACES.exec(source)![0].length;
  const guides = Math.min(64, Math.floor(indent / EDICT_INDENT.length));

  function text(from: number, to: number) {
    let at = from;

    const content = folds
      .filter((item) => item.position >= offset + from && item.position < offset + to)
      .flatMap(({ position, fold }) => {
        const start = position - offset;
        const prefix = source.slice(at, start);

        at = start + 1;

        return [
          prefix,
          <button
            class="edict-fold-placeholder"
            type="button"
            tabIndex={-1}
            key={position}
            title="Expand block"
            onMouseDown={(event) => event.preventDefault()}
            onClick={() => onExpand?.(fold)}
          >
            …
          </button>
        ];
      });

    return [...content, source.slice(at, to)];
  }

  const content = tokens
    .filter((token) => token.to > offset && token.from < offset + source.length)
    .flatMap((token) => {
      const from = Math.max(position, token.from - offset);
      const to = Math.min(source.length, token.to - offset);

      if (to <= from) return [];

      const gap = text(position, from);

      position = to;

      return [
        gap,
        <span class={`edict-token-${token.kind}`} key={from}>
          {text(from, to)}
        </span>
      ];
    });

  return (
    <>
      <span class="edict-indent-guides" aria-hidden="true">
        {Array.from({ length: guides }, (_, index) => (
          <span key={index}>{EDICT_INDENT}</span>
        ))}
      </span>
      {content}
      {text(position, source.length)}
      {!source && ' '}
    </>
  );
}
