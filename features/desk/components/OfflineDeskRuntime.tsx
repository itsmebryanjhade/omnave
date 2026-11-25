'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { DeskLandingController } from './DeskLandingController';
import { LocalLibraryView } from './LocalLibraryView';
import { NoteWorkspaceController } from './NoteWorkspaceController';
import { DeskStorageProvider } from '../storage/DeskStorageProvider';
import {
  createLocalNavigator,
  resolveOfflineDeskRoute,
  type BrowserLocation,
} from '../storage/offlineRoute';
import { HomeSkeleton, LibrarySkeleton, PageSkeleton, WorkspaceSkeleton } from '@/components/ds/skeleton';

/**
 * Data-free Desk entry: resolves runtime-created local workspace IDs from the browser location and
 * navigates with History, so no server render, RSC fetch, cookie, or cloud session is involved.
 */
export function OfflineDeskRuntime() {
  const [location, setLocation] = useState<BrowserLocation | null>(null);
  const navigatorRef = useRef<ReturnType<typeof createLocalNavigator> | null>(null);

  useEffect(() => {
    const navigator = createLocalNavigator(window, setLocation);
    navigatorRef.current = navigator;
    navigator.read(); // location is only read after mount
    return () => {
      navigator.stop();
      navigatorRef.current = null;
    };
  }, []);

  const navigate = useCallback((url: string) => navigatorRef.current?.navigate(url), []);

  if (!location) {
    return <PageSkeleton label="Opening your notes…" />;
  }

  const route = resolveOfflineDeskRoute(location.pathname, location.search);

  return (
    <main className="flex flex-1 flex-col text-[var(--ux-ink)]">
      <DeskStorageProvider mode="local" navigate={navigate} fallback={route.kind === 'workspace' ? <WorkspaceSkeleton /> : route.kind === 'library' ? <LibrarySkeleton /> : <HomeSkeleton />}>
        {route.kind === 'workspace' ? (
          <NoteWorkspaceController key={route.workspaceId} workspaceId={route.workspaceId} requestedTab={route.tab} />
        ) : route.kind === 'landing' ? (
          <DeskLandingController />
        ) : route.kind === 'library' ? (
          <LocalLibraryView />
        ) : (
          <div role="alert" className="mx-auto max-w-md space-y-3 px-4 py-16 text-center text-sm text-[var(--ux-ink)]">
            <p>This page is not available offline.</p>
            <Link
              href="/desk"
              prefetch={false}
              onNavigate={event => { event.preventDefault(); navigate('/desk'); }}
              className="inline-flex min-h-[44px] items-center rounded-xl bg-[var(--ux-brand)] px-4 font-medium text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
            >
              Return to Study Desk
            </Link>
          </div>
        )}
      </DeskStorageProvider>
    </main>
  );
}
