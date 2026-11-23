'use client';

import React, { useEffect, useId, useRef } from 'react';
import { Bell, CheckCheck, FileCheck2, HelpCircle, LoaderCircle, X } from 'lucide-react';
import type { Notification } from '@/context/UserContext';
import { notificationTime, unreadCount } from '@/lib/notifications';
import { TONE, type Tone } from '@/components/ds/dashboard';

const FOCUS = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ux-brand)]';
const TEXT_BUTTON = `inline-flex min-h-[36px] items-center gap-1.5 whitespace-nowrap rounded-full px-3 text-xs font-semibold text-[var(--ux-brand)] hover:bg-[var(--ux-notes-bg)] disabled:opacity-40 ${FOCUS}`;

function look(type: string): { tone: Tone; Icon: React.ComponentType<{ className?: string }> } {
  if (type === 'lesson') return { tone: 'import', Icon: FileCheck2 };
  if (type === 'quiz') return { tone: 'quiz', Icon: HelpCircle };
  return { tone: 'notes', Icon: Bell };
}

/** The bell's popover: what happened, newest first, with read state and clear actions. */
export function NotificationPanel({ notifications, upload, onOpen, onDismiss, onMarkAllRead, onClearAll, onClose }: {
  notifications: Notification[];
  /** A cloud import running in the background (hosted mode only). */
  upload?: { progress: number; onCancel: () => void } | null;
  onOpen: (n: Notification) => void;
  onDismiss: (id: string) => void;
  onMarkAllRead: () => void;
  onClearAll: () => void;
  onClose: () => void;
}) {
  const titleId = useId();
  const panel = useRef<HTMLDivElement>(null);
  const unread = unreadCount(notifications);
  const empty = notifications.length === 0 && !upload;

  useEffect(() => { panel.current?.focus(); }, []);

  return (
    <div
      ref={panel}
      role="dialog"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDown={(event) => { if (event.key === 'Escape') { event.stopPropagation(); onClose(); } }}
      className="flex max-h-[min(560px,calc(100vh-120px))] w-[min(24rem,calc(100vw-2rem))] flex-col overflow-hidden rounded-3xl border border-[var(--ux-border)] bg-[var(--ux-surface)] text-left text-[var(--ux-ink)] shadow-[0_18px_40px_rgba(28,22,40,0.14)] focus:outline-none"
    >
      <header className="flex items-center gap-2 border-b border-[var(--ux-border)] py-3 pl-5 pr-2">
        <h2 id={titleId} className="m-0 text-base font-semibold">Notifications</h2>
        {unread > 0 && <span className={`whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-semibold ${TONE.notes}`}>{unread} new</span>}
        <span className="flex-1" aria-hidden="true" />
        <button type="button" onClick={onClose} aria-label="Close notifications" className={`flex h-11 w-11 items-center justify-center rounded-full text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] hover:text-[var(--ux-ink)] ${FOCUS}`}>
          <X className="h-5 w-5" aria-hidden="true" />
        </button>
      </header>

      {upload && (
        <section aria-label="Import in progress" className="flex items-center gap-3 border-b border-[var(--ux-border)] bg-[var(--ux-canvas)] px-5 py-4">
          <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONE.import}`}>
            <LoaderCircle className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden="true" />
          </span>
          <div className="min-w-0 flex-1">
            <p className="m-0 text-sm font-semibold">Processing your upload</p>
            <div className="mt-2 flex items-center gap-2">
              <div role="progressbar" aria-label="Upload progress" aria-valuemin={0} aria-valuemax={100} aria-valuenow={upload.progress} className="h-1.5 flex-1 overflow-hidden rounded-full bg-[var(--ux-border)]">
                <div className="h-full rounded-full bg-[var(--ux-brand)] transition-[width] duration-300 motion-reduce:transition-none" style={{ width: `${upload.progress}%` }} />
              </div>
              <span className="text-xs font-semibold tabular-nums">{upload.progress}%</span>
            </div>
          </div>
          <button type="button" onClick={upload.onCancel} className={`inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-semibold text-red-700 hover:bg-red-50 ${FOCUS}`}>Cancel</button>
        </section>
      )}

      {empty ? (
        <div className="flex flex-col items-center gap-2 px-6 py-10 text-center">
          <span className={`flex h-12 w-12 items-center justify-center rounded-2xl ${TONE.notes}`}><Bell className="h-5 w-5" aria-hidden="true" /></span>
          <p className="m-0 text-sm font-semibold">You&rsquo;re all caught up</p>
          <p className="m-0 max-w-[16rem] text-sm text-[var(--ux-muted)]">When an import finishes or something needs your attention, it shows up here.</p>
        </div>
      ) : (
        <ul className="m-0 min-h-0 flex-1 list-none overflow-y-auto p-2">
          {notifications.map((n) => {
            const { tone, Icon } = look(n.type);
            return (
              <li key={n.id} className="group relative">
                <button
                  type="button"
                  onClick={() => onOpen(n)}
                  className={`flex w-full items-start gap-3 rounded-2xl py-3 pl-3 pr-12 text-left hover:bg-[var(--ux-canvas)] ${FOCUS} ${n.isRead ? '' : 'bg-[var(--ux-notes-bg)]/40'}`}
                >
                  <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${TONE[tone]}`}><Icon className="h-5 w-5" /></span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center gap-2">
                      <span className={`truncate text-sm ${n.isRead ? 'font-medium' : 'font-semibold'}`}>{n.title}</span>
                      {!n.isRead && <span className="h-2 w-2 shrink-0 rounded-full bg-[var(--ux-brand)]" aria-label="Unread" role="img" />}
                    </span>
                    {n.desc && <span className="mt-0.5 block text-sm leading-5 text-[var(--ux-muted)]">{n.desc}</span>}
                    <span className="mt-1 block text-xs text-[var(--ux-muted)]">{notificationTime(n)}</span>
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onDismiss(n.id)}
                  aria-label={`Dismiss ${n.title}`}
                  className={`absolute right-2 top-2 flex h-9 w-9 items-center justify-center rounded-full text-[var(--ux-muted)] opacity-100 hover:bg-[var(--ux-surface)] hover:text-[var(--ux-ink)] sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100 ${FOCUS}`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {notifications.length > 0 && (
        <footer className="flex items-center justify-between gap-2 border-t border-[var(--ux-border)] px-3 py-2">
          <button type="button" onClick={onMarkAllRead} disabled={unread === 0} className={TEXT_BUTTON}>
            <CheckCheck className="h-4 w-4" aria-hidden="true" /> Mark all as read
          </button>
          <button type="button" onClick={onClearAll} className={`inline-flex min-h-[36px] items-center rounded-full px-3 text-xs font-semibold text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] hover:text-[var(--ux-ink)] ${FOCUS}`}>Clear all</button>
        </footer>
      )}
    </div>
  );
}
