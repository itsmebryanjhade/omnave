import { dailyActivityCounts, localDay, type ActivityRecord } from '#local-activity';

// Progress read model: everything comes from records saved on this device (flashcard ratings and quiz attempts).

export interface DayBar { date: string; label: string; total: number; isToday: boolean }

const dayBefore = (date: Date, days: number) => new Date(date.getFullYear(), date.getMonth(), date.getDate() - days, 12);
const inRange = (now: Date, days: number) => new Set(Array.from({ length: days }, (_, i) => localDay(dayBefore(now, i).toISOString())));

/** One bar per local day for the last `days` days, oldest first, today last. */
export function activityBars(records: ActivityRecord[], now: Date, days: number): DayBar[] {
  const counts = new Map(dailyActivityCounts(records).map((day) => [day.date, day.total]));
  return Array.from({ length: days }, (_, index) => {
    const day = dayBefore(now, days - 1 - index);
    const date = localDay(day.toISOString());
    const label = days <= 7 ? day.toLocaleDateString('en-US', { weekday: 'narrow' }) : String(day.getDate());
    return { date, label, total: counts.get(date) ?? 0, isToday: index === days - 1 };
  });
}

export function rangeSummary(records: ActivityRecord[], now: Date, days: number): { total: number; reviews: number; attempts: number } {
  const window = inRange(now, days);
  let reviews = 0;
  let attempts = 0;
  for (const record of records) {
    if (!window.has(localDay(record.at))) continue;
    if (record.kind === 'flashcard-review') reviews += 1;
    else attempts += 1;
  }
  return { total: reviews + attempts, reviews, attempts };
}

const RATINGS = [
  { rating: 'again', label: 'Again' },
  { rating: 'hard', label: 'Hard' },
  { rating: 'good', label: 'Good' },
  { rating: 'easy', label: 'Easy' },
] as const;

export function ratingBreakdown(records: ActivityRecord[], now: Date, days: number) {
  const window = inRange(now, days);
  const counts = new Map<string, number>();
  for (const record of records) {
    if (record.kind === 'flashcard-review' && window.has(localDay(record.at))) counts.set(record.rating, (counts.get(record.rating) ?? 0) + 1);
  }
  return RATINGS.map(({ rating, label }) => ({ rating, label, count: counts.get(rating) ?? 0 }));
}

/** Percent of quiz questions answered correctly in the range, rounded; null when there is nothing to average. */
export function quizAverage(records: ActivityRecord[], now: Date, days: number): number | null {
  const window = inRange(now, days);
  let correct = 0;
  let total = 0;
  for (const record of records) {
    if (record.kind === 'quiz-attempt' && window.has(localDay(record.at))) { correct += record.correct; total += record.total; }
  }
  return total > 0 ? Math.round((correct / total) * 100) : null;
}

/** The longest run of consecutive local days with any activity. */
export function bestStreak(records: ActivityRecord[]): number {
  const days = dailyActivityCounts(records).map((day) => day.date);
  let best = 0;
  let run = 0;
  let previous: number | null = null;
  for (const date of days) {
    const [y, m, d] = date.split('-').map(Number);
    const time = new Date(y, m - 1, d, 12).getTime();
    run = previous !== null && Math.round((time - previous) / 86_400_000) === 1 ? run + 1 : 1;
    best = Math.max(best, run);
    previous = time;
  }
  return best;
}

/** Days with activity, newest first. */
export function recentDays(records: ActivityRecord[], limit: number) {
  return dailyActivityCounts(records)
    .reverse()
    .slice(0, limit)
    .map((day) => ({ date: day.date, reviews: day.flashcardReviews, attempts: day.quizAttempts, total: day.total }));
}
