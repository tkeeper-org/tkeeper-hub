import { useEffect, useState } from 'preact/hooks';

export function useServerClock(serverTime?: string, onResume?: () => void): number {
  const [anchor, setAnchor] = useState<{ source: string; time: number; readAt: number } | null>(null);
  const [tick, setTick] = useState(performance.now());

  useEffect(() => {
    if (serverTime) setAnchor({ source: serverTime, time: Date.parse(serverTime), readAt: performance.now() });
  }, [serverTime]);

  useEffect(() => {
    const update = () => setTick(performance.now());

    const resume = () => {
      update();

      if (!document.hidden) onResume?.();
    };

    const timer = setInterval(update, 1000);

    document.addEventListener('visibilitychange', resume);

    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', resume);
    };
  }, [onResume]);

  if (anchor && anchor.source === serverTime) return anchor.time + Math.max(0, tick - anchor.readAt);

  return serverTime ? Date.parse(serverTime) : Date.now();
}
