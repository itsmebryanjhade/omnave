import assert from 'node:assert/strict'
import test from 'node:test'
import { homeKind, filterRecent, relativeAge, dayEyebrow, HOME_FILTERS } from '../features/desk/homeModel.ts'

const note = { sourceType: 'note', lastOpenedTab: 'note' }
const doc = { sourceType: 'upload', lastOpenedTab: 'note' }
const cards = { sourceType: null, lastOpenedTab: 'flashcards' }
const quiz = { sourceType: null, lastOpenedTab: 'quiz' }

test('each workspace has exactly one kind', () => {
  assert.deepEqual([note, doc, cards, quiz].map(homeKind), ['note', 'document', 'flashcards', 'quiz'])
})

test('the chips are All, Notes, Documents, Flashcards, Quizzes in that order', () => {
  assert.deepEqual(HOME_FILTERS.map((f) => f.label), ['All', 'Notes', 'Documents', 'Flashcards', 'Quizzes'])
})

test('filters select by kind and All keeps everything', () => {
  const all = [note, doc, cards, quiz, note]
  assert.equal(filterRecent(all, 'all').length, 5)
  assert.equal(filterRecent(all, 'notes').length, 2)
  assert.deepEqual(filterRecent(all, 'documents'), [doc])
  assert.deepEqual(filterRecent(all, 'flashcards'), [cards])
  assert.deepEqual(filterRecent(all, 'quizzes'), [quiz])
})

test('relativeAge speaks plain language in local days', () => {
  const now = new Date(2026, 10, 15, 15, 0, 0)
  const ago = (ms) => new Date(now.getTime() - ms).toISOString()
  assert.equal(relativeAge(ago(10_000), now), 'just now')
  assert.equal(relativeAge(ago(60_000), now), '1 minute ago')
  assert.equal(relativeAge(ago(45 * 60_000), now), '45 minutes ago')
  assert.equal(relativeAge(ago(2 * 3_600_000), now), '2 hours ago')
  assert.equal(relativeAge(new Date(2026, 10, 14, 23, 30).toISOString(), now), 'yesterday')
  assert.equal(relativeAge(new Date(2026, 10, 12, 9, 0).toISOString(), now), '3 days ago')
  assert.equal(relativeAge(new Date(2026, 9, 1).toISOString(), now), new Date(2026, 9, 1).toLocaleDateString())
  assert.equal(relativeAge('not a date', now), 'Invalid Date')
})

test('dayEyebrow names the weekday and part of day', () => {
  assert.equal(dayEyebrow(new Date(2026, 10, 14, 19, 0)), 'Saturday evening')
  assert.equal(dayEyebrow(new Date(2026, 10, 15, 8, 0)), 'Sunday morning')
  assert.equal(dayEyebrow(new Date(2026, 10, 15, 14, 0)), 'Sunday afternoon')
  assert.equal(dayEyebrow(new Date(2026, 10, 15, 2, 0)), 'Sunday night')
})

import { reviewCandidate, weekBars, weekSummary, currentStreak } from '../features/desk/homeModel.ts'

const review = (iso, id = iso) => ({ kind: 'flashcard-review', id, at: iso, key: id, setId: 's', sessionId: 'x', cardId: null, rating: 'good' })
const attempt = (iso, id = iso) => ({ kind: 'quiz-attempt', id, at: iso, key: id, quizId: 'q', quizVersion: 1, correct: 1, total: 2 })
const at = (month, day, hour = 12) => new Date(2026, month, day, hour).toISOString()
const NOW = new Date(2026, 10, 15, 15) // Sunday 15 Nov 2026

test('review card: the most recently changed workspace that has cards, or nothing', () => {
  const entry = (id, updatedAt, flashcardCount) => ({ item: { id, title: id, updatedAt, flashcardCount } })
  assert.equal(reviewCandidate([]), null)
  assert.equal(reviewCandidate([entry('a', '2026-11-01T00:00:00Z', 0)]), null)
  assert.deepEqual(
    reviewCandidate([entry('old', '2026-11-01T00:00:00Z', 5), entry('new', '2026-11-10T00:00:00Z', 12), entry('empty', '2026-11-14T00:00:00Z', 0)]),
    { workspaceId: 'new', title: 'new', cards: 12 },
  )
})

