import { useMemo, useState } from 'preact/hooks';
import type { Hub } from '../../model/hub.ts';
import { assignedAuthoritySource, assignedKey, authorityDigest } from '../../util/key-authority.ts';
import { policyIdentity } from '../../util/policy.ts';
import { analyzeEdict } from '../../util/edict-language.ts';
import { useAccess } from '../../util/useAccess.ts';
import { useResource } from '../../util/useResource.ts';
import { ErrorNotice, Empty, Loading } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { AuthorityDetailHead } from './AuthorityDetailHead.tsx';
import { PolicyExplanation } from './PolicyExplanation.tsx';
import { PolicySimulationPage } from './PolicySimulationPage.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';

export function AssignedAuthorityPage({
  hub,
  keyId,
  authorityId,
  onBack
}: {
  hub: Hub;
  keyId: string;
  authorityId: string;
  onBack: () => void;
}) {
  const access = useAccess();

  const allowed = access.actions.inventory === true && access.actions.readAuthorities === true;

  const key = useResource(
    hub,
    allowed ? `/v1/compliance/inventory?historical=false&logicalId=${encodeURIComponent(keyId)}&limit=1` : '',
    (value) => assignedKey(value, keyId)
  );

  const authority = key.data?.authorities.find((value) => value.id === authorityId);

  const source = useResource(
    hub,
    authority?.oci ? `/v1/policies/registry/policy?tag=${encodeURIComponent(authorityDigest(authority.oci))}` : '',
    (value) => assignedAuthoritySource(value, authority!)
  );

  const [view, setView] = useState<'rules' | 'source' | 'simulate'>('rules');
  const [focusLine, setFocusLine] = useState<number>();

  const analysis = useMemo(() => source.data?.format === 'EDICT' ? analyzeEdict(source.data.source) : undefined, [source.data]);
  const document = analysis?.document;
  const identity = document ? { type: document.intent, version: document.version } :
    source.data && !analysis ? policyIdentity(source.data.source, source.data.format) : null;

  function showSource(line?: number) {
    setFocusLine(line);
    setView('source');
  }

  const canSimulate = allowed && access.actions.writeAuthorities === true && !hub.example && source.data?.format === 'EDICT' && !source.loading;

  if (view === 'simulate' && canSimulate && source.data) {
    return (
      <PolicySimulationPage
        hub={hub}
        id={authorityId}
        version={identity?.version}
        source={source.data.source}
        onBack={() => setView('rules')}
        onSourceLine={showSource}
      />
    );
  }

  return (
    <>
      <button class="back-link" onClick={onBack}>
        <Icon name="back" size={16} />
        {keyId}
      </button>
      <AuthorityDetailHead
        id={authorityId}
        type={identity?.type}
        title={document?.title}
        description={document?.description}
        actions={source.data && (
          <>
          {canSimulate && <button type="button" class="button" onClick={() => setView('simulate')}>Simulate</button>}
          <button class="button" onClick={() => view === 'source' ? setView('rules') : showSource()}>
            <Icon name={view === 'source' ? 'eye' : 'code'} size={16} />
            {view === 'source' ? 'View rules' : 'View source'}
          </button>
          </>
        )}
      >
        {key.data && (
          <AuthorityMetadata version={identity?.version} generation={key.data.generation} />
        )}
      </AuthorityDetailHead>
      {!allowed ? (
        <Empty title="Assigned rules unavailable">Open the authority from the Authorities library.</Empty>
      ) : (
        <>
          <ErrorNotice error={key.error ?? source.error} />
          {key.error && (
            <button class="button" onClick={key.reload}>
              Try again
            </button>
          )}
          {source.error && (
            <button class="button" onClick={source.reload}>
              Try again
            </button>
          )}
          {key.loading || source.loading ? (
            <Loading />
          ) : (
            !key.error &&
            !source.error &&
            !authority && (
              <Empty title="Authority no longer assigned">Return to the key to see its current authorities.</Empty>
            )
          )}
          {source.data && (
            <>
              {view === 'source' ? (
                <PolicySourceEditor
                  source={source.data.source}
                  format={source.data.format}
                  onChange={() => {}}
                  roots={[]}
                  issues={[]}
                  focusLine={focusLine}
                  readOnly
                />
              ) : (
                <div class="authority-detail-reader">
                  <PolicyExplanation
                    hub={hub}
                    source={source.data.source}
                    format={source.data.format}
                    analysis={analysis}
                    onSourceLine={showSource}
                    showType={false}
                    detail
                  />
                </div>
              )}
            </>
          )}
        </>
      )}
    </>
  );
}

export function AuthorityMetadata({ version, generation }: { version?: string; generation: number }) {
  return (
    <dl class="authority-metadata">
      {version && (
        <div>
          <dt>Version</dt>
          <dd><bdi>{version}</bdi></dd>
        </div>
      )}
      <div>
        <dt>Key generation</dt>
        <dd>{generation}</dd>
      </div>
    </dl>
  );
}
