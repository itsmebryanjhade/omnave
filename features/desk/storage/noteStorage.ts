import type { DeskNoteStore } from './localNotes';

export type DeskStorageMode = 'local' | 'hosted';

export interface DeskStorage {
  mode: DeskStorageMode;
  notes: DeskNoteStore;
  navigate: (url: string) => void;
}

export function deskStorageHref(url: string, mode: DeskStorageMode): string {
  const route = new URL(url, 'https://omnave.invalid');
  if (mode === 'hosted') route.searchParams.set('storage', 'hosted');
  else route.searchParams.delete('storage');
  return route.pathname + route.search + route.hash;
}

export async function createDeskStorage(
  mode: DeskStorageMode,
  adapters: { local: () => Promise<DeskNoteStore>; hosted: DeskNoteStore },
  navigate: (url: string) => void,
): Promise<DeskStorage> {
  const notes = mode === 'local' ? await adapters.local() : adapters.hosted;
  return { mode, notes, navigate: url => navigate(deskStorageHref(url, mode)) };
}
