import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { usageRows, displayName } from '../features/desk/profileModel.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const bucket = (limit, consumed, reserved, resetsAt) => ({ limit, consumed, reserved, remaining: limit - consumed - reserved, resetsAt })

test('usageRows: cloud AI credits first, then study kits and PDF pages; no tutor row', () => {
  const summary = { planType: 'free', generation: bucket(3, 1, 0, '2026-12-01T00:00:00Z'), pages: bucket(100, 40, 0, '2026-11-23T00:00:00Z'), chatMessages: bucket(15, 0, 0, '2026-11-17T00:00:00Z') }
  const rows = usageRows(summary, bucket(10, 2, 1, '2026-12-01T00:00:00Z'))
  assert.deepEqual(rows.map((r) => r.label), ['Cloud AI flashcards', 'Study kits', 'PDF pages'])
  assert.deepEqual(rows.map((r) => [r.used, r.left, r.limit]), [[3, 7, 10], [1, 2, 3], [40, 60, 100]])
  assert.equal(rows[0].unit, 'credits')
  assert.equal(rows[2].resetsAt, '2026-11-23T00:00:00Z')
})

test('usageRows: whatever is missing is simply left out', () => {
  assert.deepEqual(usageRows(null, null), [])
  assert.deepEqual(usageRows(null, bucket(10, 0, 0, 'x')).map((r) => r.label), ['Cloud AI flashcards'])
})

test('displayName: profile name, then the email name capitalised, then a neutral fallback', () => {
  assert.equal(displayName({ user_metadata: { full_name: 'Ana Reyes' }, email: 'a@b.c' }), 'Ana Reyes')
  assert.equal(displayName({ user_metadata: {}, email: 'omnave@test.com' }), 'Omnave')
  assert.equal(displayName(null), 'Learner')
})

test('Profile is built from the kit and shows the new direction, not the old study-kit totals', () => {
  const page = read('app/profile/page.tsx')
  assert.match(page, /ProfileView/)
  const view = read('features/desk/components/ProfileView.tsx')
  assert.match(view, /components\/ds\/dashboard/)
  for (const piece of ['<PageHeader', '<StatGrid', '<StatCard', '<Card', '<TableCard', '<TableRow']) assert.match(view, new RegExp(piece))
  assert.match(view, /\/api\/drafts\/allowance/)
  assert.match(view, /libraryTotals/)
  assert.match(view, /UpgradeModal/)
  assert.doesNotMatch(view, /bestScore|Tutor chat|lessons\.length/)
  // The shell bar does not repeat the title on Profile.
  assert.match(read('components/Header.tsx'), /pathname === '\/profile'[^;]*;\s*\n/)
})
