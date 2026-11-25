import { useEdictAnalysis } from '../../util/useEdictAnalysis.ts';
import nativeTypes from '../../constant/edict-native-types.json' with { type: 'json' };
import type { EdictType } from '../../model/edict.ts';
import { ActionButton } from '../common/ActionButton.tsx';
import { POLICY_WRITE_REASON } from '../../constant/permissions.ts';
import { Select } from '../common/Select.tsx';
import { MotionRegion } from '../common/MotionRegion.tsx';
import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import { POLICY_MAX_BYTES, POLICY_ROOTS, POLICY_TYPE_LABELS } from '../../constant/policy.ts';
import { ApiError } from '../../exception/ApiError.ts';
import type { Hub } from '../../model/hub.ts';
import type {
  PolicyCapabilities,
  PolicyDraft,
  PolicyEditingView,
  PolicyFormat,
  PolicyHelp,
  PolicyIssue,
  PolicySource,
  PolicyValidation,
  PolicyVersion
} from '../../model/policy.ts';
import {
  lintPolicySource,
  policyDraft,
  policyIdProblem,
  policyIdentity,
  policySource,
  policyValidation,
  policyVersion
} from '../../util/policy.ts';
import { parsePolicyDocument, serializePolicyDocument } from '../../util/policy-document.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { PolicySourceEditor } from './PolicySourceEditor.tsx';
import { PolicyExplanation } from './PolicyExplanation.tsx';
import { PolicySimulationPage } from './PolicySimulationPage.tsx';
import { PolicySimulation } from './PolicySimulation.tsx';
import { confirmDiscard } from '../../util/confirmation.ts';
import {
  latestPublishedVersion,
  nextPolicyVersion,
  publishedVersionFor,
  withPolicyVersion
} from '../../util/policy-lifecycle.ts';
import { usePolicyContext } from '../../util/usePolicyContext.ts';
import { PolicyUsage } from './PolicyUsage.tsx';
import { useResource } from '../../util/useResource.ts';
import { normalizeEdictAddresses, switchEdictIntent } from '../../util/edict-document.ts';
import { edictPolicyIssues } from '../../util/edict-diagnostics.ts';
import { edictOptionalFieldIssue } from '../../util/edict-language.ts';
import { downloadEdictInstructions } from '../../util/edict-instructions.ts';
import { EdictIssues } from './EdictIssues.tsx';
import { EDICT_INTENTS } from '../../constant/edict.ts';
import { useAccess } from '../../util/useAccess.ts';
import { edictFunctionModules } from '../../util/edict-functions.ts';
import { PolicyDraftConflict, PolicyDraftSummary } from './PolicyDraftStatus.tsx';
import { AuthorityDetailHead } from './AuthorityDetailHead.tsx';

export { PolicyDraftSummary } from './PolicyDraftStatus.tsx';

