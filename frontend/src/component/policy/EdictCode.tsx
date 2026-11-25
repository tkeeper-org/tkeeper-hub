import type { EdictToken } from '../../model/edict.ts';
import { parseEdict } from '../../language/edict/parser.ts';

export function EdictCode({ source, tokens = parseEdict(source).tokens }: { source: string; tokens?: EdictToken[] }) {
  let position = 0;

  const content = tokens.flatMap((token) => {
    const gap = source.slice(position, token.from);

    position = token.to;

    return [
      gap,
      <span class={`edict-token-${token.kind}`} key={token.from}>
        {source.slice(token.from, token.to)}
      </span>
    ];
  });

  return (
    <pre class="edict-code-fallback">
      <code>
        {content}
        {source.slice(position)}
      </code>
    </pre>
  );
}
