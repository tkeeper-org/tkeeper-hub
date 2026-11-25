import { useAccess } from '../../util/useAccess.ts';
import type { PolicyKeyUsage } from '../../model/policy-lifecycle.ts';
import type { PolicyVersion } from '../../model/policy.ts';
import { ErrorNotice } from '../common/Feedback.tsx';
import { ListLoading, ListRows } from '../common/ListRows.tsx';

export function PolicyUsage({
  keys,
  selected,
  loading = false,
  error = null,
  onRefresh,
  compact = false
}: {
  keys: PolicyKeyUsage[] | null;
  selected?: PolicyVersion;
  loading?: boolean;
  error?: Error | null;
  onRefresh?: () => void;
  compact?: boolean;
}) {
  const access = useAccess();

  if (!access.actions.inventory) return null;

  const matching = keys?.filter((key) => !selected || key.oci === selected.oci) ?? [];

  return (
    <section class={`policy-key-usage${compact ? ' compact' : ''}`}>
      <div class="section-heading">
        <div>
          <h2>{selected ? `Keys using version ${selected.version}` : 'Keys using this authority'}</h2>
          {!compact && <p class="field-note">Current key generations. Older generations may still retain published versions.</p>}
        </div>
        {onRefresh && (
          <button type="button" class="text-button" onClick={onRefresh}>
            {compact ? 'Refresh' : 'Refresh usage'}
          </button>
        )}
      </div>
      <ErrorNotice error={error} />
      {loading ? (
        <ListLoading label="Loading key usage…" compact />
      ) : keys && !error ? (
        matching.length ? (
          <div class="table-scroll">
            <table>
              <thead>
                <tr>
                  <th>Key</th>
                  <th>Generation</th>
                  <th>Version label</th>
                </tr>
              </thead>
              <ListRows batch={keys}>
                {matching.map((key) => (
                  <tr key={`${key.keyId}-${key.generation}`}>
                    <td>{key.keyId}</td>
                    <td>{key.generation}</td>
                    <td>{key.version ?? (key.oci ? 'External version' : 'Unversioned authority')}</td>
                  </tr>
                ))}
              </ListRows>
            </table>
          </div>
        ) : (
          <p class="secondary">
            {selected
              ? 'No current key generation uses this version.'
              : 'No current key generation uses this authority.'}
          </p>
        )
      ) : (
        !error && <p class="secondary">Current key usage has not been checked.</p>
      )}
    </section>
  );
}
