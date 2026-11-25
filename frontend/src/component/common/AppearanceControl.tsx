import { useEffect, useState } from 'preact/hooks';
import { APPEARANCE_EVENT } from '../../constant/appearance.ts';
import { setAppearance } from '../../util/appearance.ts';
import { Icon } from './Icon.tsx';

export function AppearanceControl({ compact = false, inMenu = false }: { compact?: boolean; inMenu?: boolean }) {
  const [dark, setDark] = useState(
    () => typeof document !== 'undefined' && document.documentElement.dataset.theme === 'dark'
  );

  useEffect(() => {
    const update = () => setDark(document.documentElement.dataset.theme === 'dark');

    window.addEventListener(APPEARANCE_EVENT, update);
    update();

    return () => window.removeEventListener(APPEARANCE_EVENT, update);
  }, []);

  const label = 'Switch theme';
  const icons = (
    <>
      <span class="appearance-thumb" aria-hidden="true" />
      <Icon name="moon" size={18} />
      <Icon name="sun" size={18} />
    </>
  );

  const className = inMenu
    ? 'account-appearance'
    : compact ? 'appearance-control appearance-control-compact' : 'appearance-control';

  return (
    <button
      class={className}
      type="button"
      role="switch"
      aria-label={label}
      aria-checked={dark}
      title={dark ? 'Switch to light mode' : 'Switch to dark mode'}
      onClick={() => setAppearance(dark ? 'light' : 'dark')}
    >
      {inMenu ? (
        <>
          {label}
          <span class="appearance-control" aria-hidden="true">{icons}</span>
        </>
      ) : compact ? <Icon name={dark ? 'moon' : 'sun'} size={18} /> : icons}
    </button>
  );
}
