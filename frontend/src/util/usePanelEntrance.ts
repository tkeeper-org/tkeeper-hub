import { useLayoutEffect, useRef } from 'preact/hooks';
import { enterPanels } from './motion.ts';

export function usePanelEntrance<T extends HTMLElement = HTMLElement>(
  step: string | boolean | null = true,
  selector?: string
) {
  const root = useRef<T>(null);

  useLayoutEffect(() => {
    if (step === null) return;

    return enterPanels(root.current, selector);
  }, [step, selector]);

  return root;
}
