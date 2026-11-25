import type { Json } from '../../model/hub.ts';
import { explorerUrl } from '../../util/explorer.ts';

export function ExplorerValue({
  value,
  explorer,
  display = value
}: {
  value: string;
  explorer?: Json;
  display?: string;
}) {
  const url = explorerUrl(explorer, value);
  const name =
    explorer && typeof explorer === 'object' && !Array.isArray(explorer) && typeof explorer.name === 'string'
      ? explorer.name
      : 'explorer';

  return url ? (
    <a
      class="explorer-link"
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      referrerPolicy="no-referrer"
      title={`Open in ${name}`}
    >
      {display}
      <span aria-hidden="true"> ↗</span>
    </a>
  ) : (
    <>{display}</>
  );
}
