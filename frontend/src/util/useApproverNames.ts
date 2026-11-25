import { useEffect, useState } from 'preact/hooks';
import { EDICT_APPROVER_REFERENCE } from '../constant/edict.ts';
import type { Hub } from '../model/hub.ts';
import { approverName } from './approver.ts';
import { object } from './json.ts';
import { useAccess } from './useAccess.ts';

const LOOKUP_CONCURRENCY = 4;
const EMPTY_NAMES: ReadonlyMap<string, string> = new Map();

export function useApproverNames(hub: Hub | undefined, references: string[]): ReadonlyMap<string, string> {
  const allowed = useAccess().actions.readApprovers === true;
  const key = [...new Set(references.filter((ref) => EDICT_APPROVER_REFERENCE.test(ref)))].sort().join('\n');
  const [resolved, setResolved] = useState<{ hub: Hub; key: string; names: ReadonlyMap<string, string> } | null>(null);

  useEffect(() => {
    setResolved(null);

    if (!hub || !allowed || !key) return;

    const controller = new AbortController();
    const refs = key.split('\n');
    const remaining = refs.values();
    const names = new Map<string, string>();

    async function load(registry: Hub) {
      for (const reference of remaining) {
        if (controller.signal.aborted) break;

        try {
          const response = await registry.request(`/v1/approvers/${encodeURIComponent(reference)}`, {
            signal: controller.signal
          });
          const row = object(response.body);
          const name = approverName(row).trim();

          if (row.ref === reference && name) names.set(reference, name);
        } catch {
          continue;
        }
      }
    }

    void Promise.all(Array.from({ length: Math.min(LOOKUP_CONCURRENCY, refs.length) }, () => load(hub))).then(() => {
      if (!controller.signal.aborted) setResolved({ hub, key, names });
    });

    return () => controller.abort();
  }, [hub, allowed, key]);

  return allowed && resolved?.hub === hub && resolved?.key === key ? resolved.names : EMPTY_NAMES;
}
