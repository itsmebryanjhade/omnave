import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'
import { APP_NAV_ITEMS, NEW_ACTION } from '../lib/navigation/appNavigation.ts'

const landing = new URL('../features/desk/components/DeskLanding.tsx', import.meta.url)
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const recent = [
  { id: 'a1', title: 'Photosynthesis', updatedAt: '2026-11-13T00:00:00Z', lastOpenedTab: 'note', sourceType: 'note' },
  { id: 'b2', title: 'Cell biology', updatedAt: '2026-11-12T00:00:00Z', lastOpenedTab: 'note', sourceType: 'note' },
]

test('Home asks one question and offers the latest work as the primary action', () => {
  const html = renderComponent(landing, 'DeskLanding', { storageMode: 'local', recent, onCreateNote() {} })
  assert.match(html, /What will you study today\?/)
  assert.match(html, /Continue where you left off/)
  assert.match(html, /href="\/desk\/a1"/)
  assert.match(html, /Photosynthesis/)
})

test('with no work yet there is no Continue card, only the empty state and the create tiles', () => {
  const html = renderComponent(landing, 'DeskLanding', { storageMode: 'local', recent: [], onCreateNote() {} })
  assert.doesNotMatch(html, /Continue where you left off/)
  assert.match(html, /No recent workspaces yet/)
  assert.match(html, /id="create"/)
  assert.match(html, /New note/)
})

test('Home uses the new tokens (through the dashboard kit) and drops the old neutral/purple utility colours for cards', () => {
  const source = read('features/desk/components/DeskLanding.tsx')
  const kit = read('components/ds/dashboard.tsx')
  assert.match(source, /components\/ds\/dashboard/)
  for (const tint of ['notes', 'cards', 'quiz', 'import']) assert.match(kit, new RegExp(`var\\(--ux-${tint}-bg\\)`))
  assert.doesNotMatch(source + kit, /bg-purple-50|bg-emerald-50|bg-blue-50/)
})

test('the stale "coming next" notice is gone', () => {
  assert.doesNotMatch(read('features/desk/storage/DeskStorageProvider.tsx'), /coming next/)
})

test('Home in the navigation opens the merged landing and New jumps to its create tiles', () => {
  assert.equal(APP_NAV_ITEMS.find((i) => i.key === 'home').href, '/desk')
  assert.equal(NEW_ACTION.href, '/desk#create')
})

test('U5b.4: filter chips, compact tiles, human wording, and a Library link instead of a fifth tile', () => {
  const html = renderComponent(landing, 'DeskLanding', { storageMode: 'local', recent, onCreateNote() {}, onUploadMaterial() {}, onCreateFlashcardSet() {}, onCreateQuiz() {}, onOpenLibrary() {} })
  for (const label of ['All', 'Notes', 'Documents', 'Flashcards', 'Quizzes']) assert.match(html, new RegExp(`>${label}<`))
  assert.match(html, /aria-pressed="true"/)
  assert.match(html, /Open note/)
  assert.match(html, /saved on this device/i)
  assert.doesNotMatch(html, /Tab: /)
  assert.doesNotMatch(html, /A fresh Markdown note with instant autosave/)
  assert.match(html, /Nothing is uploaded/)
  assert.match(html, /href="\/desk\/library"/)
  assert.match(html, />Recent</)
})
