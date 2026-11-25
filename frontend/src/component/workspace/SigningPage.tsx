import { operationActionReason, operationClusterReason } from '../../util/operation.ts';
import { permissionReason } from '../../constant/permissions.ts';
import { useRef, useState } from 'preact/hooks';
import type { Hub, JsonObject, Operation } from '../../model/hub.ts';
import { identityPage, object, parseJson } from '../../util/json.ts';
import { keyAccess } from '../../util/access.ts';
import { useAccess } from '../../util/useAccess.ts';
import { useResource } from '../../util/useResource.ts';
import { ErrorNotice, Loading } from '../common/Feedback.tsx';
import { AuthorityCommand } from '../key/AuthorityCommand.tsx';
import { KeySelector } from './KeySelector.tsx';
import { VerifySignedRequest } from './VerifySignedRequest.tsx';
import { signedCommandFile } from '../../util/signature-file.ts';
import { downloadJson } from '../../util/download.ts';
import { WorkspaceTabs } from '../common/WorkspaceTabs.tsx';
import { TaskFlow } from './TaskFlow.tsx';
import { ClusterAvailabilityNotice } from '../common/ClusterAvailabilityNotice.tsx';
import { SIGNING_TASKS } from '../../constant/signing.ts';

export function SigningPage({
  hub,
  onOperation,
  initialTask = 'sign'
}: {
  hub: Hub;
  onOperation: (operation: Operation) => void;
  initialTask?: string;
}) {
  const access = useAccess();

  const availableTasks = SIGNING_TASKS.filter((item) => access.actions[item.permission]);
  const unavailable = Boolean(access.cluster && operationClusterReason('sign', access.cluster));

  const knownTasks = useRef(availableTasks);

  if (!unavailable) knownTasks.current = availableTasks;

  const tasks = unavailable
    ? SIGNING_TASKS.filter((item) => [...knownTasks.current, ...availableTasks].some((known) => known.id === item.id))
    : availableTasks;

  const [selectedTask, setTask] = useState(initialTask);

  const task = tasks.some((item) => item.id === selectedTask) ? selectedTask : tasks[0]?.id;

  const keys = useResource(
    hub,
    tasks.length && access.actions.identityList && task !== 'verify' ? '/v1/identities?limit=100' : '',
    identityPage
  );

  const knownKeys = useRef<ReturnType<typeof identityPage>['items'] | null>(null);

  if (keys.data) knownKeys.current = keys.data.items;

  const listedKeys = keys.data?.items ?? (unavailable ? knownKeys.current : null);

  return (
    <>
      <header class="page-head">
        <div>
          <h1>Signing</h1>
        </div>
      </header>
      <ClusterAvailabilityNotice cluster={access.cluster} purpose="signing" />
      {tasks.length ? (
        <>
          <WorkspaceTabs
            value={task!}
            items={SIGNING_TASKS}
            disabled={Object.fromEntries(
              SIGNING_TASKS.map((item) => [
                item.id,
                tasks.some((task) => task.id === item.id)
                  ? undefined
                  : permissionReason(
                      false,
                      item.id === 'verify'
                        ? 'verify signatures'
                        : item.id === 'compose'
                          ? 'compose artifacts'
                          : 'sign requests'
                    )
              ])
            )}
            onChange={setTask}
            label="Signing tasks"
          />
          {task === 'verify' ? (
            <VerifySignedRequest hub={hub} />
          ) : (
            <SigningForm
              key={task}
              hub={hub}
              task={task!}
              keys={listedKeys}
              keysLoading={keys.loading}
              keysError={keys.error}
              onOperation={onOperation}
            />
          )}
        </>
      ) : (
        !unavailable && (
          <WorkspaceTabs
            value=""
            items={SIGNING_TASKS}
            disabled={Object.fromEntries(
              SIGNING_TASKS.map((item) => [item.id, permissionReason(false, item.label.toLowerCase() + ' requests')])
            )}
            onChange={setTask}
            label="Signing tasks"
          />
        )
      )}
    </>
  );
}

function SigningForm({
  hub,
  task,
  keys,
  keysLoading,
  keysError,
  onOperation
}: {
  hub: Hub;
  task: string;
  keys: ReturnType<typeof identityPage>['items'] | null;
  keysLoading: boolean;
  keysError: Error | null;
  onOperation: (operation: Operation) => void;
}) {
  const access = useAccess();

  const [keyId, setKeyId] = useState('');
  const [command, setCommand] = useState('');
  const [tweak, setTweak] = useState('');

  const selected = keys?.find((key) => key.keyId === keyId);

  const permissions = useResource(
    hub,
    keyId ? `/v1/keys/capabilities?keyId=${encodeURIComponent(keyId)}` : '',
    keyAccess
  );

  const canDescribe = permissions.data?.canSign === true;
  const unavailable = Boolean(access.cluster && operationClusterReason('sign', access.cluster));

  const knownDescription = useRef('');

  if (canDescribe) knownDescription.current = keyId;

  const showDescription = canDescribe || (unavailable && Boolean(keyId) && knownDescription.current === keyId);
  const allowed = access.actions[task] === true && canDescribe && !unavailable;
  const signing = task === 'sign';
  const title = signing ? 'Sign a request' : 'Compose an artifact';

  function prepare() {
    if (!allowed || !keyId) throw new Error('Choose a key and complete the request fields.');

    if (!command) throw new Error('Choose a key and complete the request fields.');

    const body: JsonObject = { keyId, command: object(parseJson(command)) };
    const derivationTweak = tweak.trim();

    if (derivationTweak) body.tweak = derivationTweak;

    return { path: `/v1/signatures${signing ? '' : '/compose'}`, body, idempotent: true };
  }

  return (
    <TaskFlow
      hub={hub}
      title={title}
      reviewTitle={signing ? 'Review signing request' : 'Review artifact'}
      action={signing ? 'Sign request' : 'Compose artifact'}
      prepare={prepare}
      submitDisabled={!allowed || !command}
      unavailableReason={
        !access.actions[task]
          ? operationActionReason(
              false,
              signing ? 'sign requests' : 'compose artifacts',
              access.cluster,
              'sign'
            )
          : permissions.data && !permissions.data.canSign
            ? permissionReason(false, 'sign with this key')
            : undefined
      }
      onOperation={onOperation}
      resultTitle={signing ? 'Signature ready' : 'Artifact ready'}
      resultActions={(result, request) => {
        const file = signing && request.body ? signedCommandFile(object(request.body), result.body) : null;
        const filename = file ? 'signed-request.json' : 'result.json';

        return (
          <button type="button" class="button" onClick={() => downloadJson(file ?? result.body, filename)}>
            {file ? 'Download signed request' : 'Download result'}
          </button>
        );
      }}
    >
      <KeySelector
        keys={keys}
        loading={keysLoading}
        value={keyId}
        onChange={(value) => {
          setKeyId(value);
          setCommand('');
        }}
      />
      <ErrorNotice error={keysError} />
      <ErrorNotice error={permissions.error} />
      {permissions.loading && <Loading />}
      {showDescription && (
        <AuthorityCommand key={keyId} hub={hub} identity={selected} keyId={keyId} onChange={setCommand} />
      )}
      {showDescription && (
        <details class="form-disclosure">
          <summary>Key tweak</summary>
          <label class="field">
            <span class="field-label">
              Key tweak <span class="optional">Optional</span>
            </span>
            <input
              value={tweak}
              onInput={(event) => setTweak(event.currentTarget.value)}
              autoComplete="off"
              spellcheck={false}
            />
          </label>
        </details>
      )}
    </TaskFlow>
  );
}
