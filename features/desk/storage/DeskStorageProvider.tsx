'use client';

import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { createNoteWorkspace, getWorkspace, listRecentWorkspaces, saveNote } from '../client';
import { getOrCreateLocalLibraryId, openLocalNotes } from './localNotes';
import { createDeskStorage, type DeskStorage, type DeskStorageMode } from './noteStorage';
import { DESK_STORAGE_MODE_EVENT } from './mode';
import { PageSkeleton } from '@/components/ds/skeleton';

const DeskStorageContext = createContext<DeskStorage | null>(null);
const hostedNotes = { createNoteWorkspace, getWorkspace, listRecentWorkspaces, saveNote };

export function DeskStorageProvider({ mode, navigate, fallback, children }: {
  mode: DeskStorageMode;
  /** Shown while this device's notes open: the skeleton of the page being opened. */
  fallback?: React.ReactNode;
  navigate?: (url: string) => void;
  children: React.ReactNode;
}) {
  const router = useRouter();
  const route = useCallback((url: string) => router.push(url), [router]);
  const [storage, setStorage] = useState<DeskStorage | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    window.dispatchEvent(new Event(DESK_STORAGE_MODE_EVENT));
  }, [mode]);

  useEffect(() => {
    let active = true;
    void createDeskStorage(mode, {
      hosted: hostedNotes,
      local: async () => openLocalNotes(await getOrCreateLocalLibraryId()),
    }, navigate ?? route).then(value => {
      if (active) { setStorage(value); setError(null); }
    }).catch((failure: unknown) => {
      if (active) setError(failure instanceof Error ? failure.message : 'Could not open your notes. Please retry.');
    });
    return () => { active = false; };
  }, [mode, navigate, route, attempt]);

  return (
    <>
      {storage?.mode === mode ? (
        <DeskStorageContext.Provider value={storage}>{children}</DeskStorageContext.Provider>
      ) : error ? (
        <div role="alert" className="space-y-3 py-8 text-sm text-red-700">
          <p>{error}</p>
          <button type="button" onClick={() => setAttempt(value => value + 1)} className="min-h-[44px] rounded-lg border border-[var(--ux-border)] bg-[var(--ux-surface)] px-4 text-[var(--ux-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]">Retry opening notes</button>
        </div>
      ) : fallback ?? <PageSkeleton label="Opening your notes…" />}
    </>
  );
}

export function useDeskStorage(): DeskStorage {
  const storage = useContext(DeskStorageContext);
  if (!storage) throw new Error('Desk note controllers require DeskStorageProvider.');
  return storage;
}
