import type { Hub } from '../../model/hub.ts';
import { ErrorNotice, Loading } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { PolicySimulation } from './PolicySimulation.tsx';

export function PolicySimulationPage({
  hub,
  id,
  version,
  draft = false,
  source,
  loading,
  error,
  onBack,
  onRetry,
  onSourceLine
}: {
  hub: Hub;
  id: string;
  version?: string;
  draft?: boolean;
  source?: string;
  loading?: boolean;
  error?: Error | null;
  onRetry?: () => void;
  onBack: () => void;
  onSourceLine?: (line: number) => void;
}) {
  const versionLabel = version ? `Version ${version}` : undefined;
  const subtitle = draft ? ['Draft', versionLabel].filter(Boolean).join(' · ') : versionLabel;

  return (
    <>
      <button type="button" class="back-link" onClick={onBack}>
        <Icon name="back" size={16} />
        Back to authority
      </button>
      <header class="page-head">
        <div>
          <h1>Simulate {id}</h1>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </header>
      {loading && <Loading label="Loading publication…" />}
      {error && <ErrorNotice error={error} />}
      {error && onRetry && <button type="button" class="button" onClick={onRetry}>Try again</button>}
      {source && <PolicySimulation hub={hub} source={source} active unfinished={false} onSourceLine={onSourceLine} />}
    </>
  );
}
