import { relativeAge } from '#home-model';

interface StoredNotification {
  id: string;
  isRead: boolean;
  time: string;
  createdAt?: string;
}

/** Starter items an older build wrote in itself, with made-up times. They never reflected anything that happened. */
const MADE_UP_IDS = new Set(['welcome', 'ai', 'streak', 'lesson']);

/** Notifications read back from storage: only well-formed, real ones. */
export function cleanNotifications<T extends StoredNotification>(saved: unknown): T[] {
  if (!Array.isArray(saved)) return [];
  return saved.filter((n): n is T => Boolean(n) && typeof n.id === 'string' && !MADE_UP_IDS.has(n.id));
}

/** "5 minutes ago" from when it happened; older items without a timestamp keep their saved label. */
export function notificationTime(n: { createdAt?: string; time?: string }, now: Date = new Date()): string {
  return n.createdAt ? relativeAge(n.createdAt, now) : n.time ?? '';
}

export function unreadCount(list: readonly { isRead: boolean }[]): number {
  return list.filter((n) => !n.isRead).length;
}
