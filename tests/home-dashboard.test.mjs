import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'
import { libraryTotals } from '../features/desk/homeModel.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const landing = new URL('../features/desk/components/DeskLanding.tsx', import.meta.url)
const stats = new URL('../features/desk/components/HomeStats.tsx', import.meta.url)
const recent = [
  { id: 'a1', title: 'Photosynthesis', updatedAt: '2026-11-13T00:00:00Z', lastOpenedTab: 'note', sourceType: 'note' },
  { id: 'q1', title: 'Plate tectonics', updatedAt: '2026-11-12T00:00:00Z', lastOpenedTab: 'quiz', sourceType: null },
]
const day = (d, h = 12) => new Date(2026, 10, d, h).toISOString()
const rec = (iso, kind = 'flashcard-review') => kind === 'flashcard-review'
  ? { kind, id: iso, at: iso, key: iso, setId: 's', sessionId: 'x', cardId: null, rating: 'good' }
  : { kind, id: iso, at: iso, key: iso, quizId: 'q', quizVersion: 1, correct: 1, total: 2 }
const now = new Date(2026, 10, 15, 15)
const totals = { items: 5, notes: 2, documents: 1, cards: 12, quizzes: 1 }

test('libraryTotals adds up what is saved on this device', () => {
  const entry = (noteCount, documentCount, flashcardCount, quizCount) => ({ item: { noteCount, documentCount, flashcardCount, quizCount } })
  assert.deepEqual(libraryTotals([entry(1, 0, 0, 0), entry(0, 1, 0, 0), entry(0, 0, 12, 0), entry(0, 0, 0, 1)]), { items: 4, notes: 1, documents: 1, cards: 12, quizzes: 1 })
  assert.deepEqual(libraryTotals([]), { items: 0, notes: 0, documents: 0, cards: 0, quizzes: 0 })
})

test('stat strip: four real numbers with plain labels, and a text alternative for the week chart', () => {
  const html = renderComponent(stats, 'HomeStats', {
    mode: 'local', now, totals, review: { workspaceId: 'w9', title: 'Cells', cards: 12 },
    records: [rec(day(15)), rec(day(15, 9)), rec(day(14), 'quiz-attempt'), rec(day(13))],
  })
  assert.match(html, /aria-label="Overview"/)
  assert.match(html, />On this device</)
  assert.match(html, /2 notes, 1 document, 1 quiz/)
  assert.match(html, />Ready to review</)
  assert.match(html, /href="\/desk\/w9\?tab=flashcards"/)
  assert.match(html, />This week</)
  assert.match(html, /role="img"[^>]*aria-label="Study actions per day/)
  assert.match(html, />Streak</)
  assert.match(html, /3 days/)
  assert.match(html, /aria-label="Hide streak"/)
  assert.doesNotMatch(html, /hours|Due/)
})

test('stat strip: honest empty values, and nothing at all for the cloud library', () => {
  const empty = renderComponent(stats, 'HomeStats', { mode: 'local', now, totals: { items: 0, notes: 0, documents: 0, cards: 0, quizzes: 0 }, review: null, records: [] })
  assert.match(empty, /No cards yet/)
  assert.match(empty, /No streak yet/)
  assert.doesNotMatch(empty, /0 days/)
  assert.equal(renderComponent(stats, 'HomeStats', { mode: 'hosted', now, totals: null, review: null, records: null }), '')
})

test('Home layout: header with the storage switch, stats slot, Continue beside Create, and a Recent table', () => {
  const html = renderComponent(landing, 'DeskLanding', { storageMode: 'local', recent, onCreateNote() {}, onUploadMaterial() {}, onCreateFlashcardSet() {}, onCreateQuiz() {}, stats: 'STATS-SLOT' })
  assert.match(html, /What will you study today\?/)
  assert.match(html, /aria-label="Note storage"/)
  assert.ok(html.indexOf('STATS-SLOT') < html.indexOf('Continue where you left off'), 'stats come before the main row')
  assert.match(html, /lg:grid-cols-\[minmax\(0,1\.4fr\)_minmax\(0,1fr\)\]/)
  assert.match(html, /aria-label="Recent work"/)
  for (const column of ['Name', 'Type', 'Last edited']) assert.match(html, new RegExp(`>${column}<`))
  assert.match(html, />Quiz</)
  assert.match(html, /href="\/desk\/q1"/)
})

test('a first visit gets one clear next step instead of an empty Continue card', () => {
  const html = renderComponent(landing, 'DeskLanding', { storageMode: 'local', recent: [], onCreateNote() {} })
  assert.match(html, /Start your first note/)
  assert.doesNotMatch(html, /Continue where you left off/)
})

test('the controller feeds the stats from local records and drops the old right column', () => {
  const controller = read('features/desk/components/DeskLandingController.tsx')
  assert.match(controller, /<HomeStats/)
  assert.match(controller, /libraryTotals/)
  assert.match(controller, /reviewCandidate/)
  assert.doesNotMatch(controller, /HomeAside|_clamp\(320px/)
})
