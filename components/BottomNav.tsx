'use client';

import { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Library, TrendingUp, User, Plus } from 'lucide-react';
import { motion } from 'framer-motion';
import {
  APP_NAV_ITEMS,
  NEW_ACTION,
  getActiveAppNavKey,
  getAppNavAriaCurrent,
  type AppNavKey,
} from '@/lib/navigation/appNavigation';
import { NewMenu } from '@/components/navigation/NewMenu';

const MotionLink = motion.create(Link);

const NAV_ICONS: Record<AppNavKey, React.ComponentType<{ size?: number; strokeWidth?: number }>> = {
  home: Home,
  library: Library,
  progress: TrendingUp,
  profile: User,
};

const tap = { type: 'spring' as const, stiffness: 400, damping: 25 };
const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)] focus-visible:ring-offset-2';

export default function BottomNav() {
  const [mounted, setMounted] = useState(false);
  const pathname = usePathname() || '';

  // Only portal on the client to prevent hydration errors
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setMounted(true);
  }, []);

  if (!mounted) return null;

  // Hide the bar on the landing page, welcome, informational pages, and lesson viewer
  if (
    pathname === '/' ||
    pathname === '/welcome' ||
    ['/privacy', '/terms', '/support'].includes(pathname) ||
    pathname.startsWith('/lesson/')
  ) {
    return null;
  }

  const activeKey = getActiveAppNavKey(pathname);
  const items = APP_NAV_ITEMS.map((item) => {
    const Icon = NAV_ICONS[item.key];
    const active = item.key === activeKey;
    return (
      <MotionLink
        key={item.key}
        href={item.href}
        prefetch={true}
        whileTap={{ scale: 0.95 }}
        transition={tap}
        aria-label={item.label}
        aria-current={getAppNavAriaCurrent(active)}
        className={`flex min-h-[44px] flex-1 select-none flex-col items-center gap-1 text-xs motion-reduce:transform-none ${focusRing} ${
          active ? 'font-semibold text-[var(--ux-notes-ink)]' : 'font-medium text-[var(--ux-muted)]'
        }`}
      >
        <span
          className={`flex h-8 w-14 items-center justify-center rounded-full ${active ? 'bg-[var(--ux-notes-bg)]' : ''}`}
        >
          <Icon size={22} strokeWidth={1.75} />
        </span>
        {item.label}
      </MotionLink>
    );
  });

  // The raised New action sits in the middle slot, after Library
  const newButton = (
    <NewMenu
      key="new"
      wrapperClassName="flex flex-1"
      menuClassName="fixed bottom-[calc(100px+env(safe-area-inset-bottom))] left-1/2 w-[min(20rem,calc(100vw-32px))] -translate-x-1/2"
      triggerClassName={`group flex min-h-[44px] flex-1 select-none flex-col items-center text-xs font-semibold text-[var(--ux-notes-ink)] ${focusRing}`}
    >
      <span className="-mt-[22px] flex h-14 w-14 items-center justify-center rounded-full border-4 border-[var(--ux-surface)] bg-[var(--ux-brand)] text-white shadow-[0_8px_18px_rgba(105,73,168,0.35)] transition-transform duration-150 group-active:scale-95 motion-reduce:transition-none">
        <Plus size={26} strokeWidth={2.2} className="transition-transform duration-150 group-aria-expanded:rotate-45 motion-reduce:transition-none" />
      </span>
      <span className="mt-1">{NEW_ACTION.label}</span>
    </NewMenu>
  );

  const navContent = (
    <div className="fixed bottom-0 left-0 z-50 flex w-full items-start justify-center border-t border-[var(--ux-border)] bg-[var(--ux-surface)] pb-[env(safe-area-inset-bottom)] md:hidden">
      <nav className="flex h-[88px] w-full max-w-5xl items-start px-2 pt-2.5" aria-label="Bottom navigation">
        {[...items.slice(0, 2), newButton, ...items.slice(2)]}
      </nav>
    </div>
  );

  // Teleport to body to escape CSS transforms
  return createPortal(navContent, document.body);
}
