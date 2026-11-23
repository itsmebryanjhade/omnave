'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, Layers, HelpCircle, Flame } from 'lucide-react';
import type { ActivityRecord } from '../storage/localActivity';
import { currentStreak, plural } from '../homeModel';
import { activityBars, bestStreak, quizAverage, rangeSummary, ratingBreakdown, recentDays } from '../progressModel';
import { Card, EmptyPreview, FilterChips, PageHeader, StatCard, StatGrid, TableCard, TableRow, TONE, type Tone } from '../../../components/ds/dashboard';
import { PILL_PRIMARY } from '@/components/ds/buttons';

type Range = '7' | '30';
const RANGES: readonly { key: Range; label: string }[] = [{ key: '7', label: '7 days' }, { key: '30', label: '30 days' }];
const RATING_TONE: Record<string, Tone> = { again: 'quiz', hard: 'cards', good: 'summary', easy: 'import' };
const DAY_COLUMNS = 'minmax(0,1fr)_140px_140px_100px';
// Decorative sample week for the empty state.
const GHOST_BARS = [2, 4, 1, 5, 3, 6, 4];

function dayLabel(date: string, now: Date): string {
  const [y, m, d] = date.split('-').map(Number);
  const day = new Date(y, m - 1, d, 12);
  if (day.toDateString() === now.toDateString()) return 'Today';
  return day.toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' });
}

