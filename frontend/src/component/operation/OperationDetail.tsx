import { requiresTransactionReview } from '../../util/transaction-review.ts';
import { TransactionReview, useTransactionPreview } from './TransactionReview.tsx';
import type { ComponentChildren } from 'preact';
import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import { POLL_INTERVAL_MS } from '../../constant/ui.ts';
import { CONTRACT_OPERATION_LABELS, INTENT_KIND_PREFIX } from '../../constant/operation-kind.ts';
import { operationPayloadVisible } from '../../util/operation-privacy.ts';
import type { Hub, Operation } from '../../model/hub.ts';
import { operation } from '../../util/json.ts';
import { dateTime, operationBlocked, operationKindOf, operationTitle } from '../../util/operation.ts';
import { useListResource } from '../../util/useResource.ts';
import { useCopy } from '../../util/useCopy.ts';
import { ErrorNotice, Loading, Notice } from '../common/Feedback.tsx';
import { Icon } from '../common/Icon.tsx';
import { Status } from '../common/Status.tsx';
import { RequestSummary, requestSigningAuthority } from './RequestSummary.tsx';
import { OperationMetadata } from './OperationMetadata.tsx';
import { KeyPolicyReview } from './KeyPolicyReview.tsx';
import { OperationIcon } from './OperationIcon.tsx';
import { ApprovalPanel } from './ApprovalPanel.tsx';
import { OperationHistory } from './OperationHistory.tsx';
import { ReviewData } from './ReviewData.tsx';
import { IssuedToken, hasIssuedToken } from './IssuedToken.tsx';
import { ReviewNavigation } from '../common/ReviewNavigation.tsx';
import { REVIEW_VIEWS } from '../../constant/review.ts';
import { operationReviewDocuments } from '../../util/review.ts';
import { enterPanels } from '../../util/motion.ts';

export function OperationDetail({
  hub,
  id,
  onBack,
  onChange
}: {
  hub: Hub;
  id: string;
  onBack: () => void;
  onChange: () => void;
}) {
  const resource = useListResource(hub, `/v1/operations/${encodeURIComponent(id)}`, operation, {
    interval: POLL_INTERVAL_MS,
    scope: id
  });

  const [view, setView] = useState('overview');
  const reference = useCopy(id, 'Could not copy the operation reference.');
  const heading = useRef<HTMLHeadingElement>(null);
  const overview = useRef<HTMLDivElement>(null);

  const value = resource.data;
  const payloadVisible = value && operationPayloadVisible(value);
  const previewRequest = payloadVisible && requiresTransactionReview(value.request) ? value.request : null;

  const preview = useTransactionPreview(hub, previewRequest);
  const effects = preview.value?.details.effects;
  const codeCall = Array.isArray(effects) && effects.some((effect) =>
    effect && typeof effect === 'object' && !Array.isArray(effect) &&
    (effect.type === 'contract.call' || effect.type === 'program.call')
  );

  const showApprovals =
    payloadVisible &&
    (value.requirements.length > 0 || ['WAITING_APPROVALS', 'READY'].includes(value.state));

  const keyPolicies = value?.signingPolicies;
  const kind = value ? operationKindOf(value) : '';
  const format = preview.value?.format;
  const intentNamed = format && kind === INTENT_KIND_PREFIX + format;
  const callNamed = intentNamed && (codeCall || value?.codeCall) && Object.hasOwn(CONTRACT_OPERATION_LABELS, format);
  const documents = value ? operationReviewDocuments(value, preview.value) : [];
  const views = documents.length ? REVIEW_VIEWS : REVIEW_VIEWS.slice(0, 2);
  const currentView = view === 'data' && !documents.length ? 'overview' : view;
  const loaded = Boolean(value);
  const hasPreview = Boolean(previewRequest);

  useLayoutEffect(() => {
    heading.current?.focus({ preventScroll: true });
  }, []);

  useLayoutEffect(() => {
    if (!loaded || currentView !== 'overview') return;

    const panels = hasPreview ? '.operation-approval, .operation-request .request-summary, .operation-details' :
      '.key-policy-review, .operation-request, .operation-approval, .operation-details';

    return enterPanels(overview.current, panels);
  }, [loaded, currentView, hasPreview]);

  useEffect(() => {
    if (!value) return;

    const subscription = new AbortController();

    void hub.watch(
      id,
      value.version,
      () => {
        resource.reload();
        onChange();
      },
      subscription.signal
    );

    return () => subscription.abort();
  }, [hub, id, value?.version]);

  function changed() {
    resource.reload();
    onChange();
  }

  return (
    <>
      <button class="back-link" onClick={onBack}>
        <Icon name="back" size={16} />
        Operations
      </button>
      <header class="page-head operation-header">
        <div>
          <div class="operation-heading-title">
            {value && <OperationIcon operation={value} codeCall={codeCall} />}
            <h1 ref={heading} tabIndex={-1}>{value ? operationTitle(value, codeCall) : 'Operation'}</h1>
          </div>
          {value && (
            <div class="operation-heading-context">
              <Status state={value.state} blocked={operationBlocked(value)} />
              {typeof value.request.keyId === 'string' && <span class="operation-heading-key">{value.request.keyId}</span>}
              <time dateTime={value.createdAt}>{dateTime(value.createdAt)}</time>
            </div>
          )}
        </div>
        <button type="button" class="icon-button bordered" aria-label="Refresh operation" onClick={resource.reload}>
          <Icon name="refresh" />
        </button>
      </header>
      <ErrorNotice error={resource.error} />
      <ErrorNotice error={reference.error} />
      {!value && !resource.error && <Loading />}
      {value && (
        <>
          <ReviewNavigation items={views} current={currentView} onChange={setView} />
          {currentView === 'activity' && <OperationHistory hub={hub} id={id} version={value.version} />}
          {currentView === 'data' && <ReviewData documents={documents} />}
          <div class="operation-overview" ref={overview} data-key-review={Boolean(keyPolicies)} hidden={currentView !== 'overview'}>
            <div class="operation-review-content">
              <OperationNotice value={value} />
              {payloadVisible && <OperationResponseNotices value={value} />}
              {hasIssuedToken(value) && <IssuedToken key={id} hub={hub} id={id} />}
              {keyPolicies ? (
                <KeyPolicyReview hub={hub} kind={kind} policies={keyPolicies} baseline={value.policyBaseline} />
              ) : (
                <OperationRequest value={value} showKey={false} copied={reference.copied} onCopy={reference.copy}>
                  {previewRequest && (
                    <TransactionReview {...preview} active={currentView === 'overview'}
                      pageHeading={callNamed ? 'call' : intentNamed ? 'intent' : undefined} />
                  )}
                </OperationRequest>
              )}
            </div>
            {showApprovals && (
              <aside class="operation-approval">
                <ApprovalPanel
                  hub={hub}
                  value={value}
                  reviewReady={!previewRequest || Boolean(preview.value)}
                  onChange={changed}
                />
              </aside>
            )}
            {keyPolicies && (
              <div class="operation-review-content">
                <OperationRequest value={value} showKey={false} copied={reference.copied} onCopy={reference.copy} />
              </div>
            )}
          </div>
        </>
      )}
    </>
  );
}

