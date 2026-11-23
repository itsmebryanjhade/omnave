'use client';

import React from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Home, Library, TrendingUp, User, Plus, CloudCheck, CloudOff, Cloud } from 'lucide-react';
import {
  APP_NAV_ITEMS,
  NEW_ACTION,
  getActiveAppNavKey,
  getAppNavAriaCurrent,
  type AppNavKey,
} from '@/lib/navigation/appNavigation';
import { describeOfflineStatus } from '@/lib/topBarTools';
import { useNetworkStatus } from '@/hooks/useNetworkStatus';
import { useOfflineShellStatus } from '@/components/PWAProvider';
import { useUserContext } from '@/context/UserContext';
import { OmnaveMark } from '@/components/brand/OmnaveLogo';
import { SidebarRecent } from './SidebarRecent';
import { NewMenu } from './NewMenu';

const NAV_ICONS: Record<AppNavKey, React.ComponentType<{ size?: number; strokeWidth?: number; className?: string }>> = {
  home: Home,
  library: Library,
  progress: TrendingUp,
  profile: User,
};

// Two short groups read faster than one long list.
const GROUPS: readonly { label: string; keys: readonly AppNavKey[] }[] = [
  { label: 'Study', keys: ['home', 'library'] },
  { label: 'You', keys: ['progress', 'profile'] },
];

export interface DesktopSidebarProps {
  pathname?: string;
  className?: string;
}

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';

// Labels are visible from lg; between md and lg the sidebar is icon-only and the label moves into a tooltip.
function Tooltip({ children }: { children: React.ReactNode }) {
  return (
    <span
      role="tooltip"
      className="pointer-events-none absolute left-full top-1/2 ml-3 -translate-y-1/2 whitespace-nowrap rounded-lg bg-[var(--ux-ink)] px-2.5 py-1.5 text-xs font-medium text-white opacity-0 transition-opacity duration-150 group-hover:opacity-100 group-focus-visible:opacity-100 motion-reduce:transition-none lg:hidden"
    >
      {children}
    </span>
  );
}

