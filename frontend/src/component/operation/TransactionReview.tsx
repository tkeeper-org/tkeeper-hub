import { useEffect, useLayoutEffect, useRef, useState } from 'preact/hooks';
import type { Hub, JsonObject } from '../../model/hub.ts';
import type { TransactionPreview } from '../../model/transaction-preview.ts';
import { object } from '../../util/json.ts';
import { isPaymentPreview } from '../../util/payment-review.ts';
import { decodedPreview } from '../../util/transaction-review.ts';
import { ApiError } from '../../exception/ApiError.ts';
import { enterPanels } from '../../util/motion.ts';
import { ErrorNotice, Loading } from '../common/Feedback.tsx';
import { EvmTransactionDetails } from './EvmTransactionDetails.tsx';
import { DecodedTransactionDetails } from './DecodedTransactionDetails.tsx';
import { PaymentIntentDetails } from './PaymentIntentDetails.tsx';

export function useTransactionPreview(hub: Hub, request: JsonObject | null) {
  const source = request ? JSON.stringify(request) : '';

  const [result, setResult] = useState<{
    hub: Hub;
    source: string;
    value: TransactionPreview | null;
    error: Error | null;
  } | null>(null);

  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!request) {
      setResult(null);

      return;
    }

    const controller = new AbortController();

    void hub.request('/v1/intents/preview', { method: 'POST', body: request, signal: controller.signal })
      .then((response) => {
        if (controller.signal.aborted) return;

        const value = decodedPreview(object(response.body).transaction, request);

        setResult({ hub, source, value, error: null });
      })
      .catch((failure) => {
        if (controller.signal.aborted) return;

        setResult({ hub, source, value: null, error: previewError(failure) });
      });

    return () => controller.abort();
  }, [hub, source, attempt]);

  const current = result?.hub === hub && result.source === source ? result : null;

  return {
    value: current?.value ?? null,
    error: current?.error ?? null,
    retry() {
      setResult(null);
      setAttempt((previous) => previous + 1);
    }
  };
}

export function TransactionReview({ value, error, retry, active = true, pageHeading }: ReturnType<typeof useTransactionPreview> & {
  active?: boolean;
  pageHeading?: 'intent' | 'call';
}) {
  const preview = useRef<HTMLElement>(null);
  const ready = Boolean(value);

  useLayoutEffect(() => {
    if (!active || !ready) return;

    return enterPanels(preview.current, ':scope > *');
  }, [active, ready]);

  return (
    <section class="intent-review" ref={preview} aria-label="Signing preview" aria-busy={!value && !error}>
      {error && (
        <>
          <ErrorNotice error={error} />
          <button type="button" class="button" onClick={retry}>
            Retry preview
          </button>
        </>
      )}
      {!value && !error && <Loading label="Reading signing data…" />}
      {value && previewDetails(value, pageHeading)}
    </section>
  );
}

function previewDetails(value: TransactionPreview, pageHeading?: 'intent' | 'call') {
  if (isPaymentPreview(value.format)) return <PaymentIntentDetails value={value} />;
  if (value.format === 'evm.transaction') return <EvmTransactionDetails value={value} showCallHeading={pageHeading !== 'call'} />;

  return <DecodedTransactionDetails value={value} showFormatHeading={!pageHeading} showCallHeading={pageHeading !== 'call'} />;
}

function previewError(failure: unknown): Error {
  if (!(failure instanceof Error)) return new Error('Could not read the signing data.');

  if (!(failure instanceof ApiError)) return failure;

  if (failure.status === 403) return new Error('You need access to this key’s inventory to review the signing data.');

  if (failure.status === 400) return new Error('Check the signing data and the selected authority.');

  if (failure.status === 0 || failure.status >= 500) {
    return new Error('The signing preview is temporarily unavailable.');
  }

  return failure;
}
