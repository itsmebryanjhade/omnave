import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { activityBars, ratingBreakdown, quizAverage, bestStreak, recentDays, rangeSummary } from '../features/desk/progressModel.ts'

const review = (iso, rating = 'good') => ({ kind: 'flashcard-review', id: iso + rating, at: iso, key: iso + rating, setId: 's', sessionId: 'x', cardId: null, rating })
const attempt = (iso, correct, total) => ({ kind: 'quiz-attempt', id: iso, at: iso, key: iso, quizId: 'q', quizVersion: 1, correct, total })
const at = (day, hour = 12) => new Date(2026, 10, day, hour).toISOString()
const NOW = new Date(2026, 10, 16, 15)

test('activityBars: one bar per local day for the range, oldest first, today last', () => {
  const bars = activityBars([review(at(16)), review(at(16, 9)), attempt(at(10), 1, 2)], NOW, 7)
  assert.equal(bars.length, 7)
  assert.equal(bars[6].total, 2)
  assert.equal(bars[6].isToday, true)
  assert.equal(bars[0].total, 1)
  assert.equal(activityBars([], NOW, 30).length, 30)
})

test('rangeSummary counts reviews and attempts inside the range only', () => {
  const records = [review(at(16)), review(at(15)), attempt(at(14), 3, 4), review(at(1))]
  assert.deepEqual(rangeSummary(records, NOW, 7), { total: 3, reviews: 2, attempts: 1 })
  assert.deepEqual(rangeSummary(records, NOW, 30), { total: 4, reviews: 3, attempts: 1 })
})

test('ratingBreakdown: how cards were rated in the range, in Again, Hard, Good, Easy order', () => {
  const records = [review(at(16), 'again'), review(at(16, 9), 'good'), review(at(15), 'good'), review(at(14), 'easy'), review(at(1), 'hard')]
  assert.deepEqual(ratingBreakdown(records, NOW, 7), [
    { rating: 'again', label: 'Again', count: 1 },
    { rating: 'hard', label: 'Hard', count: 0 },
    { rating: 'good', label: 'Good', count: 2 },
    { rating: 'easy', label: 'Easy', count: 1 },
  ])
})

test('quizAverage: share of questions answered correctly, or null with no attempts', () => {
  assert.equal(quizAverage([attempt(at(16), 3, 4), attempt(at(15), 1, 4)], NOW, 7), 50)
  assert.equal(quizAverage([review(at(16))], NOW, 7), null)
  assert.equal(quizAverage([attempt(at(16), 0, 0)], NOW, 7), null)
})

test('bestStreak: the longest run of consecutive local days with activity, ever', () => {
  assert.equal(bestStreak([]), 0)
  assert.equal(bestStreak([review(at(1)), review(at(2)), review(at(3)), review(at(10)), review(at(11))]), 3)
  assert.equal(bestStreak([review(at(5, 1)), review(at(5, 23))]), 1)
})

test('recentDays: days with activity, newest first, with counts', () => {
  const rows = recentDays([review(at(16)), attempt(at(16, 9), 1, 1), review(at(14))], 10)
  assert.deepEqual(rows.map((r) => [r.reviews, r.attempts, r.total]), [[1, 1, 2], [1, 0, 1]])
  assert.ok(rows[0].date > rows[1].date)
})

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('the Progress page reads only this device and is built from the dashboard kit', () => {
  const page = read('app/progress/page.tsx')
  assert.match(page, /ProgressView/)
  assert.doesNotMatch(page, /useUserContext|gamificationStats|\bxp\b/i)
  const view = read('features/desk/components/ProgressView.tsx')
  assert.match(view, /components\/ds\/dashboard/)
  for (const piece of ['<PageHeader', '<StatGrid', '<StatCard', '<Card', '<TableCard', '<FilterChips']) assert.match(view, new RegExp(piece))
  assert.match(view, /activity\?\.load|activity\.load/)
  assert.match(view, /role="img"/)
  assert.doesNotMatch(view, /\bXP\b|\blevel\b|\bhours\b/i)
})

test('Progress no longer needs an account: it only reads this device', () => {
  const proxy = read('proxy.ts')
  assert.doesNotMatch(proxy, /path\.startsWith\('\/progress'\)/)
})
