import { useEffect, useMemo, useRef, useState } from 'preact/hooks';
import type { EdictAnalysis } from '../model/edict.ts';
import { analyzeEdict } from './edict-language.ts';

export function useEdictAnalysis(source: string) {
  const initial = useMemo(() => analyzeEdict(source), []);

  const [result, setResult] = useState({ source, analysis: initial });

  const worker = useRef<Worker | null>(null);
  const currentSource = useRef(source);
  const revision = useRef(0);

  currentSource.current = source;

  useEffect(() => {
    let instance: Worker;

    try {
      instance = import.meta.env?.PROD
        ? new Worker(new URL('../language/edict/worker.ts', import.meta.url), { type: 'classic' })
        : new Worker(new URL('../language/edict/worker.ts', import.meta.url), { type: 'module' });
    } catch {
      return;
    }

    worker.current = instance;

    instance.onmessage = (event: MessageEvent<{ source: string; revision: number; analysis: EdictAnalysis }>) => {
      const { source, analysis, revision: received } = event.data;

      if (received !== revision.current) return;

      setResult({ source, analysis });
    };

    instance.onerror = () => {
      instance.terminate();
      worker.current = null;

      const latest = currentSource.current;

      setResult({ source: latest, analysis: analyzeEdict(latest) });
    };

    return () => {
      instance.terminate();
      worker.current = null;
    };
  }, []);

  useEffect(() => {
    const next = ++revision.current;

    const timer = setTimeout(() => {
      if (worker.current) {
        worker.current.postMessage({ source, revision: next });
      } else {
        setResult({ source, analysis: analyzeEdict(source) });
      }
    }, 100);

    return () => clearTimeout(timer);
  }, [source]);

  return { analysis: result.analysis, current: result.source === source };
}
