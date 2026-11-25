import type { Hub } from '../../model/hub.ts';
import { systemCheckLabel } from '../../util/system.ts';
import { useResource } from '../../util/useResource.ts';
import { JsonView } from '../common/JsonView.tsx';

export function SystemRead({ hub, path, label }: { hub: Hub; path: string; label: string }) {
  const resource = useResource(hub, path, (value) => ({ value }));

  const value = resource.data?.value;
  const summary =
    value === undefined
      ? 'No response'
      : value === null && label === 'Health'
        ? 'Healthy'
        : value === null && label === 'Readiness'
          ? 'Ready'
          : systemCheckLabel(value);

  const failed = resource.error || ['Unhealthy', 'Unavailable', 'Not ready'].includes(summary);

  return (
    <>
      <div class="diagnostic-row">
        <span>{label}</span>
        <span class={failed ? 'danger-text' : 'secondary'}>
          {resource.loading ? 'Checking…' : resource.error ? resource.error.message : summary}
        </span>
      </div>
      {summary === 'Response received' && value && typeof value === 'object' && (
        <JsonView value={value} label={`${label} details`} />
      )}
    </>
  );
}
