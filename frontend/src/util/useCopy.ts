import { useLayoutEffect, useRef, useState } from 'preact/hooks';
import { COPY_FEEDBACK_MS } from '../constant/ui.ts';

export function useCopy(value: string, failureMessage: string) {
  const [status, setStatus] = useState<'copied' | 'failed' | null>(null);

  const attempt = useRef(0);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  function cancel() {
    attempt.current += 1;

    clearTimeout(timer.current);
  }

  function reset() {
    cancel();

    setStatus(null);
  }

  useLayoutEffect(() => {
    setStatus(null);

    return cancel;
  }, [value]);

  async function copy() {
    reset();

    const current = attempt.current;

    try {
      await navigator.clipboard.writeText(value);
    } catch {
      if (attempt.current === current) setStatus('failed');

      return;
    }

    if (attempt.current !== current) return;

    setStatus('copied');

    timer.current = setTimeout(() => setStatus(null), COPY_FEEDBACK_MS);
  }

  return {
    copy,
    reset,
    copied: status === 'copied',
    error: status === 'failed' ? new Error(failureMessage) : null
  };
}
