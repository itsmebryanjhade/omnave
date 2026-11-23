// Pure decisions that keep local Desk mode independent of cloud auth.
// The shared resolver/event name are injected so this file stays loadable by node's strip-types tests.

export type StorageMode = 'local' | 'hosted' | null | undefined;

interface ModeWindow {
  location: { pathname: string; search: string };
  addEventListener(type: string, listener: () => void): void;
  removeEventListener(type: string, listener: () => void): void;
}

interface ModeDeps {
  resolve: (pathname: string, search: string) => 'local' | 'hosted' | null;
  eventName: string;
}

/** Reads the real browser location now, then on popstate and the shared mode event. Returns unsubscribe. */
export function observeDeskStorageMode(
  win: ModeWindow,
  onChange: (mode: 'local' | 'hosted' | null) => void,
  { resolve, eventName }: ModeDeps,
): () => void {
  let last: 'local' | 'hosted' | null | undefined;
  const read = () => {
    const next = resolve(win.location.pathname, win.location.search);
    if (next === last) return;
    last = next;
    onChange(next);
  };
  read();
  win.addEventListener('popstate', read);
  win.addEventListener(eventName, read);
  return () => {
    win.removeEventListener('popstate', read);
    win.removeEventListener(eventName, read);
  };
}

/** A mode read for a different pathname is stale during navigation: report it as unresolved. */
export function currentModeFor(
  observed: { pathname: string; mode: 'local' | 'hosted' | null } | null,
  pathname: string,
): StorageMode {
  return observed && observed.pathname === pathname ? observed.mode : undefined;
}

const cloudAllowed = (mode: StorageMode) => mode !== undefined && mode !== 'local';

/** Tokens for cloud work; any local/unresolved transition makes older tokens stale. */
export function createCloudGate() {
  let epoch = 0;
  let enabled = false;
  return {
    setMode(mode: StorageMode) {
      const next = cloudAllowed(mode);
      if (next !== enabled) epoch += 1;
      enabled = next;
    },
    begin: (): number | null => (enabled ? epoch : null),
    isCurrent: (token: number | null) => token !== null && enabled && token === epoch,
  };
}

/** `settled` is false from entering local/unresolved mode until a real cloud session check completes. */
export function exposedAuthLoading(args: { mode: StorageMode; loading: boolean; settled: boolean }) {
  if (args.mode === 'local') return false;
  return args.mode === undefined || args.loading || !args.settled;
}

const PUBLIC_PAGES = ['/privacy', '/terms', '/support'];

export function onboardingRedirect(args: {
  mode: StorageMode;
  user: { user_metadata?: { onboarding_complete?: unknown } } | null;
  loading: boolean;
  pathname: string;
}): string | null {
  const { mode, user, loading, pathname } = args;
  if (mode === undefined || mode === 'local' || loading) return null;
  const isPublic = PUBLIC_PAGES.includes(pathname);
  if (!user) {
    return pathname !== '/' && pathname !== '/login' && pathname !== '/signup' && !isPublic ? '/' : null;
  }
  if (!user.user_metadata?.onboarding_complete) {
    return pathname !== '/welcome' && !isPublic ? '/welcome' : null;
  }
  // A finished setup may stay on /welcome: the summary shows after saving, and the same page edits the setup later.
  return null;
}

export interface KnownAccount { name: string; email: string; plan: string }

/**
 * The account this browser last signed in as, from the device cache only (no network). Local Desk pages never run the
 * cloud auth check, so this is what lets them still show who is signed in. Display only: it grants nothing.
 */
export function knownAccount(raw: string | null): KnownAccount | null {
  if (!raw) return null;
  let value: unknown;
  try { value = JSON.parse(raw); } catch { return null; }
  if (!value || typeof value !== 'object') return null;
  const user = value as { email?: unknown; plan_type?: unknown; user_metadata?: { full_name?: unknown; nickname?: unknown } };
  const email = typeof user.email === 'string' ? user.email : '';
  const meta = user.user_metadata ?? {};
  const name = [meta.full_name, meta.nickname, email.split('@')[0]].find((part): part is string => typeof part === 'string' && part.trim() !== '');
  if (!name) return null;
  return { name: name.trim(), email, plan: typeof user.plan_type === 'string' && user.plan_type ? user.plan_type : 'free' };
}
