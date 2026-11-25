import { useCallback, useEffect, useState } from 'preact/hooks';
import type { Hub } from '../model/hub.ts';
import type { PolicyContext } from '../model/policy-lifecycle.ts';
import { loadPolicyContext } from './policy-lifecycle.ts';
import { useAccess } from './useAccess.ts';

export function usePolicyContext(hub: Hub, id: string) {
  const canReadInventory = useAccess().actions.inventory === true;

  const [context, setContext] = useState<{ id: string; hub: Hub; data: PolicyContext } | null>(null);
  const [loading, setLoading] = useState(Boolean(id));
  const [error, setError] = useState<Error | null>(null);

  const [revision, setRevision] = useState(0);

  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    setContext(null);
    setError(null);
    setLoading(Boolean(id));

    if (!id) return () => controller.abort();

    void loadPolicyContext(hub, id, controller.signal, canReadInventory)
      .then((data) => {
        if (!controller.signal.aborted) setContext({ id, hub, data });
      })
      .catch((failure) => {
        if (!controller.signal.aborted) setError(failure as Error);
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [hub, id, revision, canReadInventory]);

  const data = context?.id === id && context.hub === hub ? context.data : null;

  return { data, loading, error, reload };
}
