import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import { NO_ACCESS } from '../constant/access.ts';
import type { RuntimeAccess } from '../model/access.ts';

export const RuntimeAccessContext = createContext<RuntimeAccess>(NO_ACCESS);

export function useAccess(): RuntimeAccess {
  return useContext(RuntimeAccessContext);
}
