import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const kit = read('components/ds/dashboard.tsx')

test('action tiles stack icon over label on phones so labels are not squeezed into three lines', () => {
  assert.match(kit, /const TILE =[\s\S]{0,200}flex-col[^`]*sm:flex-row/)
})

test('filter chips wrap on phones instead of running off the edge', () => {
  assert.match(kit, /role="group" aria-label=\{label\} className="flex flex-wrap/)
})

test('stat captions get two lines instead of being cut off', () => {
  assert.match(kit, /line-clamp-2 text-xs/)
  assert.doesNotMatch(kit, /m-0 truncate text-xs/)
})

test('card headers wrap their actions under the title on narrow screens', () => {
  assert.match(kit, /mb-3 flex flex-wrap items-center justify-between/)
})

test('the note editor keeps save status and Edit/Preview on one row and the title readable on phones', () => {
  const editor = read('features/desk/components/MarkdownNoteEditor.tsx')
  assert.match(editor, /text-xl[^"]*sm:text-2xl/)
  assert.match(editor, /flex-nowrap items-center justify-between/)
})

test('sticky save bars sit just above the bottom nav, including the safe area', () => {
  for (const file of ['features/desk/components/ManualQuizEditor.tsx', 'features/desk/components/ManualFlashcardPreview.tsx']) {
    assert.match(read(file), /sticky bottom-\[calc\(100px\+env\(safe-area-inset-bottom\)\)\][^"`]*md:bottom-4/, file)
  }
})

test('flashcard fields are shorter on phones', () => {
  assert.match(read('features/desk/components/ManualFlashcardPreview.tsx'), /min-h-\[80px\][^`]*sm:min-h-\[104px\]/)
})
