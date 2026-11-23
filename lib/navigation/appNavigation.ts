export type AppNavKey = 'home' | 'library' | 'progress' | 'profile';

export interface AppNavItem {
  key: AppNavKey;
  href: string;
  label: string;
  activePrefixes: readonly string[];
}

// Desk is merged into Home; /desk, /lesson and /upload keep Home lit so old links still make sense.
export const APP_NAV_ITEMS: readonly AppNavItem[] = [
  {
    key: 'home',
    href: '/desk',
    label: 'Home',
    activePrefixes: ['/home', '/desk', '/lesson', '/upload'],
  },
  {
    key: 'library',
    href: '/desk/library',
    label: 'Library',
    activePrefixes: ['/library', '/desk/library'],
  },
  {
    key: 'progress',
    href: '/progress',
    label: 'Progress',
    activePrefixes: ['/progress'],
  },
  {
    key: 'profile',
    href: '/profile',
    label: 'Profile',
    activePrefixes: ['/profile', '/settings'],
  },
] as const;

// The "New" button is an action, not a page, so it is never marked current; it jumps to Home's create tiles.
export const NEW_ACTION = { href: '/desk#create', label: 'New' } as const;

export type NewIntent = 'note' | 'flashcards' | 'quiz' | 'import';

/** What the New menu offers. Each opens Home with an intent, and Home starts that flow. */
export const NEW_ITEMS: readonly { intent: NewIntent; label: string; hint: string; href: string }[] = [
  { intent: 'note', label: 'Note', hint: 'Write in Markdown', href: '/desk?new=note' },
  { intent: 'flashcards', label: 'Flashcard set', hint: 'Questions and answers', href: '/desk?new=flashcards' },
  { intent: 'quiz', label: 'Practice quiz', hint: 'Test yourself', href: '/desk?new=quiz' },
  { intent: 'import', label: 'Import a document', hint: 'PDF, Word, slides or text', href: '/desk?new=import' },
];

/** Fired on window when a New item is picked while Home is already open. */
export const NEW_EVENT = 'omnave:new';

export function newIntent(search: string): NewIntent | null {
  const value = new URLSearchParams(search).get('new');
  return NEW_ITEMS.some((item) => item.intent === value) ? (value as NewIntent) : null;
}

function matchLength(item: AppNavItem, pathname: string): number {
  let best = 0;
  for (const prefix of item.activePrefixes) {
    if (pathname === prefix || pathname.startsWith(`${prefix}/`)) best = Math.max(best, prefix.length);
  }
  return best;
}

export function isAppNavItemActive(item: AppNavItem, pathname: string): boolean {
  if (!pathname) return false;
  return matchLength(item, pathname) > 0;
}

// Most specific match wins, so /desk/library lights Library and not Home.
export function getActiveAppNavKey(pathname: string): AppNavKey | null {
  let key: AppNavKey | null = null;
  let best = 0;
  for (const item of APP_NAV_ITEMS) {
    const length = pathname ? matchLength(item, pathname) : 0;
    if (length > best) {
      best = length;
      key = item.key;
    }
  }
  return key;
}

// A note workspace draws its own header (back, title, tabs), so the shell's top bar is left out there.
export function pageProvidesHeader(pathname: string): boolean {
  return /^\/desk\/(?!library$|preview)[^/]+$/.test(pathname);
}

export function getAppNavAriaCurrent(active: boolean): 'page' | undefined {
  return active ? 'page' : undefined;
}