test('week bars cover the last seven days ending today, with real counts', () => {
  const records = [review(at(10, 15)), review(at(10, 15, 9)), attempt(at(10, 13)), review(at(10, 8))]
  const bars = weekBars(records, NOW)
  assert.equal(bars.length, 7)
  assert.deepEqual(bars.map((b) => b.label), ['M', 'T', 'W', 'T', 'F', 'S', 'S'])
  assert.deepEqual(bars.map((b) => b.total), [0, 0, 0, 0, 0, 0, 0].map((_, i) => ({ 4: 1, 6: 2 }[i] ?? 0)))
  assert.equal(bars[6].isToday, true)
  assert.equal(bars.filter((b) => b.isToday).length, 1)
  assert.equal(bars.every((b) => b.date.length === 10), true)
})

test('week summary counts reviews and attempts separately, outside the window is ignored', () => {
  const records = [review(at(10, 15)), review(at(10, 14)), attempt(at(10, 13)), review(at(10, 8))]
  assert.deepEqual(weekSummary(records, NOW), { total: 3, reviews: 2, attempts: 1 })
  assert.deepEqual(weekSummary([], NOW), { total: 0, reviews: 0, attempts: 0 })
})

test('streak counts consecutive local days; yesterday keeps it alive, a gap ends it', () => {
  assert.equal(currentStreak([], NOW), 0)
  assert.equal(currentStreak([review(at(10, 15)), review(at(10, 14)), attempt(at(10, 13))], NOW), 3)
  assert.equal(currentStreak([review(at(10, 14)), review(at(10, 13))], NOW), 2)
  assert.equal(currentStreak([review(at(10, 13))], NOW), 0)
  assert.equal(currentStreak([review(at(10, 15)), review(at(10, 13))], NOW), 1)
  assert.equal(currentStreak([review(at(10, 15, 1)), review(at(10, 15, 23))], NOW), 1)
})

import { recentNav } from '../features/desk/homeModel.ts'

test('sidebar recent: newest first, at most four, each with its kind, link and whether it is open now', () => {
  const ws = (id, updatedAt, sourceType, lastOpenedTab = 'note') => ({ id, title: id === 'q' ? '' : `T-${id}`, updatedAt, sourceType, lastOpenedTab })
  const list = [ws('a', '2026-11-10T00:00:00Z', 'note'), ws('q', '2026-11-15T00:00:00Z', null, 'quiz'), ws('c', '2026-11-12T00:00:00Z', null, 'flashcards'), ws('d', '2026-11-11T00:00:00Z', 'upload'), ws('e', '2026-11-01T00:00:00Z', 'note')]
  const out = recentNav(list, '/desk/c')
  assert.deepEqual(out.map((r) => r.id), ['q', 'c', 'd', 'a'])
  assert.deepEqual(out.map((r) => r.kind), ['quiz', 'flashcards', 'document', 'note'])
  assert.deepEqual(out.map((r) => r.href), ['/desk/q', '/desk/c', '/desk/d', '/desk/a'])
  assert.deepEqual(out.map((r) => r.active), [false, true, false, false])
  assert.equal(out[0].title, 'Untitled workspace')
  assert.deepEqual(recentNav([], '/desk'), [])
})

import { recordOpen } from '../features/desk/homeModel.ts'

test('sidebar recent: opening something counts as well as changing it', () => {
  const ws = (id, updatedAt) => ({ id, title: id, updatedAt, sourceType: 'note', lastOpenedTab: 'note' })
  const list = [ws('a', '2026-11-10T00:00:00Z'), ws('b', '2026-11-12T00:00:00Z'), ws('c', '2026-11-14T00:00:00Z')]
  // 'a' was opened after 'c' changed, so it comes first; an old open never pushes an item below its own change.
  const opened = { a: '2026-11-15T09:00:00Z', b: '2026-11-01T00:00:00Z' }
  assert.deepEqual(recentNav(list, '/desk', 4, opened).map((r) => r.id), ['a', 'c', 'b'])
  assert.deepEqual(recentNav(list, '/desk').map((r) => r.id), ['c', 'b', 'a'])
})

test('recordOpen keeps the newest opens only', () => {
  let opened = {}
  for (let i = 0; i < 5; i++) opened = recordOpen(opened, `w${i}`, `2026-11-1${i}T00:00:00Z`, 3)
  assert.deepEqual(Object.keys(opened).sort(), ['w2', 'w3', 'w4'])
  assert.equal(recordOpen({ x: '2026-01-01T00:00:00Z' }, 'x', '2026-02-01T00:00:00Z').x, '2026-02-01T00:00:00Z')
})
