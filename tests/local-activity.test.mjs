import assert from 'node:assert/strict';
import test from 'node:test';
import { buildActivity, dailyActivityCounts, listActivity } from '../features/desk/storage/localActivity.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const event = (n, at, over = {}) => ({
  id: id(n), sessionId: id(500), setId: id(600), cardId: id(700 + n), idempotencyKey: id(800 + n), rating: 'good',
  frontSnapshot: 'f', backSnapshot: 'b', createdAt: at, ...over,
});
const attempt = (n, at, over = {}) => ({
  id: id(100 + n), quizId: id(900), quizVersion: 2, answers: {}, selfGrades: {}, result: { correct: 2, total: 3, autoScored: 3, selfScored: 0 },
  completedAt: at, idempotencyKey: id(850 + n), ...over,
});
const day = (iso) => iso.slice(0, 10); // a fixed UTC day keeps the test independent of the machine's time zone

test('review events and quiz attempts become one time-ordered activity list', () => {
  const out = buildActivity({
    events: [event(2, '2026-11-14T09:00:00.000Z'), event(1, '2026-11-13T08:00:00.000Z')],
    attempts: [attempt(1, '2026-11-13T12:00:00.000Z')],
  });
  assert.deepEqual(out.map((r) => [r.kind, r.at]), [
    ['flashcard-review', '2026-11-13T08:00:00.000Z'],
    ['quiz-attempt', '2026-11-13T12:00:00.000Z'],
    ['flashcard-review', '2026-11-14T09:00:00.000Z'],
  ]);
  const review = out[0];
  assert.deepEqual(review, { kind: 'flashcard-review', id: id(1), at: '2026-11-13T08:00:00.000Z', key: id(801), setId: id(600), sessionId: id(500), cardId: id(701), rating: 'good' });
  assert.deepEqual(out[1], { kind: 'quiz-attempt', id: id(101), at: '2026-11-13T12:00:00.000Z', key: id(851), quizId: id(900), quizVersion: 2, correct: 2, total: 3 });
});

test('the same retry key counts once, keeping the earliest record, and different kinds never collide', () => {
  const key = id(900);
  const out = buildActivity({
    events: [event(1, '2026-11-14T00:00:00.000Z', { idempotencyKey: key }), event(2, '2026-11-13T00:00:00.000Z', { idempotencyKey: key })],
    attempts: [attempt(1, '2026-11-13T05:00:00.000Z', { idempotencyKey: key })],
  });
  assert.equal(out.length, 2);
  assert.equal(out.find((r) => r.kind === 'flashcard-review').at, '2026-11-13T00:00:00.000Z');
});

test('importing or retrying the same records again changes nothing', () => {
  const events = [event(1, '2026-11-13T08:00:00.000Z'), event(2, '2026-11-13T09:00:00.000Z')];
  const attempts = [attempt(1, '2026-11-13T10:00:00.000Z')];
  const once = buildActivity({ events, attempts });
  const twice = buildActivity({ events: [...events, ...events], attempts: [...attempts, ...attempts] });
  assert.deepEqual(twice, once);
  assert.deepEqual(dailyActivityCounts(twice, day), dailyActivityCounts(once, day));
});

test('a range includes its start and excludes its end, and records without a valid time are left out', () => {
  const all = buildActivity({
    events: [event(1, '2026-11-12T23:59:59.999Z'), event(2, '2026-11-13T00:00:00.000Z'), event(3, '2026-11-14T00:00:00.000Z'), event(4, 'not a date')],
    attempts: [],
  });
  assert.equal(all.length, 3);
  assert.deepEqual(listActivity(all, { since: '2026-11-13T00:00:00.000Z' }).map((r) => r.id), [id(2), id(3)]);
  assert.deepEqual(listActivity(all, { since: '2026-11-13T00:00:00.000Z', until: '2026-11-14T00:00:00.000Z' }).map((r) => r.id), [id(2)]);
  assert.equal(listActivity(all, {}).length, 3);
  assert.equal(listActivity(all, { since: 'garbage' }).length, 3);
});

test('daily counts group by day and kind in order, and omit days with no activity', () => {
  const records = buildActivity({
    events: [event(1, '2026-11-13T08:00:00.000Z'), event(2, '2026-11-13T09:00:00.000Z'), event(3, '2026-11-15T09:00:00.000Z')],
    attempts: [attempt(1, '2026-11-13T10:00:00.000Z')],
  });
  assert.deepEqual(dailyActivityCounts(records, day), [
    { date: '2026-11-13', flashcardReviews: 2, quizAttempts: 1, total: 3 },
    { date: '2026-11-15', flashcardReviews: 1, quizAttempts: 0, total: 1 },
  ]);
  assert.deepEqual(dailyActivityCounts([], day), []);
});

test('activity is built only from event and attempt records, so edited or removed sets and quizzes do not affect it', () => {
  const frozen = { events: [event(1, '2026-11-13T08:00:00.000Z', { frontSnapshot: 'old text' })], attempts: [attempt(1, '2026-11-13T10:00:00.000Z')] };
  const before = JSON.stringify(buildActivity(frozen));
  // Nothing about the current card text, set, or quiz is an input.
  assert.equal(JSON.stringify(buildActivity(frozen)), before);
  assert.equal(buildActivity(frozen).length, 2);
});
