import { useCallback, useEffect, useRef, useState } from 'preact/hooks';
import type { Hub, Json } from '../model/hub.ts';
import { useAccess } from './useAccess.ts';
import { resourceAllowed } from './access.ts';

export function useListResource<T>(hub: Hub, path: string, decode: (value: Json) => T, options?: {
  interval?: number;
  scope?: string;
}) {
  const resource = useResource(hub, path, decode, options?.interval, options?.scope ?? path.split('?', 1)[0]);

  return { ...resource, data: resource.data ?? resource.previous, stale: resource.previous !== null };
}

export function useResource<T>(hub: Hub, requestedPath: string, decode: (value: Json) => T, interval = 0, listScope?: string) {
  const access = useAccess();

  const scopedAccess = hub.actions ? { ...access, actions: { ...access.actions, ...hub.actions } } : access;
  const path = requestedPath && (hub.example || resourceAllowed(scopedAccess, requestedPath)) ? requestedPath : '';

  const [revision, setRevision] = useState(0);
  const [data, setData] = useState<{ hub: Hub; path: string; revision: number; listScope?: string; value: T } | null>(null);
  const [request, setRequest] = useState<{ hub: Hub; path: string; revision: number; loading: boolean; error: Error | null } | null>(null);

  const decodeRef = useRef(decode);

  decodeRef.current = decode;

  const reload = useCallback(() => setRevision((value) => value + 1), []);

  useEffect(() => {
    const controller = new AbortController();

    if (!path) {
      setData(null);
      setRequest(null);

      return () => controller.abort();
    }

    let running = false;
    const source = { hub, path, revision };

    const load = async () => {
      if (running || controller.signal.aborted) return;

      running = true;
      setRequest({ ...source, loading: true, error: null });

      const decodeResponse = decodeRef.current;

      try {
        const response = await hub.request(path, { signal: controller.signal });

        if (!controller.signal.aborted) {
          setData({ ...source, listScope, value: decodeResponse(response.body) });
          setRequest({ ...source, loading: false, error: null });
        }
      } catch (failure) {
        if (!controller.signal.aborted) {
          setData(null);
          const error = failure instanceof Error ? failure : new Error('Could not load data.');

          setRequest({ ...source, loading: false, error });
        }
      } finally {
        running = false;
      }
    };

    void load();

    const timer = interval
      ? setInterval(() => {
          if (!document.hidden) void load();
        }, interval)
      : undefined;

    return () => {
      controller.abort();
      clearInterval(timer);
    };
  }, [hub, path, revision, interval, listScope]);

  const current = request?.hub === hub && request.path === path && request.revision === revision;
  const snapshot = path && data?.hub === hub ? data : null;
  const sameList = Boolean(listScope) && snapshot?.listScope === listScope;
  const exact = snapshot?.path === path && (listScope ? sameList : snapshot.revision === revision);

  return {
    data: exact ? snapshot.value : null,
    previous: sameList && !exact ? snapshot?.value ?? null : null,
    refreshing: exact && snapshot.revision !== revision,
    error: current ? request.error : null,
    loading: current ? request.loading : Boolean(path),
    reload
  };
}
