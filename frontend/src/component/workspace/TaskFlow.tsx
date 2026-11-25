import { ActionButton } from '../common/ActionButton.tsx';
import type { ComponentChildren } from 'preact';
import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { ApiResult, Hub, JsonObject, Operation } from '../../model/hub.ts';
import type { TaskRequest } from '../../model/task.ts';
import { downloadJson } from '../../util/download.ts';
import { operation } from '../../util/json.ts';
import { useUnsavedChanges } from '../../util/useUnsavedChanges.ts';
import { ErrorNotice, Notice } from '../common/Feedback.tsx';
import { TransactionReview, useTransactionPreview } from '../operation/TransactionReview.tsx';
import { RequestSummary } from '../operation/RequestSummary.tsx';
import { requiresTransactionReview } from '../../util/transaction-review.ts';
import { SessionRequired } from '../../exception/SessionRequired.ts';
import { ReviewData } from '../operation/ReviewData.tsx';
import { ReviewNavigation } from '../common/ReviewNavigation.tsx';
import { REQUEST_REVIEW_VIEWS, RESULT_VIEWS } from '../../constant/review.ts';
import { reviewDocuments } from '../../util/review.ts';
import { TaskResult } from './TaskResult.tsx';

export { TaskResult } from './TaskResult.tsx';

