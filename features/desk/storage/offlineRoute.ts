// Pure route/navigation logic for the data-free offline Desk shell. No Next router, no fetches.

export type OfflineDeskRoute =
  | { kind: 'landing' }
  | { kind: 'library' }
  | { kind: 'workspace'; workspaceId: string; tab: string | null }
  | { kind: 'unknown' };

export interface BrowserLocation { pathname: string; search: string }

/** The offline shell is always local, so any `storage` query is ignored. */
export function resolveOfflineDeskRoute(pathname: string, search: string): OfflineDeskRoute {
  const path = pathname.replace(/\/+$/, '') || '/';
  if (path === '/offline/desk' || path === '/desk') return { kind: 'landing' };
  if (path === '/desk/library') return { kind: 'library' };
  const match = /^\/desk\/([^/]+)$/.exec(path);
  if (!match) return { kind: 'unknown' };
  try {
    return { kind: 'workspace', workspaceId: decodeURIComponent(match[1]), tab: new URLSearchParams(search).get('tab') };
  } catch {
    return { kind: 'unknown' };
  }
}

interface NavigatorWindow {
  location: BrowserLocation & { assign(url: string): void };
  history: { pushState(state: unknown, title: string, url: string): void };
  addEventListener(type: 'popstate', listener: () => void): void;
  removeEventListener(type: 'popstate', listener: () => void): void;
}

/** History-based navigation for local Desk routes; Back/Forward is re-read from the real location. */
export function createLocalNavigator(win: NavigatorWindow, onChange: (location: BrowserLocation) => void) {
  const read = () => onChange({ pathname: win.location.pathname, search: win.location.search });
  win.addEventListener('popstate', read);
  return {
    read,
    navigate(url: string) {
      const target = new URL(url, 'https://omnave.invalid');
      if (target.origin !== 'https://omnave.invalid') return;
      target.searchParams.delete('storage');
      const next = target.pathname + target.search + target.hash;
      if (resolveOfflineDeskRoute(target.pathname, target.search).kind === 'unknown') {
        win.location.assign(next);
        return;
      }
      win.history.pushState(null, '', next);
      read();
    },
    stop: () => win.removeEventListener('popstate', read),
  };
}
