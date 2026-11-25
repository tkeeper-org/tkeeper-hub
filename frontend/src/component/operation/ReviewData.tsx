import { useState } from 'preact/hooks';
import type { ReviewDocument } from '../../model/review.ts';
import { downloadText } from '../../util/download.ts';
import { pretty } from '../../util/json.ts';
import { useCopy } from '../../util/useCopy.ts';
import { Icon } from '../common/Icon.tsx';

export function ReviewData({ documents }: { documents: ReviewDocument[] }) {
  const [selected, select] = useState('');

  const document = documents.find((entry) => entry.id === selected) ?? documents[0];

  if (!document) return null;

  return (
    <section class="panel review-data" aria-label="Request data">
      <div class="panel-head">
        <h2>Data</h2>
        {documents.length > 1 && (
          <nav class="review-document-nav" aria-label="Data source">
            {documents.map(({ id, label }) => (
              <button
                key={id}
                type="button"
                class="text-button"
                aria-pressed={id === document.id}
                onClick={() => select(id)}
              >
                {label}
              </button>
            ))}
          </nav>
        )}
      </div>
      <DocumentContent key={document.id} document={document} showLabel={documents.length === 1} />
    </section>
  );
}

function DocumentContent({ document, showLabel }: { document: ReviewDocument; showLabel: boolean }) {
  const source = pretty(document.value);
  const filename = document.download?.filename ?? document.id + '.json';

  const clipboard = useCopy(source, 'Could not copy JSON');

  return (
    <div class="panel-body">
      <div class="review-data-tools">
        {showLabel && <h3>{document.label}</h3>}
        <button type="button" class="text-button" onClick={clipboard.copy}>
          <Icon name="copy" size={16} /> Copy JSON
        </button>
        <button type="button" class="text-button" onClick={() => downloadText(source, filename, 'application/json')}>
          {document.download?.label ?? 'Download JSON'}
        </button>
        <span role="status">{clipboard.copied ? 'Copied' : clipboard.error?.message}</span>
      </div>
      <pre tabIndex={0} aria-label={document.label}>
        <code>{source}</code>
      </pre>
    </div>
  );
}
