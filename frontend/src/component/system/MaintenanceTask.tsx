import { BUILDER_SEARCH_WORDS } from '../../constant/policy-builder.ts';
import { useState } from 'preact/hooks';
import { INTEGRITY_ROTATION_NOTICE, SYSTEM_TASKS as TASKS } from '../../constant/system.ts';
import type { Hub, JsonObject } from '../../model/hub.ts';
import type { KeeperInitialization } from '../../model/system.ts';
import { identityPage } from '../../util/json.ts';
import {
  systemTaskSafety,
  prepareInitialization,
  prepareUnseal,
  exampleUnsealShares,
  prepareRecovery
} from '../../util/system.ts';
import { useResource } from '../../util/useResource.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { RecordFields } from '../common/RecordFields.tsx';
import { StateLabel } from '../common/Status.tsx';
import { TaskFlow } from '../workspace/TaskFlow.tsx';
import { MaintenanceResult } from './MaintenanceResult.tsx';

export function MaintenanceTask({
  hub,
  task,
  targetId,
  keeperId,
  threshold: currentThreshold,
  total: currentTotal,
  initialization,
  peers,
  unsealThreshold,
  onDone,
  onFinish
}: {
  hub: Hub;
  task: string;
  targetId: string;
  keeperId: number;
  threshold: number;
  total: number;
  initialization?: KeeperInitialization;
  peers: JsonObject;
  unsealThreshold: number;
  onDone: () => void;
  onFinish: () => void;
}) {
  const [setup] = useState(initialization);
  const [peerId, setPeerId] = useState(setup ? String(setup.peerId ?? '') : String(keeperId || 1));
  const [threshold, setThreshold] = useState(
    String(setup?.threshold ?? (currentThreshold || (setup?.total === 1 ? 1 : 2)))
  );
  const [total, setTotal] = useState(String(setup?.total ?? (currentTotal || 3)));

  const [shares, setShares] = useState('');
  const [reset, setReset] = useState(false);

  const [keyId, setKeyId] = useState('');
  const [helpers, setHelpers] = useState<number[]>([]);

  const [sharesSaved, setSharesSaved] = useState(false);
  const [sharesIssued, setSharesIssued] = useState(false);

  useUnsavedChanges(sharesIssued && !sharesSaved);

  const keys = useResource(
    hub,
    task === 'recovery' || task === 'consistency/fix' ? '/v1/identities?limit=100' : '',
    identityPage
  );

  const config = TASKS.find((item) => item.id === task)!;
  const unsealShares = shares.split(BUILDER_SEARCH_WORDS).filter(Boolean);
  const needsKey = task === 'consistency/fix' || task === 'recovery';
  const configuredInitialization = task === 'initialize' && setup?.peerId !== undefined && setup.threshold !== undefined;

  function prepare() {
    let body: JsonObject | undefined;
    let path = `/v1/system/${task}`;

    if (task === 'initialize') {
      body = prepareInitialization(peerId, threshold, total);
    } else if (task === 'unseal') {
      body = prepareUnseal(unsealShares, reset);
    } else if (needsKey) {
      const id = keyId.trim();

      if (!id) throw new Error('Enter a key ID.');

      if (task === 'consistency/fix') {
        path += `?keyId=${encodeURIComponent(id)}`;
      } else {
        body = prepareRecovery(keyId, helpers, currentThreshold, currentTotal, keeperId);
      }
    }

    return { path, body };
  }

  return (
    <TaskFlow
      hub={hub}
      title={config.title}
      action={config.action}
      prepare={prepare}
      initialReview={configuredInitialization ? prepare() : undefined}
      {...systemTaskSafety(task, keyId)}
      onDone={onDone}
      onFinish={onFinish}
      finishDisabled={sharesIssued && !sharesSaved}
      summary={
        <>
          <p>{config.detail}</p>
          <dl class="review-list">
            {task === 'initialize' && (
              <>
                <div>
                  <dt>Peer ID</dt>
                  <dd>{peerId}</dd>
                </div>
                <div>
                  <dt>Quorum</dt>
                  <dd>
                    {threshold} of {total} peers
                  </dd>
                </div>
              </>
            )}
            {task === 'unseal' && (
              <>
                <div>
                  <dt>Shares</dt>
                  <dd>{unsealShares.length}</dd>
                </div>
                <div>
                  <dt>Previous progress</dt>
                  <dd>{reset ? 'Reset before submitting' : 'Keep'}</dd>
                </div>
              </>
            )}
            {keyId && (
              <div>
                <dt>Key</dt>
                <dd>{keyId}</dd>
              </div>
            )}
            {task === 'recovery' && (
              <div>
                <dt>Helper peers</dt>
                <dd>{helpers.join(', ')}</dd>
              </div>
            )}
          </dl>
          {task === 'integrity/rotate' && (
            <Notice tone="danger" title="Restart the entire cluster afterwards">
              {INTEGRITY_ROTATION_NOTICE}
            </Notice>
          )}
          {task === 'recovery' && (
            <Notice tone="danger">
              Recovery replaces this peer’s shares and metadata for this key with the state agreed by the selected
              helpers.
            </Notice>
          )}
        </>
      }
      renderResult={(result) => (
        <MaintenanceResult
          task={task}
          value={result.body}
          peerId={peerId}
          threshold={threshold}
          total={total}
          sharesSaved={sharesSaved}
          onSharesSaved={setSharesSaved}
          onSharesIssued={setSharesIssued}
        />
      )}
    >
      <p class="form-intro">{config.detail}</p>
      {task === 'integrity/rotate' && (
        <Notice tone="danger" title="Cluster restart required">
          {INTEGRITY_ROTATION_NOTICE}
        </Notice>
      )}
      {task === 'initialize' && !configuredInitialization && (
        <>
          {setup && (
            <RecordFields
              value={{
                ...(setup.peerId !== undefined ? { 'Peer ID': setup.peerId } : {}),
                ...(setup.threshold !== undefined ? { 'Required peers': setup.threshold } : {}),
                'Total peers': setup.total
              }}
            />
          )}
          <div class="form-grid">
            {setup?.peerId === undefined && (
              <label class="field">
                Peer ID
                <input
                  type="number"
                  min="1"
                  max={Number(total) || 255}
                  step="1"
                  value={peerId}
                  required
                  onInput={(event) => setPeerId(event.currentTarget.value)}
                />
              </label>
            )}
            {setup?.threshold === undefined && (
              <label class="field">
                Required peers
                <input
                  type="number"
                  min={Number(total) === 1 ? 1 : 2}
                  max={Number(total) || 255}
                  step="1"
                  value={threshold}
                  required
                  onInput={(event) => setThreshold(event.currentTarget.value)}
                />
              </label>
            )}
            {!setup && (
              <label class="field">
                Total peers
                <input
                  type="number"
                  min="1"
                  max="255"
                  step="1"
                  value={total}
                  required
                  onInput={(event) => setTotal(event.currentTarget.value)}
                />
              </label>
            )}
          </div>
          {!setup && <p class="field-note">Every peer in a cluster must use the same quorum.</p>}
        </>
      )}
      {task === 'unseal' && (
        <>
          <label class="field">
            Unseal shares
            <textarea
              class="editor"
              value={shares}
              rows={7}
              required
              onInput={(event) => setShares(event.currentTarget.value)}
              spellcheck={false}
              placeholder="One share per line"
            />
          </label>
          {hub.example && (
            <button
              class="text-button"
              type="button"
              onClick={() =>
                setShares(exampleUnsealShares(targetId, Math.max(1, Math.min(255, unsealThreshold))).join('\n'))
              }
            >
              Use demo shares
            </button>
          )}
          <label class="checkbox-field">
            <input type="checkbox" checked={reset} onChange={(event) => setReset(event.currentTarget.checked)} />
            Reset previous unseal progress
          </label>
        </>
      )}
      {needsKey && (
        <>
          <label class="field">
            Key
            <input
              list="maintenance-keys"
              value={keyId}
              required
              maxLength={256}
              onInput={(event) => setKeyId(event.currentTarget.value)}
              spellcheck={false}
              autoComplete="off"
            />
            <datalist id="maintenance-keys">
              {keys.data?.items.map((key) => (
                <option key={key.keyId} value={key.keyId} />
              ))}
            </datalist>
          </label>
          <ErrorNotice error={keys.error} />
        </>
      )}
      {task === 'consistency/fix' && (
        <p class="field-note">
          Make sure the other peers are available. The result will show whether the key is consistent or needs recovery
          or rotation.
        </p>
      )}
      {task === 'recovery' && (
        <fieldset class="authority-entry">
          <legend>Helper peers</legend>
          <p class="field-note">
            Choose exactly {currentThreshold} other peers. They must agree on the key and its current generation.
          </p>
          {Array.from({ length: currentTotal }, (_, index) => index + 1)
            .filter((id) => id !== keeperId)
            .map((id) => (
              <label class="check-field" key={id}>
                <input
                  type="checkbox"
                  checked={helpers.includes(id)}
                  onChange={(event) =>
                    setHelpers((previous) =>
                      event.currentTarget.checked ? [...previous, id] : previous.filter((value) => value !== id)
                    )
                  }
                />
                <span>
                  Peer {id}
                  {peers[String(id)] && (
                    <>
                      {' '}
                      · <StateLabel value={peers[String(id)]} />
                    </>
                  )}
                </span>
              </label>
            ))}
          <p class="field-note">
            {helpers.length} of {currentThreshold} selected
          </p>
        </fieldset>
      )}
    </TaskFlow>
  );
}
