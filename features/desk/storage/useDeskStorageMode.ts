'use client';

import { useEffect, useState } from 'react';
import { usePathname } from 'next/navigation';
import { currentModeFor, observeDeskStorageMode } from './authBoundary';
import { DESK_STORAGE_MODE_EVENT, resolveDeskStorageMode } from './mode';

/** undefined until the browser location is read after mount (and during a pathname change); null for unrelated routes. */
export function useDeskStorageMode(): 'local' | 'hosted' | null | undefined {
  const pathname = usePathname(); // re-runs the effect on route changes; location is re-read from window
  const [observed, setObserved] = useState<{ pathname: string; mode: 'local' | 'hosted' | null } | null>(null);

  useEffect(
    () =>
      observeDeskStorageMode(window, (mode) => setObserved({ pathname, mode }), {
        resolve: resolveDeskStorageMode,
        eventName: DESK_STORAGE_MODE_EVENT,
      }),
    [pathname],
  );

  return currentModeFor(observed, pathname);
}
