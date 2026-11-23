import type { FlashcardReviewEventRecord, QuizAttemptRecord } from '../types';

// Read model over what the learner actually did: flashcard ratings and finished quiz attempts. It is built only from
// those records, never from the current sets or quizzes, so editing or removing an artifact does not change history.
// It has no UI; Progress (O6) consumes it.

export type ActivityRecord =
  | { kind: 'flashcard-review'; id: string; at: string; key: string; setId: string; sessionId: string; cardId: string | null; rating: string }
  | { kind: 'quiz-attempt'; id: string; at: string; key: string; quizId: string; quizVersion: number; correct: number; total: number };

export interface DailyActivity { date: string; flashcardReviews: number; quizAttempts: number; total: number }

const validTime = (value: string) => !Number.isNaN(Date.parse(value));

/** Time-ordered activity. A retry key counts once per kind (the earliest record wins), and records with no valid time are left out. */
export function buildActivity(input: { events: FlashcardReviewEventRecord[]; attempts: QuizAttemptRecord[] }): ActivityRecord[] {
  const records: ActivityRecord[] = [
    ...input.events.map((event): ActivityRecord => ({
      kind: 'flashcard-review', id: event.id, at: event.createdAt, key: event.idempotencyKey,
      setId: event.setId, sessionId: event.sessionId, cardId: event.cardId, rating: event.rating,
    })),
    ...input.attempts.map((attempt): ActivityRecord => ({
      kind: 'quiz-attempt', id: attempt.id, at: attempt.completedAt, key: attempt.idempotencyKey,
      quizId: attempt.quizId, quizVersion: attempt.quizVersion, correct: attempt.result.correct, total: attempt.result.total,
    })),
  ].filter((record) => validTime(record.at));

  const byKey = new Map<string, ActivityRecord>();
  for (const record of records) {
    const slot = `${record.kind}:${record.key}`;
    const known = byKey.get(slot);
    if (!known || Date.parse(record.at) < Date.parse(known.at)) byKey.set(slot, record);
  }
  return [...byKey.values()].sort((a, b) => Date.parse(a.at) - Date.parse(b.at) || a.id.localeCompare(b.id));
}

/** `since` is inclusive and `until` exclusive; an unreadable bound is ignored. */
export function listActivity(records: ActivityRecord[], range: { since?: string; until?: string }): ActivityRecord[] {
  const since = range.since && validTime(range.since) ? Date.parse(range.since) : -Infinity;
  const until = range.until && validTime(range.until) ? Date.parse(range.until) : Infinity;
  return records.filter((record) => Date.parse(record.at) >= since && Date.parse(record.at) < until);
}

/** The device's own calendar day, which is what a learner means by "today". */
export function localDay(iso: string): string {
  const date = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** Counts per day and kind in date order; days with no activity are omitted. */
export function dailyActivityCounts(records: ActivityRecord[], toDay: (iso: string) => string = localDay): DailyActivity[] {
  const days = new Map<string, DailyActivity>();
  for (const record of records) {
    const date = toDay(record.at);
    const day = days.get(date) ?? { date, flashcardReviews: 0, quizAttempts: 0, total: 0 };
    if (record.kind === 'flashcard-review') day.flashcardReviews += 1;
    else day.quizAttempts += 1;
    day.total += 1;
    days.set(date, day);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}
