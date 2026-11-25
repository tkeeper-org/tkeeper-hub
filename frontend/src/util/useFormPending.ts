import { useEffect, useRef } from 'preact/hooks';

export function useFormPending(value: unknown, onPendingChange?: (pending: boolean) => void) {
  const current = JSON.stringify(value);

  const original = useRef(current);
  const callback = useRef(onPendingChange);

  callback.current = onPendingChange;

  useEffect(() => {
    callback.current?.(current !== original.current);
  }, [current]);

  useEffect(() => () => callback.current?.(false), []);

  return current !== original.current;
}
