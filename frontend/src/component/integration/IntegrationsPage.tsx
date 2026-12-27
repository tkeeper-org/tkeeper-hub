import type { Hub } from '../../model/hub.ts';
import { integrations } from '../../util/integration.ts';
import { useResource } from '../../util/useResource.ts';
import { ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { IntegrationPanel } from './IntegrationPanel.tsx';

export function IntegrationsPage({ hub }: { hub: Hub }) {
  const resource = useResource(hub, '/v1/integrations', integrations);

  const page = resource.data;
  const editable = page?.items.some((item) => item.managedBy === 'HUB');
  const missing = editable ? page?.missingConfiguration ?? [] : [];

  return (
    <>
      <header class="page-head">
        <div>
          <h1>Integrations</h1>
          <p>Send alerts about operations to the tools your team uses.</p>
        </div>
      </header>
      <ErrorNotice error={resource.error} />
      {resource.loading && !page && <Loading />}
      {missing.length > 0 && (
        <Notice tone="warning" title="The Hub backend needs configuration">
          Set {missing.join(' and ')} on every replica to save integrations here.
        </Notice>
      )}
      {page?.items.map((item) => (
        <IntegrationPanel
          key={`${item.id}-${item.revision}`}
          hub={hub}
          initial={item}
          events={page.events}
          locked={missing.length > 0}
          onReload={resource.reload}
        />
      ))}
    </>
  );
}
