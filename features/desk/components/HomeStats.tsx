'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Library, Layers, Activity, Flame, ArrowRight, Check } from 'lucide-react';
import type { ActivityRecord } from '../storage/localActivity';
import { deskStorageHref, type DeskStorageMode } from '../storage/noteStorage';
import { currentStreak, plural, todayActivity, weekBars, weekSummary, type LibraryTotals, type ReviewCandidate } from '../homeModel';
import { FOCUS_RING, StatCard, StatGrid } from '../../../components/ds/dashboard';
import { PILL_SECONDARY } from '@/components/ds/buttons';

export interface HomeStatsProps {
  mode: DeskStorageMode;
  /** Study records on this device; null until loaded. */
  records: ActivityRecord[] | null;
  totals: LibraryTotals | null;
  review: ReviewCandidate | null;
  /** Routed navigation, so the review link keeps the Desk's storage mode. */
  onNavigate?: (url: string) => void;
  /** Study actions per day from workspace setup; null hides the goal. */
  dailyGoal?: number | null;
  now?: Date;
}

const STREAK_KEY = 'omnave-hide-streak';

function readHidden(): boolean {
  try { return typeof window !== 'undefined' && window.localStorage.getItem(STREAK_KEY) === '1'; } catch { return false; }
}

/** The Home overview: four real numbers from this device. The cloud library has no local records, so it shows nothing. */
export function HomeStats({ mode, records, totals, review, onNavigate, dailyGoal = null, now = new Date() }: HomeStatsProps) {
  const [streakHidden, setStreakHidden] = useState(readHidden);
  if (mode !== 'local') return null;

  const hideStreak = () => {
    setStreakHidden(true);
    try { window.localStorage.setItem(STREAK_KEY, '1'); } catch { /* the choice lasts until reload */ }
  };
  const bars = records ? weekBars(records, now) : null;
  const summary = records ? weekSummary(records, now) : null;
  const streak = records ? currentStreak(records, now) : 0;
  const today = records ? todayActivity(records, now) : 0;
  const goalMet = dailyGoal !== null && today >= dailyGoal;
  const peak = bars ? Math.max(1, ...bars.map((bar) => bar.total)) : 1;
  const reviewUrl = review ? `/desk/${review.workspaceId}?tab=flashcards` : null;

  return (
    <StatGrid label="Overview">
      <StatCard
        label="On this device"
        icon={<Library className="h-4 w-4" aria-hidden="true" />}
        tone="notes"
        value={totals ? totals.items : '–'}
        caption={totals ? `${plural(totals.notes, 'note')}, ${plural(totals.documents, 'document')}, ${plural(totals.quizzes, 'quiz', 'quizzes')}` : 'Loading your library'}
      />

      <StatCard
        tinted
        label="Ready to review"
        icon={<Layers className="h-4 w-4" aria-hidden="true" />}
        tone="cards"
        value={review ? review.cards : 0}
        caption={review ? `From ${review.title || 'Untitled workspace'}` : 'No cards yet. Make a flashcard set to start.'}
        action={review && reviewUrl ? (
          <Link
            href={deskStorageHref(reviewUrl, mode)}
            prefetch={false}
            onNavigate={onNavigate ? (event) => { event.preventDefault(); onNavigate(reviewUrl); } : undefined}
            // A white pill on the peach card; the brand pill stays the one main action on Home.
            className={`${PILL_SECONDARY} shrink-0 border-transparent`}
          >
            Start <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </Link>
        ) : undefined}
      />

      <StatCard
        label="This week"
        icon={<Activity className="h-4 w-4" aria-hidden="true" />}
        tone="summary"
        value={summary ? summary.total : '–'}
        caption={dailyGoal !== null && records
          ? <span className="inline-flex items-center gap-1.5">{goalMet && <Check className="h-3.5 w-3.5 text-emerald-700" aria-hidden="true" />}Today: {Math.min(today, dailyGoal)} of {dailyGoal}{goalMet ? ', goal met' : ''}</span>
          : 'study actions'}
      >
        {bars && (
          <div role="img" aria-label={`Study actions per day: ${bars.map((bar) => `${bar.date} ${bar.total}`).join(', ')}`} className="flex h-12 items-end gap-1">
            {bars.map((bar) => (
              <span
                key={bar.date}
                aria-hidden="true"
                className={`w-2.5 rounded-sm ${bar.isToday ? 'bg-[var(--ux-brand)]' : 'bg-[var(--ux-notes-bg)]'}`}
                style={{ height: bar.total === 0 ? 4 : Math.max(8, Math.round((bar.total / peak) * 48)) }}
              />
            ))}
          </div>
        )}
      </StatCard>

      {!streakHidden && (
        <StatCard
          label="Streak"
          icon={<Flame className="h-4 w-4" aria-hidden="true" />}
          tone="cards"
          value={streak > 0 ? plural(streak, 'day') : 'No streak yet'}
          caption={streak > 0 ? 'Study today to keep it going.' : 'A review or quiz today starts one.'}
          headerAction={(
            <button
              type="button"
              onClick={hideStreak}
              aria-label="Hide streak"
              className={`min-h-[44px] rounded-full px-3 text-xs font-semibold text-[var(--ux-muted)] hover:bg-[var(--ux-canvas)] ${FOCUS_RING}`}
            >
              Hide
            </button>
          )}
        />
      )}
    </StatGrid>
  );
}
