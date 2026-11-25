import { MAX_KEY_GENERATION } from '../../constant/command.ts';
import { useState } from 'preact/hooks';
import type { Hub } from '../../model/hub.ts';
import { keyGenerationHistory } from '../../util/commands.ts';
import { useResource } from '../../util/useResource.ts';
import { Notice } from '../common/Feedback.tsx';
import { Select } from '../common/Select.tsx';

export function DestroyGenerationFields({ hub, keyId, canReadHistory, generation, active, threshold, maximum, loading, pending, onChange }: {
  hub: Hub;
  keyId: string;
  canReadHistory: boolean;
  generation: string;
  active?: number;
  threshold?: number | null;
  maximum?: number;
  loading: boolean;
  pending: boolean;
  onChange: (value: string) => void;
}) {
  const [cursor, setCursor] = useState('');
  const [earlierPages, setEarlierPages] = useState<number[]>([]);

  const showHistory = canReadHistory && Boolean(maximum) && !pending && !loading;
  const history = useResource(
    hub,
    showHistory ? `/v1/compliance/inventory?logicalId=${encodeURIComponent(keyId)}&historical=true&limit=100${cursor ? `&lastSeen=${encodeURIComponent(cursor)}` : ''}` : '',
    (value) => keyGenerationHistory(value, keyId)
  );
  const generations = [...new Set([...earlierPages, ...(history.data?.generations ?? [])])]
    .filter((value) => value <= (maximum ?? 0)).sort((a, b) => b - a);
  const next = history.data?.nextCursor;

  return (
    <div class="key-generation-fields">
      <dl class="key-setup-facts">
        <div>
          <dt>Active generation</dt>
          <dd>{active ?? (loading ? 'Checking…' : 'Unavailable')}</dd>
        </div>
      </dl>
      {pending ? (
        <Notice tone="warning">Wait for the pending generation to settle before deleting an older one.</Notice>
      ) : maximum === 0 ? (
        <p class="secondary">There are no generations eligible for deletion.</p>
      ) : showHistory && !history.error ? (
        <>
          {generations.length > 0 || history.loading ? (
            <label class="field">
              Generation to delete
              <Select value={generation} required disabled={!generations.length} onChange={(event) => onChange(event.currentTarget.value)}>
                <option value="">{history.loading && !generations.length ? 'Loading generations…' : 'Choose a generation'}</option>
                {generations.map((value) => <option key={value} value={value}>Generation {value}</option>)}
              </Select>
            </label>
          ) : <p class="secondary">{next ? 'No eligible generations on this page.' : 'There are no generations eligible for deletion.'}</p>}
          {next && next !== cursor && (
            <button class="text-button" type="button" onClick={() => {
              setEarlierPages(generations);
              setCursor(next);
            }}>
              Load older generations
            </button>
          )}
        </>
      ) : (
        <label class="field">
          Generation to delete
          <input
            type="number"
            min="1"
            max={maximum ?? MAX_KEY_GENERATION}
            step="1"
            value={generation}
            onInput={(event) => onChange(event.currentTarget.value)}
            disabled={loading}
            required
          />
          <span class="field-note">
            {threshold != null && threshold > 1
              ? 'Choose a generation at least two behind the active one.'
              : threshold === 1 ? 'Choose a generation older than the active one.'
                : 'Keeper will check whether this generation can be deleted.'}
          </span>
        </label>
      )}
    </div>
  );
}