function OperationNotice({ value }: { value: Operation }) {
  if (value.state === 'FAILED') {
    return <Notice tone="danger">{value.errorMessage || 'The operation could not be completed.'}</Notice>;
  }

  if (value.state === 'OUTCOME_UNKNOWN') {
    return <Notice tone="danger">Check the audit log before submitting this request again.</Notice>;
  }

  if (value.state === 'EXPIRED') {
    return <Notice>Start a new request if you still need this operation.</Notice>;
  }

  return null;
}

export function OperationRequest({
  value,
  showKey = true,
  copied = false,
  children,
  onCopy
}: {
  value: Operation;
  showKey?: boolean;
  copied?: boolean;
  children?: ComponentChildren;
  onCopy: () => void;
}) {
  const showRequest = operationPayloadVisible(value);

  return (
    <>
      {showRequest && (
        <RequestSummary
          value={value.request}
          showKey={showKey}
          showPolicies={!value.signingPolicies}
          showAuthority={false}
          panel={{ preview: children }}
        />
      )}
      <section class="panel operation-details">
        <div class="panel-head"><h2>Operation details</h2></div>
        <div class="panel-body">
          <OperationMetadata
            value={value}
            authority={showRequest ? requestSigningAuthority(value.request) : undefined}
            showCreated={showKey}
            copied={copied}
            onCopy={onCopy}
          />
        </div>
      </section>
    </>
  );
}

function OperationResponseNotices({ value }: { value: Operation }) {
  const warnings = Object.entries(value.responseHeaders)
    .filter(([name]) => name.toLowerCase() === 'warning')
    .flatMap(([, messages]) => messages);

  return (
    <>
      {warnings.map((warning, index) => (
        <Notice key={index} tone="danger">{warning}</Notice>
      ))}
      {value.errorCode && (
        <p class="operation-error-code">
          <span>Error code</span> <bdi>{value.errorCode}</bdi>
        </p>
      )}
    </>
  );
}
