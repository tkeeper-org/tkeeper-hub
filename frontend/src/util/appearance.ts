import {
  APPEARANCES,
  APPEARANCE_EVENT,
  APPEARANCE_STORAGE_KEY,
  DARK_APPEARANCE_QUERY
} from '../constant/appearance.ts';
import type { Appearance } from '../model/appearance.ts';

export function readAppearance(): Appearance {
  try {
    const value = localStorage.getItem(APPEARANCE_STORAGE_KEY);

    return APPEARANCES.includes(value as Appearance) ? (value as Appearance) : 'system';
  } catch {
    return 'system';
  }
}

function applyAppearance(preference: Appearance) {
  const dark = preference === 'dark' || (preference === 'system' && window.matchMedia(DARK_APPEARANCE_QUERY).matches);

  document.documentElement.dataset.appearance = preference;
  document.documentElement.dataset.theme = dark ? 'dark' : 'light';
  window.dispatchEvent(new Event(APPEARANCE_EVENT));
}

export function setAppearance(value: Appearance) {
  if (!APPEARANCES.includes(value)) return;

  try {
    localStorage.setItem(APPEARANCE_STORAGE_KEY, value);
  } catch {}

  applyAppearance(value);
}

export function initializeAppearance(): () => void {
  applyAppearance(readAppearance());

  const system = window.matchMedia(DARK_APPEARANCE_QUERY);

  const updateSystem = () => {
    if (document.documentElement.dataset.appearance === 'system') applyAppearance('system');
  };

  const updateStorage = (event: StorageEvent) => {
    if (event.key === APPEARANCE_STORAGE_KEY || event.key === null) applyAppearance(readAppearance());
  };

  system.addEventListener('change', updateSystem);
  window.addEventListener('storage', updateStorage);

  return () => {
    system.removeEventListener('change', updateSystem);
    window.removeEventListener('storage', updateStorage);
  };
}
