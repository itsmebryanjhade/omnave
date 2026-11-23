import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { libraryKind } from '../features/desk/homeModel.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const item = (noteCount, documentCount, flashcardCount, quizCount) => ({ noteCount, documentCount, flashcardCount, quizCount })

test('libraryKind: documents first, then notes, then a set or a quiz on its own', () => {
  assert.equal(libraryKind(item(0, 1, 0, 0)), 'document')
  assert.equal(libraryKind(item(1, 0, 5, 1)), 'note')
  assert.equal(libraryKind(item(0, 0, 12, 0)), 'flashcards')
  assert.equal(libraryKind(item(0, 0, 0, 1)), 'quiz')
  assert.equal(libraryKind(item(0, 0, 0, 0)), 'note')
})

test('the Library page is built from the dashboard kit: header, overview, a table card with filters and search', () => {
  const view = read('features/desk/components/LocalLibraryView.tsx')
  assert.match(view, /components\/ds\/dashboard/)
  for (const piece of ['<PageHeader', '<StatGrid', '<StatCard', '<TableCard', '<TableRow', '<FilterChips', '<Chip', '<IconWell', '<Card']) assert.match(view, new RegExp(piece))
  assert.match(view, /title="Library"/)
  assert.match(view, /libraryTotals/)
  assert.match(view, /libraryKind/)
  assert.match(view, /id="local-library-search"/)
  assert.match(view, /headings=\{/)
  // The page no longer paints its own one-off controls.
  assert.doesNotMatch(view, /rounded-xl border border-\[var\(--ux-border\)\] bg-\[var\(--ux-surface\)\] p-4/)
})

test('backing up and moving sit together in one card; export controls appear with the selection', () => {
  const view = read('features/desk/components/LocalLibraryView.tsx')
  assert.match(view, /title="Back up or move"/)
  assert.match(view, /selecting && <PortableExportControls/)
})
