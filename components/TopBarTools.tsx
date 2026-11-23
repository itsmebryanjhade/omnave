'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Search, Cloud, CloudOff } from 'lucide-react';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useOfflineShellStatus } from '@/components/PWAProvider';
import { describeOfflineStatus, librarySearchHref } from '@/lib/topBarTools';

const TONES = {
  ready: 'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]',
  neutral: 'bg-[var(--ux-surface)] text-[var(--ux-muted)] border border-[var(--ux-border)]',
  warn: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]',
} as const;

// Search opens the local Library, so it never needs the network. Ctrl or Cmd plus K focuses it.
export function LibrarySearch() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault();
        input.current?.focus();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <form
      role="search"
      onSubmit={(event) => { event.preventDefault(); router.push(librarySearchHref(query)); }}
      className="relative hidden md:block w-full max-w-[420px]"
    >
      <Search size={18} aria-hidden className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[var(--ux-muted)]" />
      <input
        ref={input}
        type="search"
        aria-label="Search your Library"
        placeholder="Search notes, cards and quizzes"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        className="h-12 w-full rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] pl-11 pr-20 text-sm text-[var(--ux-ink)] placeholder:text-[var(--ux-muted)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
      />
      <kbd aria-hidden className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 rounded-md bg-[var(--ux-canvas)] px-1.5 py-0.5 text-xs font-medium text-[var(--ux-muted)]">Ctrl K</kbd>
    </form>
  );
}

// Only claims offline support once the shell is really stored (see lib/topBarTools).
export function StatusPill() {
  const online = useNetworkStatus();
  const status = describeOfflineStatus({ online, shell: useOfflineShellStatus() });
  const Icon = online ? Cloud : CloudOff;
  return (
    <span role="status" className={`hidden md:flex h-11 items-center gap-2 rounded-full px-4 text-sm font-semibold select-none ${TONES[status.tone]}`}>
      <Icon size={16} aria-hidden />
      {status.label}
    </span>
  );
}

// Home's right side: on phones a search button (the Library has the search box), on wide screens the status pill.
export function HomeTools() {
  return (
    <>
      <Link
        href="/desk/library"
        prefetch={false}
        aria-label="Search your Library"
        className="md:hidden flex h-11 w-11 items-center justify-center rounded-full border border-[var(--ux-border)] bg-[var(--ux-surface)] text-[var(--ux-ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]"
      >
        <Search size={20} aria-hidden />
      </Link>
      <StatusPill />
    </>
  );
}

// Wide screens only; phones keep the offline banner.
export default function TopBarTools() {
  return (
    <div className="hidden md:flex items-center gap-3 shrink-0 mt-1">
      <div className="w-64"><LibrarySearch /></div>
      <StatusPill />
    </div>
  );
}