export default function DesktopSidebar({ pathname: propPathname, className = '' }: DesktopSidebarProps) {
  const routerPathname = usePathname() || '';
  const activeKey = getActiveAppNavKey(propPathname ?? routerPathname);
  const online = useNetworkStatus();
  const status = describeOfflineStatus({ online, shell: useOfflineShellStatus() });
  const StatusIcon = !online ? CloudOff : status.tone === 'ready' ? CloudCheck : Cloud;
  // The signed-in account, also on local pages (read from the device cache there, so no cloud request).
  const { account } = useUserContext();
  const name = account?.name ?? '';
  const initial = name.trim()[0]?.toUpperCase() ?? '';
  const items = new Map(APP_NAV_ITEMS.map((item) => [item.key, item]));

  return (
    <aside
      className={`hidden md:flex md:fixed md:inset-y-0 md:left-0 md:w-[88px] lg:w-[232px] md:z-40 flex-col gap-1 bg-[var(--ux-surface)] md:rounded-r-[36px] px-3 py-5 text-[var(--ux-ink)] select-none ${className}`}
      aria-label="Desktop sidebar"
    >
      <Link href="/desk" aria-label="Omnave home" className={`mb-4 flex items-center justify-center gap-2.5 rounded-[14px] px-2 py-1 lg:justify-start ${FOCUS}`}>
        <OmnaveMark size={36} />
        <span className="hidden text-lg font-semibold tracking-tight lg:inline">omnave</span>
      </Link>

      <NewMenu
        wrapperClassName="relative mb-2"
        menuClassName="absolute left-full top-0 ml-3"
        triggerClassName={`group relative flex h-12 w-full items-center justify-center gap-2 rounded-[14px] bg-[var(--ux-brand)] text-sm font-semibold text-white transition-colors hover:bg-[var(--ux-brand-hover)] aria-expanded:bg-[var(--ux-brand-hover)] ${FOCUS} focus-visible:ring-offset-2`}
      >
        <Plus size={20} strokeWidth={2.2} className="transition-transform duration-150 group-hover:rotate-90 group-aria-expanded:rotate-45 motion-reduce:transform-none motion-reduce:transition-none" />
        <span className="hidden lg:inline">{NEW_ACTION.label}</span>
        <Tooltip>{NEW_ACTION.label}</Tooltip>
      </NewMenu>

      {/* Links and Recent scroll inside the sidebar when the window is short; the footer stays put. */}
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto px-1">
      <nav className="flex flex-col gap-1" aria-label="Sidebar navigation">
        {GROUPS.map((group) => (
          <div key={group.label} className="flex flex-col gap-1">
            <p className="m-0 hidden px-3 pb-1 pt-4 text-xs font-medium text-[var(--ux-muted)] lg:block">{group.label}</p>
            <span className="mx-auto my-2 h-px w-8 bg-[var(--ux-border)] lg:hidden" aria-hidden="true" />
            {group.keys.map((key) => {
              const item = items.get(key)!;
              const Icon = NAV_ICONS[key];
              const isActive = key === activeKey;
              return (
                <Link
                  key={key}
                  href={item.href}
                  prefetch={true}
                  aria-label={item.label}
                  aria-current={getAppNavAriaCurrent(isActive)}
                  className={`group relative flex h-11 items-center justify-center gap-3 rounded-[14px] px-3 text-sm transition-colors duration-150 lg:justify-start ${FOCUS} ${
                    isActive
                      ? 'bg-[var(--ux-notes-bg)] font-semibold text-[var(--ux-notes-ink)]'
                      : 'font-medium text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] hover:text-[var(--ux-ink)]'
                  }`}
                >
                  <Icon
                    size={20}
                    strokeWidth={1.75}
                    className="shrink-0 transition-transform duration-150 group-hover:-translate-y-px group-hover:scale-110 motion-reduce:transform-none motion-reduce:transition-none"
                  />
                  <span className="hidden lg:inline">{item.label}</span>
                  <Tooltip>{item.label}</Tooltip>
                </Link>
              );
            })}
          </div>
        ))}
      </nav>
      <SidebarRecent pathname={propPathname ?? routerPathname} />
      </div>

      {/* Footer: the same real offline status as the top bar, and the account. */}
      <div className="flex flex-col gap-2 pt-3">
        <div
          role="status"
          aria-label={status.label}
          className={`group relative flex items-center justify-center gap-3 rounded-2xl p-3 lg:justify-start ${
            status.tone === 'ready'
              ? 'bg-[var(--ux-summary-bg)] text-[var(--ux-summary-ink)]'
              : status.tone === 'warn'
                ? 'bg-[var(--ux-cards-bg)] text-[var(--ux-cards-ink)]'
                : 'border border-[var(--ux-border)] text-[var(--ux-muted)]'
          }`}
        >
          <StatusIcon size={20} strokeWidth={1.75} aria-hidden className="shrink-0" />
          <span className="hidden min-w-0 text-xs leading-4 lg:block">
            <span className="block font-semibold">{status.label}</span>
            <span className="block">Your notes stay on this device</span>
          </span>
          <Tooltip>{status.label}</Tooltip>
        </div>
        <Link
          href="/profile"
          prefetch={true}
          aria-label="Your account"
          className={`group relative flex items-center justify-center gap-3 rounded-[14px] p-2 hover:bg-[var(--ux-canvas)] lg:justify-start ${FOCUS}`}
        >
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[var(--ux-brand)] text-sm font-semibold text-white">
            {initial || <User size={18} strokeWidth={1.75} aria-hidden />}
          </span>
          <span className="hidden min-w-0 lg:block">
            <span className="block truncate text-sm font-semibold">{name || 'This device'}</span>
            <span className="block text-xs text-[var(--ux-muted)]">{account ? (account.plan === 'pro' ? 'Pro plan' : 'Free plan') : 'Sign in'}</span>
          </span>
          <Tooltip>{name || 'Your account'}</Tooltip>
        </Link>
      </div>
    </aside>
  );
}