/** Progress from what was studied on this device: card ratings and finished quiz attempts. No account needed. */
export function ProgressView({ now = new Date() }: { now?: Date }) {
  const [records, setRecords] = useState<ActivityRecord[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [range, setRange] = useState<Range>('7');

  useEffect(() => {
    let active = true;
    (async () => {
      try {
        const { getOrCreateLocalLibraryId, openLocalNotes } = await import('../storage/localNotes');
        const notes = await openLocalNotes(await getOrCreateLocalLibraryId());
        const loaded = (await notes.activity?.load()) ?? [];
        if (active) setRecords(loaded);
      } catch {
        if (active) setFailed(true);
      }
    })();
    return () => { active = false; };
  }, []);

  const days = Number(range);
  const header = (
    <PageHeader eyebrow="On this device" title="Progress" actions={<FilterChips label="Time range" options={RANGES} value={range} onChange={setRange} />} />
  );

  if (failed) return <div className="w-full space-y-6 text-[var(--ux-ink)]">{header}<Card><p role="alert" className="m-0 text-sm">Your study records on this device could not be opened. Reload the page to try again.</p></Card></div>;
  if (!records) return <div className="w-full space-y-6 text-[var(--ux-ink)]">{header}<p role="status" className="m-0 text-sm text-[var(--ux-muted)]">Opening your study records&hellip;</p></div>;

  if (records.length === 0) {
    return (
      <div className="w-full space-y-6 text-[var(--ux-ink)]">
        {header}
        <Card className="ds-rise">
          <EmptyPreview
            title="Your progress starts with your first review or quiz"
            text="Review a flashcard set or finish a practice quiz. Each one is counted here, on this device."
            action={<Link href="/desk" className={PILL_PRIMARY}>Go to Home</Link>}
          >
            <div className="flex h-28 items-end justify-center gap-2 rounded-2xl border border-[var(--ux-border)] bg-[var(--ux-surface)] px-6 pb-3 pt-6">
              {GHOST_BARS.map((value, index) => <span key={index} className={`w-6 rounded-md ${index === GHOST_BARS.length - 1 ? 'bg-[var(--ux-brand)]' : 'bg-[var(--ux-notes-ink)]/40'}`} style={{ height: value * 12 }} />)}
            </div>
          </EmptyPreview>
        </Card>
      </div>
    );
  }

  const summary = rangeSummary(records, now, days);
  const bars = activityBars(records, now, days);
  const peak = Math.max(1, ...bars.map((bar) => bar.total));
  const ratings = ratingBreakdown(records, now, days);
  const ratingPeak = Math.max(1, ...ratings.map((item) => item.count));
  const average = quizAverage(records, now, days);
  const streak = currentStreak(records, now);
  const best = bestStreak(records);
  const rows = recentDays(records, 14);

  return (
    <div className="w-full space-y-6 text-[var(--ux-ink)]">
      {header}

      <div className="ds-rise">
      <StatGrid label="Progress overview">
        <StatCard label="Study actions" icon={<Activity className="h-4 w-4" aria-hidden="true" />} tone="summary" value={summary.total} caption={`in the last ${days} days`} />
        <StatCard label="Cards reviewed" icon={<Layers className="h-4 w-4" aria-hidden="true" />} tone="cards" value={summary.reviews} caption={plural(summary.reviews, 'rating', 'ratings') + ' saved'} />
        <StatCard label="Quiz score" icon={<HelpCircle className="h-4 w-4" aria-hidden="true" />} tone="quiz" value={average === null ? '–' : `${average}%`} caption={average === null ? 'No quizzes in this range' : `over ${plural(summary.attempts, 'attempt')}`} />
        <StatCard label="Streak" icon={<Flame className="h-4 w-4" aria-hidden="true" />} tone="cards" value={streak > 0 ? plural(streak, 'day') : 'No streak'} caption={`Best: ${plural(best, 'day')}`} />
      </StatGrid>
      </div>

      <div className="ds-rise grid gap-4 [animation-delay:60ms] lg:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <Card title="Activity" actions={<span className="text-xs text-[var(--ux-muted)]">reviews and quiz attempts per day</span>}>
          <div role="img" aria-label={`Study actions per day: ${bars.map((bar) => `${bar.date} ${bar.total}`).join(', ')}`} className="flex h-44 items-end gap-1 sm:gap-1.5">
            {bars.map((bar) => (
              <div key={bar.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" aria-hidden="true">
                {/* With 7 bars there is room to print each day's count; 30 days stay unlabelled to avoid clutter. */}
                {days <= 7 && bar.total > 0 && <span className="text-[11px] font-semibold tabular-nums text-[var(--ux-ink)]">{bar.total}</span>}
                <span
                  className={`w-full max-w-[28px] rounded-md ${bar.isToday ? 'bg-[var(--ux-brand)]' : bar.total > 0 ? 'bg-[var(--ux-notes-ink)]/40' : 'bg-[var(--ux-notes-bg)]'}`}
                  style={{ height: bar.total === 0 ? 4 : Math.max(8, Math.round((bar.total / peak) * 124)) }}
                />
                <span className={`text-[11px] text-[var(--ux-muted)] ${days > 7 && bar.label !== '1' && !bar.isToday && Number(bar.label) % 5 !== 0 ? 'invisible' : ''}`}>{bar.label}</span>
              </div>
            ))}
          </div>
        </Card>

        <Card title="How you rated cards">
          {summary.reviews === 0 ? (
            <p className="m-0 text-sm text-[var(--ux-muted)]">No cards reviewed in this range.</p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {ratings.map((item) => (
                <li key={item.rating} className="flex items-center gap-3 text-sm">
                  <span className="w-12 shrink-0 font-medium">{item.label}</span>
                  <span className="h-3 flex-1 overflow-hidden rounded-full bg-[var(--ux-canvas)]" aria-hidden="true">
                    <span className={`block h-full rounded-full ${TONE[RATING_TONE[item.rating]]}`} style={{ width: `${(item.count / ratingPeak) * 100}%` }} />
                  </span>
                  <span className="w-8 shrink-0 text-right tabular-nums">{item.count}</span>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <div className="ds-rise [animation-delay:120ms]">
      <TableCard label="Study days" title="Study days" columns={DAY_COLUMNS} headings={['Day', 'Card reviews', 'Quiz attempts', 'Total']}>
        <ul className="m-0 list-none p-0">
          {rows.map((row) => (
            <li key={row.date}>
              <TableRow>
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{dayLabel(row.date, now)}</span>
                  <span className="block text-xs text-[var(--ux-muted)] md:hidden">{plural(row.reviews, 'review')}, {plural(row.attempts, 'quiz attempt')}</span>
                </span>
                <span className="hidden text-sm md:block">{row.reviews}</span>
                <span className="hidden text-sm md:block">{row.attempts}</span>
                <span className="text-sm font-semibold tabular-nums">{row.total}</span>
              </TableRow>
            </li>
          ))}
        </ul>
      </TableCard>
      </div>
    </div>
  );
}
