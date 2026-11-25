import { useEffect, useState } from 'preact/hooks';
import type { Hub, JsonObject } from '../model/hub.ts';
import { object, text } from './json.ts';
import { useAccess } from './useAccess.ts';

export function useApproverRegistry(hub: Hub, enabled = true) {
  const allowed = useAccess().actions.readApprovers === true && enabled;

  const [rows, setRows] = useState<JsonObject[]>([]);
  const [error, setError] = useState<Error | null>(null);
  const [revision, setRevision] = useState(0);
  const [loading, setLoading] = useState(allowed);

  useEffect(() => {
    const controller = new AbortController();

    setError(null);

    if (!allowed) {
      setRows([]);
      setLoading(false);

      return () => controller.abort();
    }

    setLoading(true);
    void (async () => {
      const all: JsonObject[] = [];
      let cursor = '';
      const seen = new Set<string>();

      do {
        const result = await hub.request(
          `/v1/approvers?limit=100${cursor ? `&cursor=${encodeURIComponent(cursor)}` : ''}`,
          { signal: controller.signal }
        );

        const page = object(result.body);

        if (!Array.isArray(page.items)) throw new Error('Approvers could not be loaded.');

        all.push(...page.items.map(object));
        cursor = text(page.nextCursor, '');

        if (cursor && seen.has(cursor))
          throw new Error('The approver list returned a repeated page. Refresh to try again.');

        seen.add(cursor);
      } while (cursor && !controller.signal.aborted);

      if (!controller.signal.aborted) setRows(all);
    })()
      .catch((failure) => {
        if (!controller.signal.aborted) {
          setRows([]);
          setError(failure as Error);
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [hub, revision, allowed]);

  return {
    rows: allowed ? rows : [],
    error: allowed ? error : null,
    loading: allowed && loading,
    reload: () => setRevision((value) => value + 1)
  };
}