export function PolicyEditor({
  hub,
  initial,
  startingSource,
  capabilities,
  help,
  onBack,
  onSaved,
  onHistory,
  onConnect,
  initialView,
  editing = false,
  fromTemplate = false
}: {
  hub: Hub;
  initial: PolicyDraft | PolicySource;
  capabilities: PolicyCapabilities;
  help: PolicyHelp | null;
  onBack: () => void;
  onSaved: (draft: PolicyDraft) => void;
  onHistory: (id: string) => void;
  onConnect: () => void;
  initialView?: PolicyEditingView;
  editing?: boolean;
  fromTemplate?: boolean;
  startingSource?: PolicySource;
}) {
  const functionModules = edictFunctionModules(useAccess().features);

  const [draft, setDraft] = useState<PolicyDraft | null>('revision' in initial ? initial : null);
  const [source, setSource] = useState(startingSource?.source ?? initial.source);
  const [format, setFormat] = useState<PolicyFormat>(startingSource?.format ?? initial.format);

  const [checked, setChecked] = useState<{ source: string; format: PolicyFormat; value: PolicyValidation } | null>(
    null
  );
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const [extraIssues, setExtraIssues] = useState<PolicyIssue[]>([]);

  const [mutation, setMutation] = useState<'save' | 'publish' | null>(null);
  const [saved, setSaved] = useState(false);
  const [release, setRelease] = useState<PolicyVersion | null>(null);
  const [conflict, setConflict] = useState<PolicyDraft | null>(null);

  const startsEditing = !('revision' in initial) || Boolean(startingSource) || editing;

  const [authoring, setAuthoring] = useState(startsEditing);
  const [view, setView] = useState<PolicyEditingView>(initialView ?? (startsEditing ? 'source' : 'read'));

  const edictTypeDraftCache = useRef(new Map<string, string>());
  const mutationPending = useRef(false);

  const [fieldsPending, setFieldsPending] = useState(false);
  const [simulationTarget, setSimulationTarget] = useState<PolicyVersion | 'draft' | null>(null);
  const [simulationOpened, setSimulationOpened] = useState(false);
  const [focusLine, setFocusLine] = useState<number>();

  const file = useRef<HTMLInputElement>(null);

  const busy = mutation !== null;

  const edict = useEdictAnalysis(source);
  const identity = useMemo(
    () =>
      format === 'EDICT'
        ? {
            id: edict.analysis.document?.id ?? '',
            type: edict.analysis.document?.intent ?? '',
            version: edict.analysis.document?.version ?? ''
          }
        : policyIdentity(source, format),
    [source, format, edict.analysis]
  );
  const context = usePolicyContext(hub, draft && capabilities.read ? draft.id : '');
  const currentRelease =
    release?.state === 'PUBLISHED' && release.version === identity.version
      ? release
      : publishedVersionFor(context.data?.versions ?? [], identity.version);
  const latestRelease = latestPublishedVersion([...(release ? [release] : []), ...(context.data?.versions ?? [])]);

  const publishedSource = useResource(
    hub,
    currentRelease ? `/v1/policies/versions/${encodeURIComponent(currentRelease.releaseId)}/source` : '',
    policySource
  );

  const simulatedRelease = simulationTarget === 'draft' ? null : simulationTarget;
  const simulationSource = useResource(
    hub,
    capabilities.write && simulatedRelease ? `/v1/policies/versions/${encodeURIComponent(simulatedRelease.releaseId)}/source` : '',
    policySource
  );

  const changedPublishedVersion =
    currentRelease !== null &&
    publishedSource.data !== null &&
    (publishedSource.data.source !== source || publishedSource.data.format !== format);
  const matchesPublishedVersion = currentRelease !== null && publishedSource.data !== null && !changedPublishedVersion;

  const dirty =
    source !== (draft?.source ?? initial.source) ||
    format !== (draft?.format ?? initial.format) ||
    !draft ||
    fieldsPending;

  const localIssues = useMemo(
    () =>
      format === 'EDICT'
        ? edict.current
          ? edict.analysis.issues
          : []
        : lintPolicySource(source, format, capabilities.maxSourceBytes),
    [source, format, capabilities.maxSourceBytes, edict.analysis, edict.current]
  );
  const validation = checked?.source === source && checked.format === format ? checked.value : null;

  const inputTypes =
    validation?.inputTypes ??
    help?.inputTypes?.[identity.type] ??
    (nativeTypes as unknown as Record<string, Record<string, EdictType>>)[identity.type] ??
    {};
  const issues = useMemo(() => {
    const combined = [...localIssues, ...extraIssues, ...(validation?.errors ?? [])];

    if (format !== 'EDICT') return combined;

    const document = edict.analysis.document;
    const diagnostics = edictPolicyIssues(combined, document);

    return document ? diagnostics.map((issue) => edictOptionalFieldIssue(issue, document, inputTypes)) : diagnostics;
  }, [localIssues, extraIssues, validation, format, edict.analysis.document, inputTypes]);

  const roots = validation?.rootVariables ?? help?.rootVariables[identity.type] ?? POLICY_ROOTS[identity.type] ?? [];
  const valid = localIssues.length === 0 && (format !== 'EDICT' || edict.current);

  useUnsavedChanges(capabilities.write && (dirty || busy));

  useEffect(() => {
    const controller = new AbortController();

    if (!capabilities.write || localIssues.length) return;

    if (format === 'EDICT' && !edict.current) return;

    const timer = setTimeout(() => {
      setChecking(true);
      void hub
        .request('/v1/policies/validate', { method: 'POST', body: { source, format }, signal: controller.signal })
        .then((result) => {
          if (!controller.signal.aborted) setChecked({ source, format, value: policyValidation(result.body) });
        })
        .catch((failure) => {
          if (!controller.signal.aborted) {
            setChecked(null);
            setError(failure instanceof Error ? failure : new Error('Could not check this document.'));
          }
        })
        .finally(() => {
          if (!controller.signal.aborted) setChecking(false);
        });
    }, 700);

    return () => {
      clearTimeout(timer);
      controller.abort();
      setChecking(false);
    };
  }, [hub, source, format, capabilities.write, capabilities.maxSourceBytes, edict.current]);

  const change = (value: string) => {
    setSource(normalizeEdictAddresses(value));
    setExtraIssues([]);
    setSaved(false);
    setRelease(null);
    setError(null);
  };

  const leave = async (action: () => void) => {
    const canLeaveEditor = !busy && (!dirty || (await confirmDiscard()));

    if (canLeaveEditor) action();
  };

  function applyRejectedValidation(failure: unknown) {
    if (!(failure instanceof ApiError) || failure.status !== 422 || !failure.details) return;

    try {
      const value = policyValidation(failure.details);

      setChecked({ source, format, value });

      if (!value.valid && value.errors.length) setError(null);
    } catch {}
  }

  const saveDraft = async (revision: number) => {
    setError(null);
    setExtraIssues([]);

    if (!valid || fieldsPending) return null;

    try {
      const result = policyValidation(
        (await hub.request('/v1/policies/validate', { method: 'POST', body: { source, format } })).body
      );

      setChecked({ source, format, value: result });

      if (!result.valid) return null;

      const validatedIdentity = result.authority ? { id: String(result.authority.id ?? '') } : identity;
      const problem = policyIdProblem(JSON.stringify(validatedIdentity), 'JSON', draft?.id);

      if (problem) {
        setExtraIssues([{ stage: 'document', message: problem }]);

        return null;
      }

      const next = policyDraft(
        (
          await hub.request(`/v1/policies/draft?id=${encodeURIComponent(validatedIdentity.id)}`, {
            method: 'PUT',
            body: { source, format, revision }
          })
        ).body
      );

      setDraft(next);
      setSource(next.source);
      setFormat(next.format);
      setConflict(null);
      setSaved(true);
      onSaved(next);

      return next;
    } catch (failure) {
      const issue = failure instanceof Error ? failure : new Error('Could not save this draft.');

      setError(issue);

      const canReloadConflict = failure instanceof ApiError && failure.status === 409 && capabilities.read;

      if (canReloadConflict) {
        try {
          setConflict(
            policyDraft(
              (await hub.request(`/v1/policies/draft?id=${encodeURIComponent(draft?.id ?? identity.id)}`)).body
            )
          );
        } catch {}
      }

      applyRejectedValidation(failure);
    }

    return null;
  };

  const save = async (revision = draft?.revision ?? 0) => {
    if (mutationPending.current || !capabilities.write) return null;

    mutationPending.current = true;
    setMutation('save');

    try {
      return await saveDraft(revision);
    } finally {
      mutationPending.current = false;
      setMutation(null);
    }
  };

  const publish = async () => {
    if (!valid || fieldsPending) return;
    if (mutationPending.current || !capabilities.publish) return;
    if (dirty && !capabilities.write) return;
    if (!capabilities.registryConfigured || currentRelease !== null) return;

    mutationPending.current = true;
    setMutation('publish');
    setError(null);

    try {
      const current = dirty ? await saveDraft(draft?.revision ?? 0) : draft;

      if (!current) return;

      const next = policyVersion(
        (
          await hub.request(`/v1/policies/publish?id=${encodeURIComponent(current.id)}`, {
            method: 'POST',
            body: { revision: current.revision }
          })
        ).body
      );

      setRelease(next);
      setSaved(false);
      setAuthoring(false);
      setView('read');
      context.reload();
    } catch (failure) {
      if (failure instanceof ApiError && failure.status === 409)
        setError(
          new ApiError(
            'The draft or its publication has changed. Review publication history and choose a new version label for changed rules.',
            failure.status,
            failure.code,
            failure.unknownOutcome,
            failure.details
          )
        );
      else if (failure instanceof ApiError && failure.code === 'REGISTRY_UNAVAILABLE')
        setError(
          new ApiError(
            'The registry could not finish publishing. Open publication history to retry.',
            failure.status,
            failure.code,
            failure.unknownOutcome,
            failure.details
          )
        );
      else setError(failure instanceof Error ? failure : new Error('Could not publish this version.'));

      applyRejectedValidation(failure);
    } finally {
      mutationPending.current = false;
      setMutation(null);
    }
  };

  const upload = async (selected: File | undefined) => {
    if (!selected) return;

    if (selected.size > (capabilities.maxSourceBytes ?? POLICY_MAX_BYTES)) {
      setError(new Error('This file exceeds the authority source size limit.'));

      return;
    }

    try {
      change(await selected.text());
      setFormat('EDICT');
      setAuthoring(true);
      setView('source');
    } catch {
      setError(new Error('Could not read this file.'));
    }

    if (file.current) file.current.value = '';
  };

  function acceptNewerDraft(newer: PolicyDraft) {
    setDraft(newer);
    setSource(newer.source);
    setFormat(newer.format);
    setConflict(null);
    setError(null);
    edictTypeDraftCache.current.clear();
  }

  const back = () => void leave(onBack);

  const showSource = (line?: number) => {
    setFocusLine(line);
    setView('source');
  };

  const convertFormat = (next: PolicyFormat) => {
    const parsed = parsePolicyDocument(source, format);

    if (!parsed.document) {
      setExtraIssues(parsed.issues);

      return;
    }

    change(serializePolicyDocument(parsed.document, next));
    setFormat(next);
  };

  const nextVersion = () => {
    try {
      const next = withPolicyVersion(
        { source, format },
        nextPolicyVersion(context.data?.versions ?? [], identity.version)
      );

      change(next.source);
      setFormat(next.format);
      setAuthoring(true);
      setView('source');
    } catch (failure) {
      setError(failure as Error);
    }
  };

  const startEditing = () => {
    setAuthoring(true);
    setView('source');
  };

  const changeIntent = (intent: string) => {
    if (!edict.current || !edict.analysis.document) return;
    if (fieldsPending || !capabilities.authorityTypes.includes(intent)) return;

    change(switchEdictIntent(source, edict.analysis.document, intent, edictTypeDraftCache.current));
  };

  const publishDisabled =
    busy ||
    fieldsPending ||
    !valid ||
    (dirty && !capabilities.write) ||
    context.loading ||
    currentRelease !== null ||
    issues.length > 0 ||
    !capabilities.registryConfigured;
  const publishReason = !capabilities.publish
    ? POLICY_WRITE_REASON
    : !capabilities.registryConfigured
      ? 'Configure a registry before publishing.'
      : fieldsPending
        ? 'Apply or cancel the unfinished approver in Write.'
        : undefined;

  const id = draft?.id ?? (identity.id || 'New authority');
  const readDocument = format === 'EDICT' && !authoring && edict.current ? edict.analysis.document : null;
  const editLabel = context.loading ? 'Edit' : currentRelease ? 'Create new version' : 'Edit draft';

  const historyAction = draft && capabilities.read && (
    <button class="button" disabled={busy} onClick={() => void leave(() => onHistory(draft.id))}>
      Publication history
    </button>
  );

  const publicationToSimulate = currentRelease ?? latestRelease;
  const overviewSimulationTarget = publicationToSimulate?.format === 'EDICT'
    ? publicationToSimulate
    : draft?.format === 'EDICT' ? 'draft' : null;
  const canSimulateOverview = capabilities.write && !hub.example && overviewSimulationTarget !== null;

  if (!authoring && simulationTarget && capabilities.write) {
    const simulatingDraft = simulationTarget === 'draft';

    return (
      <PolicySimulationPage
        hub={hub}
        id={id}
        version={simulatingDraft ? draft?.version : simulationTarget.version}
        draft={simulatingDraft}
        source={simulatingDraft ? draft?.source : simulationSource.data?.source}
        loading={simulationSource.loading}
        error={simulationSource.error}
        onBack={() => setSimulationTarget(null)}
        onRetry={simulationSource.reload}
        onSourceLine={simulatingDraft ? (line) => {
          setSimulationTarget(null);
          showSource(line);
        } : undefined}
      />
    );
  }

  return (
    <>
      <button class="back-link" onClick={back}>
        <Icon name="back" size={16} />
        Authorities
      </button>
      {!authoring ? (
        <AuthorityDetailHead
          id={id}
          type={identity.type}
          title={readDocument?.title}
          description={readDocument?.description}
          actions={(
            <>
              <button class="button" disabled={busy} onClick={() => view === 'source' ? setView('read') : showSource()}>
                <Icon name={view === 'source' ? 'eye' : 'code'} size={16} />
                {view === 'source' ? 'View rules' : 'View source'}
              </button>
              {historyAction}
              {canSimulateOverview && (
                <button type="button" class="button" onClick={() => setSimulationTarget(overviewSimulationTarget)}>
                  {overviewSimulationTarget === 'draft' ? 'Simulate draft' : 'Simulate'}
                </button>
              )}
              {view !== 'source' && (
                <ActionButton
                  class="button primary"
                  reason={!capabilities.write ? POLICY_WRITE_REASON : undefined}
                  disabled={busy || context.loading || (currentRelease !== null && !context.data)}
                  onClick={currentRelease ? nextVersion : startEditing}
                >
                  {editLabel}
                </ActionButton>
              )}
            </>
          )}
        >
          <PolicyDraftSummary
            saved={draft !== null}
            versionLabel={identity.version}
            dirty={dirty}
            matchesPublished={matchesPublishedVersion}
            latestPublishedLabel={latestRelease?.version ?? null}
            checkingPublication={capabilities.read && (context.loading || publishedSource.loading)}
          />
        </AuthorityDetailHead>
      ) : (
        <header class="page-head policy-editor-head">
          <div>
            <h1>
              {id}
              {dirty && (
                <span class="unsaved-marker" aria-label="Unsaved changes" title="Unsaved changes">
                  *
                </span>
              )}
            </h1>
            <p>
              {POLICY_TYPE_LABELS[identity.type] ?? 'Signing authority'}
              {draft && !dirty && ' · Saved draft'}
            </p>
          </div>
          {view !== 'simulate' && (
            <div class="head-actions">
              {format !== 'EDICT' &&
                (view !== 'source' ? (
                  <button class="text-button" disabled={busy} onClick={() => showSource()}>
                    View source
                  </button>
                ) : (
                  <button class="text-button" disabled={busy} onClick={() => setView('read')}>
                    <Icon name="back" size={14} />
                    Back to authority
                  </button>
                ))}
              {historyAction}
              <ActionButton
                class="button"
                reason={!capabilities.write ? POLICY_WRITE_REASON : undefined}
                disabled={busy || !dirty || !valid || fieldsPending}
                onClick={() => void save()}
              >
                {mutation === 'save' ? (
                  'Saving…'
                ) : saved && !dirty ? (
                  <>
                    <Icon name="check" size={15} />
                    Saved
                  </>
                ) : (
                  'Save draft'
                )}
              </ActionButton>
              <ActionButton
                class="button primary"
                reason={publishReason}
                disabled={publishDisabled}
                onClick={() => void publish()}
              >
                {mutation === 'publish' ? 'Publishing…' : 'Publish'}
              </ActionButton>
            </div>
          )}
        </header>
      )}
      {authoring && format === 'EDICT' && (
        <div class="edict-mode-toolbar">
          <nav class="edict-mode-switch policy-editing-modes" aria-label="Policy editing mode">
            <button
              type="button"
              class={view === 'source' ? 'active' : ''}
              aria-pressed={view === 'source'}
              disabled={busy}
              onClick={() => showSource()}
            >
              Write
            </button>
            <button
              type="button"
              class={view === 'read' ? 'active' : ''}
              aria-pressed={view === 'read'}
              disabled={busy}
              onClick={() => setView('read')}
            >
              Understand
            </button>
            {capabilities.write && (
              <button
                type="button"
                class={view === 'simulate' ? 'active' : ''}
                aria-pressed={view === 'simulate'}
                disabled={busy}
                onClick={() => {
                  setSimulationOpened(true);
                  setView('simulate');
                }}
              >
                Simulate
              </button>
            )}
          </nav>
          {view === 'source' && (
            <div class="edict-mode-actions">
              <label class="sr-only" for="policy-intent">
                Intent type
              </label>
              <Select
                id="policy-intent"
                aria-label="Intent type"
                value={identity.type}
                disabled={busy || !capabilities.write || !edict.current || fieldsPending}
                onChange={(event) => changeIntent(event.currentTarget.value)}
              >
                {EDICT_INTENTS.filter(
                  (item) => item.id === identity.type || capabilities.authorityTypes.includes(item.id)
                ).map((item) => (
                  <option key={item.id} value={item.id}>
                    {item.label}
                  </option>
                ))}
              </Select>
              <button
                type="button"
                class="button"
                disabled={!edict.current || !EDICT_INTENTS.some((item) => item.id === identity.type)}
                title="Download writing instructions for this intent"
                onClick={() => {
                  void downloadEdictInstructions(identity.type, functionModules).catch((failure) =>
                    setError(failure instanceof Error ? failure : new Error('Could not download instructions.'))
                  );
                }}
              >
                Ask AI
              </button>
            </div>
          )}
        </div>
      )}
      <ErrorNotice error={error} />
      {format !== 'EDICT' && (
        <Notice>
          This authority uses the previous policy format. Load an Edict file to update the draft.
          {capabilities.write && (
            <div class="notice-actions">
              <button type="button" class="button" disabled={busy} onClick={() => file.current?.click()}>
                Open Edict file
              </button>
            </div>
          )}
        </Notice>
      )}
      <input
        ref={file}
        type="file"
        class="sr-only"
        accept=".edict,text/plain"
        onChange={(event) => void upload(event.currentTarget.files?.[0])}
      />
      {error instanceof ApiError && error.status === 403 && (
        <button class="text-button" onClick={onConnect}>
          Use another account
        </button>
      )}
      {error instanceof ApiError &&
        draft &&
        capabilities.read &&
        (error.status === 409 || error.code === 'REGISTRY_UNAVAILABLE' || error.unknownOutcome) && (
          <button class="text-button" disabled={busy} onClick={() => void leave(() => onHistory(draft.id))}>
            Review publication history
          </button>
        )}
      {conflict && (
        <PolicyDraftConflict
          draft={conflict}
          busy={busy}
          fieldsPending={fieldsPending}
          canWrite={capabilities.write}
          onUseNewer={() => acceptNewerDraft(conflict)}
          onSaveEdits={() => void save(conflict.revision)}
        />
      )}
      {release && (
        <Notice tone={release.state === 'PUBLISHED' ? 'success' : 'info'}>
          <strong>
            {release.state === 'PUBLISHED'
              ? `Version ${release.version} published`
              : 'Publication is waiting to finish'}
          </strong>
          {release.state === 'PUBLISHED' ? (
            <>
              <p>A key operator can assign this publication in Identity Keys.</p>
              <div class="notice-actions">
                <button type="button" class="text-button" onClick={() => onHistory(release.id)}>
                  View publications
                </button>
              </div>
            </>
          ) : (
            <p>Open publication history to finish this publication.</p>
          )}
        </Notice>
      )}
      {startingSource && dirty && (
        <p class="field-note">
          Saving replaces the current draft.
        </p>
      )}
      {authoring && changedPublishedVersion && (
        <Notice>
          Version label {currentRelease!.version} is already published. Choose a new label to publish changed rules.
          <div class="notice-actions">
            <button
              type="button"
              class="button"
              disabled={busy || !valid || !context.data || fieldsPending}
              onClick={nextVersion}
            >
              Use label {nextPolicyVersion(context.data?.versions ?? [], identity.version)}
            </button>
          </div>
        </Notice>
      )}
      {view === 'read' && issues.length > 0 && <EdictIssues issues={issues} onSourceLine={showSource} />}
      <MotionRegion step={view} page class={!authoring ? 'authority-detail-reader' : undefined}>
        <div hidden={view !== 'source'}>
          {format !== 'EDICT' && (
            <div class="policy-editor-toolbar">
              <div>
                <label class="policy-format-label">
                  Format
                  <Select
                    value={format}
                    disabled={!capabilities.write || busy || !authoring}
                    onChange={(event) => convertFormat(event.currentTarget.value as PolicyFormat)}
                  >
                    <option value="YAML">YAML</option>
                    <option value="JSON">JSON</option>
                  </Select>
                </label>
                {format === 'JSON' && capabilities.write && authoring && (
                  <button class="text-button" disabled={busy} onClick={() => convertFormat('JSON')}>
                    Format document
                  </button>
                )}
                {capabilities.write && authoring && (
                  <button class="text-button" disabled={busy} onClick={() => file.current?.click()}>
                    <Icon name="upload" size={15} />
                    Open file
                  </button>
                )}
              </div>
            </div>
          )}
          <PolicySourceEditor
            hub={hub}
            active={view === 'source'}
            onPendingChange={setFieldsPending}
            source={source}
            format={format}
            onChange={(value) => {
              change(value);
              setAuthoring(true);
            }}
            roots={roots}
            inputTypes={inputTypes}
            issues={issues}
            readOnly={!capabilities.write || busy || !authoring}
            focusLine={focusLine}
            onOpenFile={capabilities.write && authoring ? () => file.current?.click() : undefined}
            checking={checking}
            compiled={validation?.valid === true}
          />
        </div>
        {authoring && capabilities.write && format === 'EDICT' && (simulationOpened || view === 'simulate') && (
          <PolicySimulation
            hub={hub}
            source={source}
            active={view === 'simulate'}
            unfinished={fieldsPending}
            onSourceLine={showSource}
          />
        )}
        {view === 'read' && (
          <PolicyExplanation
            hub={hub}
            source={source}
            format={format}
            analysis={format === 'EDICT' && edict.current ? edict.analysis : undefined}
            onSourceLine={showSource}
            showType={false}
            detail={!authoring}
          />
        )}
      </MotionRegion>
      {fromTemplate && authoring && view === 'source' && (
        <p class="field-note">Replace the template’s example recipients, keys and limits before publishing.</p>
      )}
      {!authoring && view !== 'source' && draft && (
        <PolicyUsage
          compact
          keys={context.data?.keys ?? null}
          loading={context.loading}
          error={context.error ?? context.data?.usageError ?? null}
          onRefresh={context.reload}
        />
      )}
    </>
  );
}
