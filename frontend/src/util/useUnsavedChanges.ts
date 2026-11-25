import { useLayoutEffect } from 'preact/hooks';
import { NAVIGATION_GUARD_EVENT } from '../constant/ui.ts';

export function useUnsavedChanges(dirty: boolean) {
  useLayoutEffect(() => {
    if (!dirty) return;

    const guard = (event: Event) => event.preventDefault();

    const unload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    window.addEventListener(NAVIGATION_GUARD_EVENT, guard);
    window.addEventListener('beforeunload', unload);

    return () => {
      window.removeEventListener(NAVIGATION_GUARD_EVENT, guard);
      window.removeEventListener('beforeunload', unload);
    };
  }, [dirty]);
}