export function TaskFlow({
  hub,
  title,
  action,
  children,
  prepare,
  summary,
  destructive = false,
  confirmation,
  onOperation,
  onDone,
  renderResult,
  onFinish,
  finishDisabled = false,
  reviewRequired = true,
  initialReview,
  submitDisabled = false,
  unavailableReason,
  reviewTitle = 'Review request',
  resultActions,
  resultTitle
}: {
  hub: Hub;
  title: string;
  action: string;
  children: ComponentChildren;
  prepare: () => TaskRequest;
  summary?: ComponentChildren;
  destructive?: boolean;
  confirmation?: string;
  onOperation?: (operation: Operation) => void;
  onDone?: () => void;
  renderResult?: (result: ApiResult) => ComponentChildren;
  onFinish?: () => void;
  finishDisabled?: boolean;
  reviewRequired?: boolean;
  initialReview?: TaskRequest;
  submitDisabled?: boolean;
  unavailableReason?: string;
  reviewTitle?: string;
  resultActions?: (result: ApiResult, request: TaskRequest) => ComponentChildren;
  resultTitle?: string;
}) {
  const [review, setReview] = useState<TaskRequest | null>(initialReview ?? null);
  const [view, setView] = useState('overview');

  const [result, setResult] = useState<ApiResult | null>(null);
  const [submitted, setSubmitted] = useState<TaskRequest | null>(null);

  const [error, setError] = useState<Error | null>(null);
  const [confirmed, setConfirmed] = useState('');
  const [busy, setBusy] = useState(false);
  const [attempted, setAttempted] = useState(false);
  const [dirty, setDirty] = useState(false);

  useUnsavedChanges(dirty && !result && !attempted);

  const pending = useRef(false);
  const requestId = useRef('');

  const heading = useRef<HTMLHeadingElement>(null);
  const moveFocus = useRef(false);

  const previewRequest = requiresPreview(review) ? review.body : null;
  const preview = useTransactionPreview(hub, previewRequest);
  const previewReady = !previewRequest || Boolean(preview.value);

  useLayoutEffect(() => {
    if (!moveFocus.current) return;

    moveFocus.current = false;
    heading.current?.focus();
  }, [review, result]);

  function check(event: SubmitEvent) {
    event.preventDefault();

    if (submitDisabled) return;

    try {
      const request = prepare();

      setDirty(true);
      requestId.current = crypto.randomUUID();
      setError(null);

      if (reviewRequired || requiresPreview(request)) {
        moveFocus.current = true;
        setView('overview');
        setReview(request);
      } else void submit(request);
    } catch (failure) {
      setError(failure as Error);
    }
  }

  async function submit(request = review) {
    if (!request) return;

    if (requiresPreview(request) && (request !== review || !previewReady)) return;

    if (submitDisabled || pending.current) return;

    if (attempted) return;

    if (confirmation && confirmed !== confirmation) return;

    pending.current = true;
    setBusy(true);
    setAttempted(true);
    setError(null);

    try {
      const response = await hub.request(request.path, {
        method: request.method ?? 'POST',
        body: request.body,
        ...(request.idempotent ? { idempotencyKey: requestId.current } : {})
      });

      if (response.status === 202 && onOperation) {
        onOperation(operation(response.body));
      } else {
        moveFocus.current = true;
        setView('overview');
        setSubmitted(request);
        setResult(response);
        onDone?.();
      }
    } catch (failure) {
      if (failure instanceof SessionRequired) setAttempted(false);

      setError(failure as Error);
    } finally {
      pending.current = false;
      setBusy(false);

      if (!reviewRequired) setAttempted(false);
    }
  }

  if (result) {
    const documents = resultTitle ? reviewDocuments(submitted?.body, preview.value, result.body) : [];

    return (
      <section class="panel workspace-result">
        <div class="panel-head">
          <h2 ref={heading} tabIndex={-1}>
            {resultTitle ?? title}
          </h2>
        </div>
        {documents.length > 0 && <ReviewNavigation items={RESULT_VIEWS} current={view} onChange={setView} />}
        {view === 'data' && <ReviewData documents={documents} />}
        {view === 'overview' && (
          <div class="panel-body review-overview">
            {renderResult ? renderResult(result) : (
              <TaskResult result={result} example={hub.example} showData={!resultTitle} />
            )}
            {result.warnings.map((warning, index) => (
              <Notice key={index} tone="danger">
                {warning}
              </Notice>
            ))}
            <div class="task-actions">
              {resultActions && submitted && resultActions(result, submitted)}
              {!resultTitle && (
                <button
                  class="button"
                  onClick={() => downloadJson(result.body, `${title.toLowerCase().replaceAll(' ', '-')}.json`)}
                >
                  Download result
                </button>
              )}
              <button
                class="button primary"
                disabled={finishDisabled}
                onClick={() => {
                  if (onFinish) onFinish();
                  else {
                    moveFocus.current = true;
                    setResult(null);
                    setSubmitted(null);
                    setReview(null);
                    setView('overview');
                    setAttempted(false);
                    setConfirmed('');
                  }
                }}
              >
                {onFinish ? 'Back to peer' : 'Start again'}
              </button>
            </div>
          </div>
        )}
      </section>
    );
  }

  return (
    <section class="panel workspace-form">
      <div class="panel-head">
          <h2 ref={heading} tabIndex={-1}>
            {review ? reviewTitle : title}
          </h2>
      </div>
      <form hidden={Boolean(review)} onSubmit={check} onInput={() => setDirty(true)}>
        <div class="panel-body">
          {children}
          <ErrorNotice error={error} />
        </div>
        <div class="task-actions">
          <ActionButton
            type="submit"
            class="button primary"
            reason={unavailableReason}
            disabled={busy || (submitDisabled && !unavailableReason)}
          >
            {busy ? 'Working…' : reviewRequired ? 'Review' : action}
          </ActionButton>
        </div>
      </form>
      {review?.body !== undefined && (
        <ReviewNavigation items={REQUEST_REVIEW_VIEWS} current={view} onChange={setView} />
      )}
      {review && view === 'data' && <ReviewData documents={reviewDocuments(review.body, preview.value)} />}
      {review && view === 'overview' && (
        <div class="panel-body review-overview">
          {previewRequest && <TransactionReview {...preview} />}
          {summary}
          {review.body && typeof review.body === 'object' && !Array.isArray(review.body) && review.body.command && (
            <RequestSummary value={review.body} />
          )}
          {confirmation && (
            <label class="field">
              Type “{confirmation}” to confirm
              <input
                value={confirmed}
                onInput={(event) => setConfirmed(event.currentTarget.value)}
                autoComplete="off"
                spellcheck={false}
                disabled={busy || attempted}
              />
            </label>
          )}
          {onOperation && review.idempotent && (
            <p class="field-note">If approvals are required, this action starts automatically once they are collected.</p>
          )}
          <ErrorNotice error={error} />
          {error && attempted && <p class="field-note">Check the latest state before submitting another request.</p>}
          <div class="task-actions">
            {!initialReview && (
              <button
                class="button"
                disabled={busy || attempted}
                onClick={() => {
                  moveFocus.current = true;
                  setReview(null);
                  setConfirmed('');
                  setError(null);
                }}
              >
                Edit
              </button>
            )}
            <ActionButton
              class={`button ${destructive ? 'danger' : 'primary'}`}
              reason={unavailableReason}
              disabled={
                busy ||
                !previewReady ||
                (submitDisabled && !unavailableReason) ||
                attempted ||
                Boolean(confirmation && confirmed !== confirmation)
              }
              onClick={() => void submit()}
            >
              {busy ? 'Working…' : action}
            </ActionButton>
          </div>
        </div>
      )}
    </section>
  );
}

function requiresPreview(request: TaskRequest | null): request is TaskRequest & { body: JsonObject } {
  return Boolean(request && request.path !== '/v1/signatures/verify' && requiresTransactionReview(request.body));
}
