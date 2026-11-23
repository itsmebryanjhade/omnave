import type { WorkspaceSummary } from './types.ts';
import { dailyActivityCounts, localDay, type ActivityRecord } from '#local-activity';

export type HomeFilter = 'all' | 'notes' | 'documents' | 'flashcards' | 'quizzes';
export type HomeKind = 'note' | 'document' | 'flashcards' | 'quiz';

export const HOME_FILTERS: readonly { key: HomeFilter; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'notes', label: 'Notes' },
  { key: 'documents', label: 'Documents' },
  { key: 'flashcards', label: 'Flashcards' },
  { key: 'quizzes', label: 'Quizzes' },
];

// A workspace without a source is a manual set; its last tab says which kind.
export function homeKind(workspace: Pick<WorkspaceSummary, 'sourceType' | 'lastOpenedTab'>): HomeKind {
  if (workspace.sourceType === 'upload') return 'document';
  if (workspace.sourceType === null) return workspace.lastOpenedTab === 'quiz' ? 'quiz' : 'flashcards';
  return 'note';
}

export const KIND_LABEL: Record<HomeKind, string> = { note: 'Note', document: 'Document', flashcards: 'Flashcards', quiz: 'Quiz' };
export const OPEN_LABEL: Record<HomeKind, string> = { note: 'Open note', document: 'Open document', flashcards: 'Open cards', quiz: 'Open quiz' };
const FILTER_KIND: Record<Exclude<HomeFilter, 'all'>, HomeKind> = { notes: 'note', documents: 'document', flashcards: 'flashcards', quizzes: 'quiz' };

export function filterRecent<T extends Pick<WorkspaceSummary, 'sourceType' | 'lastOpenedTab'>>(items: readonly T[], filter: HomeFilter): T[] {
  return filter === 'all' ? [...items] : items.filter((item) => homeKind(item) === FILTER_KIND[filter]);
}

// "edited ..." wording: plain language, local calendar days.
export function relativeAge(iso: string, now: Date = new Date()): string {
  const then = new Date(iso);
  const minutes = Math.floor((now.getTime() - then.getTime()) / 60_000);
  if (Number.isNaN(minutes) || minutes < 0) return then.toLocaleDateString();
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? '' : 's'} ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24 && then.toDateString() === now.toDateString()) return `${hours} hour${hours === 1 ? '' : 's'} ago`;
  const days = Math.round((startOfDay(now) - startOfDay(then)) / 86_400_000);
  if (days === 1) return 'yesterday';
  if (days < 7) return `${days} days ago`;
  return then.toLocaleDateString();
}

function startOfDay(date: Date): number {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
}

export function dayEyebrow(now: Date = new Date()): string {
  const hour = now.getHours();
  const part = hour < 5 ? 'night' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening';
  return `${now.toLocaleDateString('en-US', { weekday: 'long' })} ${part}`;
}

// ── Review card and study activity (all from records on this device) ─────────────────────────────

export interface ReviewCandidate { workspaceId: string; title: string; cards: number }

/** The most recently changed workspace that has flashcards. There is no scheduling yet, so this is "ready", not "due". */
export function reviewCandidate(entries: ReadonlyArray<{ item: { id: string; title: string; updatedAt: string; flashcardCount: number } }>): ReviewCandidate | null {
  const withCards = entries.filter((entry) => entry.item.flashcardCount > 0);
  if (withCards.length === 0) return null;
  const latest = withCards.reduce((best, entry) => (Date.parse(entry.item.updatedAt) > Date.parse(best.item.updatedAt) ? entry : best));
  return { workspaceId: latest.item.id, title: latest.item.title, cards: latest.item.flashcardCount };
}

export interface WeekBar { date: string; label: string; total: number; isToday: boolean }

const dayBefore = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - days, 12);

/** The last seven local days ending today, oldest first, with the number of reviews and quiz attempts each day. */
export function weekBars(records: ActivityRecord[], now: Date = new Date()): WeekBar[] {
  const counts = new Map(dailyActivityCounts(records).map((day) => [day.date, day.total]));
  return Array.from({ length: 7 }, (_, index) => {
    const day = dayBefore(now, 6 - index);
    const date = localDay(day.toISOString());
    return { date, label: day.toLocaleDateString('en-US', { weekday: 'narrow' }), total: counts.get(date) ?? 0, isToday: index === 6 };
  });
}

