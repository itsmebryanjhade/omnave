import type { DeskStorageMode } from './noteStorage';

export const DESK_STORAGE_MODE_EVENT = 'omnave:desk-storage-mode-change';

export function resolveDeskStorageMode(pathname: string, search: string): DeskStorageMode | null {
  if (typeof pathname !== 'string' || typeof search !== 'string') return null;
  const path = pathname.replace(/\/+$/, '') || '/';
  // The offline entry and Progress read only this device's own records, so neither needs a cloud session.
  if (path === '/offline/desk' || path === '/progress') return 'local';
  if (path !== '/desk' && !path.startsWith('/desk/')) return null;
  const selections = new URLSearchParams(search).getAll('storage');
  return selections.length === 1 && selections[0] === 'hosted' ? 'hosted' : 'local';
}
