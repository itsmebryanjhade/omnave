'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { FileText, BookOpen, Layers, HelpCircle } from 'lucide-react';
import type { WorkspaceSummary } from '@/features/desk/types';
import { recentNav, recordOpen, type HomeKind, type OpenedAt } from '@/features/desk/homeModel';

// Opens are a per-device convenience, so browser storage is enough; losing it only reorders the list.
const OPENED_KEY = 'omnave-recent-opens';
const FADE = ['opacity-100', 'opacity-[0.88]', 'opacity-[0.76]', 'opacity-[0.65]'] as const;
function readOpened(): OpenedAt {
  try { return JSON.parse(window.localStorage.getItem(OPENED_KEY) ?? '{}') as OpenedAt; } catch { return {}; }
}

const KIND: Record<HomeKind, { icon: React.ComponentType<{ size?: number; strokeWidth?: number }>; tone: string }> = {
  note: { icon: FileText, tone: 'bg-[var(--ux-notes-bg)] text-[var(--ux-notes-ink)]' },
  document: { icon: BookOpen, tone: 'bg-[var(--ux-import-bg)] text-[var(--ux-import-ink)]' },
  flashcards: { icon: Layers, tone: 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]' },
  quiz: { icon: HelpCircle, tone: 'bg-[var(--ux-quiz-bg)] text-[var(--ux-quiz-ink)]' },
};

/** Recently changed materials saved on this device. Hidden where the sidebar is icon-only; absent when there are none. */
export function SidebarRecent({ pathname }: { pathname: string }) {
  const [items, setItems] = useState<WorkspaceSummary[]>([]);
  const [opened, setOpened] = useState<OpenedAt>({});

  useEffect(() => {
    let active = true;
    const load = async () => {
      // Opening a workspace counts as recent too, not only changing it.
      const match = /^\/desk\/(?!library$|preview)([^/]+)$/.exec(pathname);
      let seen = readOpened();
      if (match) {
        seen = recordOpen(seen, match[1], new Date().toISOString());
        try { window.localStorage.setItem(OPENED_KEY, JSON.stringify(seen)); } catch { /* order falls back to last change */ }
      }
      if (active) setOpened(seen);
      try {
        const { getOrCreateLocalLibraryId, openLocalNotes } = await import('@/features/desk/storage/localNotes');
        const notes = await openLocalNotes(await getOrCreateLocalLibraryId());
        // Read more than we show: an item opened recently may not be among the four most recently changed.
        const recent = await notes.listRecentWorkspaces(50);
        if (active) setItems(recent);
      } catch {
        // No local Library (or storage blocked): the list stays empty and the section is not shown.
      }
    };
    void load();
    window.addEventListener('focus', load);
    return () => { active = false; window.removeEventListener('focus', load); };
  }, [pathname]);

  const links = recentNav(items, pathname, 4, opened);
  if (links.length === 0) return null;

  return (
    <section aria-label="Recent" className="hidden flex-col gap-1 lg:flex">
      <p className="m-0 px-3 pb-1 pt-4 text-xs font-medium text-[var(--ux-muted)]">Recent</p>
      {links.map((link, index) => {
        const { icon: Icon, tone } = KIND[link.kind];
        // Older items fade a step each; ink text keeps even the faintest row above 4.5:1. Hover and focus bring it back.
        const fade = link.active ? '' : FADE[index] ?? FADE[FADE.length - 1];
        return (
          <Link
            key={link.id}
            href={link.href}
            prefetch={false}
            aria-current={link.active ? 'page' : undefined}
            title={link.title}
            className={`flex min-h-[44px] items-center gap-3 rounded-[14px] px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] ${
              link.active ? 'bg-[var(--ux-canvas)] font-semibold text-[var(--ux-ink)]' : `font-medium text-[var(--ux-ink)] hover:bg-[var(--ux-canvas)] hover:opacity-100 focus-visible:opacity-100 transition-opacity motion-reduce:transition-none ${fade}`
            }`}
          >
            <span className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${tone}`}>
              <Icon size={15} strokeWidth={1.9} />
            </span>
            <span className="truncate">{link.title}</span>
          </Link>
        );
      })}
    </section>
  );
}
