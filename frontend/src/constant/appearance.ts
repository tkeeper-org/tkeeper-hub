import type { Appearance } from '../model/appearance.ts';

export const APPEARANCE_STORAGE_KEY = 'tkeeper.appearance';
export const APPEARANCE_EVENT = 'tkeeper:appearance';
export const DARK_APPEARANCE_QUERY = '(prefers-color-scheme: dark)';
export const APPEARANCES: Appearance[] = ['system', 'light', 'dark'];
