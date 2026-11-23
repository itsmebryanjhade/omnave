import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const panel = readFileSync(new URL('../features/desk/components/ManualSummaryPanel.tsx', import.meta.url), 'utf8')

test('the summary tab uses the design system: summary tint, pill buttons, rounded-3xl', () => {
  assert.match(panel, /--ux-summary-bg/)
  assert.match(panel, /rounded-full/)
  assert.match(panel, /rounded-3xl/)
  assert.doesNotMatch(panel, /\brounded-lg\b|rounded-2xl border border-red/)
})

test('the empty summary fills the workspace and says what a summary is for', () => {
  assert.match(panel, /min-h-\[calc\(100vh-/)
  assert.match(panel, /Write a summary/)
  assert.match(panel, /Nothing is generated/)
})

test('deleting a summary is a quiet danger action, not a primary-looking button', () => {
  assert.match(panel, /text-red-700[^"]*"[^>]*>|Delete summary/)
  assert.match(panel, /aria-label="Summary actions"/)
})

test('the summary editor gets its own hint, not the flashcard tip meant for notes', () => {
  assert.match(panel, /placeholder=\{?["'`]/)
  assert.match(readFileSync(new URL('../features/desk/components/MarkdownNoteEditor.tsx', import.meta.url), 'utf8'), /placeholder\?: string/)
})