/** Study actions (card reviews plus quiz attempts) recorded today, for the daily goal on Home. */
export function todayActivity(records: ActivityRecord[], now: Date = new Date()): number {
  const today = localDay(now.toISOString());
  return dailyActivityCounts(records).find((day) => day.date === today)?.total ?? 0;
}

export function weekSummary(records: ActivityRecord[], now: Date = new Date()): { total: number; reviews: number; attempts: number } {
  const inWindow = new Set(weekBars([], now).map((bar) => bar.date));
  let reviews = 0;
  let attempts = 0;
  for (const record of records) {
    if (!inWindow.has(localDay(record.at))) continue;
    if (record.kind === 'flashcard-review') reviews += 1;
    else attempts += 1;
  }
  return { total: reviews + attempts, reviews, attempts };
}

/** Consecutive local days with any activity. Yesterday keeps a streak alive until today ends; any gap ends it. */
export function currentStreak(records: ActivityRecord[], now: Date = new Date()): number {
  const days = new Set(dailyActivityCounts(records).map((day) => day.date));
  const key = (offset: number) => localDay(dayBefore(now, offset).toISOString());
  let offset = days.has(key(0)) ? 0 : 1;
  let streak = 0;
  while (days.has(key(offset))) { streak += 1; offset += 1; }
  return streak;
}

export interface RecentNavItem { id: string; title: string; href: string; kind: HomeKind; active: boolean }

/** When each workspace was last opened on this device (id → ISO time). */
export type OpenedAt = Readonly<Record<string, string>>;

/** Records an open, keeping only the newest `keep` entries. */
export function recordOpen(opened: OpenedAt, id: string, at: string, keep = 50): Record<string, string> {
  const next = { ...opened, [id]: at };
  return Object.fromEntries(Object.entries(next).sort((a, b) => b[1].localeCompare(a[1])).slice(0, keep));
}

/** The sidebar's Recent list: most recently opened or changed first, at most `limit`, marking the one that is open now. */
export function recentNav(items: readonly WorkspaceSummary[], pathname: string, limit = 4, opened: OpenedAt = {}): RecentNavItem[] {
  const touched = (item: WorkspaceSummary) => {
    const open = opened[item.id];
    return open && open > item.updatedAt ? open : item.updatedAt;
  };
  return [...items]
    .sort((a, b) => touched(b).localeCompare(touched(a)))
    .slice(0, limit)
    .map((item) => ({
      id: item.id,
      title: item.title || 'Untitled workspace',
      href: `/desk/${item.id}`,
      kind: homeKind(item),
      active: pathname === `/desk/${item.id}`,
    }));
}

export interface LibraryTotals { items: number; notes: number; documents: number; cards: number; quizzes: number }

/** What is saved on this device, for the Home overview. */
export function libraryTotals(entries: ReadonlyArray<{ item: { noteCount: number; documentCount: number; flashcardCount: number; quizCount: number } }>): LibraryTotals {
  const totals = { items: entries.length, notes: 0, documents: 0, cards: 0, quizzes: 0 };
  for (const { item } of entries) {
    totals.notes += item.noteCount;
    totals.documents += item.documentCount;
    totals.cards += item.flashcardCount;
    totals.quizzes += item.quizCount;
  }
  return totals;
}

export function plural(count: number, word: string, many = `${word}s`): string {
  return `${count} ${count === 1 ? word : many}`;
}

/** The kind of a Library item, from what it contains: a document or a note first, else a set or a quiz on its own. */
export function libraryKind(item: { noteCount: number; documentCount: number; flashcardCount: number; quizCount: number }): HomeKind {
  if (item.documentCount > 0) return 'document';
  if (item.noteCount > 0) return 'note';
  if (item.flashcardCount > 0) return 'flashcards';
  if (item.quizCount > 0) return 'quiz';
  return 'note';
}
