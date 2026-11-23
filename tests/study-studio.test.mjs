import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const controls = new URL('../components/ds/controls.tsx', import.meta.url)
const tools = new URL('../features/desk/components/NoteStudyTools.tsx', import.meta.url)

// The generation and review flows: no native <select> menus and no <details> triangles anywhere in them.
const FLOW_FILES = ['FlashcardDraftPanel', 'CloudDraftSection', 'StudyGenerationPanel', 'GenerationSourcePicker', 'SourceArtifacts', 'RegenerationPanel', 'ManualQuizEditor']
  .map((name) => `features/desk/components/${name}.tsx`)

test('kit: a segmented control is a radio group of pills', () => {
  const html = renderComponent(controls, 'Segmented', { label: 'Number of cards', value: 20, onChange() {}, options: [{ value: 10, label: '10' }, { value: 20, label: '20', hint: '2 credits' }] })
  assert.match(html, /role="radiogroup"[^>]*aria-label="Number of cards"/)
  assert.equal((html.match(/role="radio"/g) ?? []).length, 2)
  assert.match(html, /aria-checked="true"[^>]*>[\s\S]*?20/)
  assert.match(html, /2 credits/)
  assert.match(html, /rounded-full/)
})

test('kit: a toggle chip is a pressed/unpressed pill button', () => {
  const on = renderComponent(controls, 'ToggleChip', { pressed: true, onChange() {}, children: 'True or false' })
  assert.match(on, /<button[^>]*aria-pressed="true"/)
  const off = renderComponent(controls, 'ToggleChip', { pressed: false, onChange() {}, children: 'Short answer' })
  assert.match(off, /aria-pressed="false"/)
})

test('kit: a disclosure is a button that shows its content only when open', () => {
  const closed = renderComponent(controls, 'Disclosure', { label: 'Exact text sent', children: 'SECRET-BODY' })
  assert.match(closed, /<button[^>]*aria-expanded="false"/)
  assert.doesNotMatch(closed, /SECRET-BODY/)
  assert.doesNotMatch(closed, /<details/)
  const open = renderComponent(controls, 'Disclosure', { label: 'Exact text sent', defaultOpen: true, children: 'SECRET-BODY' })
  assert.match(open, /aria-expanded="true"/)
  assert.match(open, /SECRET-BODY/)
})

test('kit: choice tiles are big radio cards with a title and one line', () => {
  const html = renderComponent(controls, 'ChoiceTiles', { label: 'How to make cards', value: 'rules', onChange() {}, options: [
    { value: 'rules', title: 'From your note', text: 'Free and offline' },
    { value: 'ai', title: 'Write with AI', text: 'Online, uses credits' },
  ] })
  assert.match(html, /role="radiogroup"[^>]*aria-label="How to make cards"/)
  assert.match(html, /role="radio"[^>]*aria-checked="true"[\s\S]*?From your note/)
  assert.match(html, /Online, uses credits/)
})

test('study tools: short cards with buttons only; nothing expands inside the column', () => {
  const html = renderComponent(tools, 'NoteStudyTools', { hasQuiz: true, hasSummary: true, onOpenTab() {}, onMakeFlashcards() {}, onGenerate() {} })
  assert.match(html, />Make flashcards</)
  assert.match(html, />Open quiz</)
  assert.match(html, />Open summary</)
  const source = read('features/desk/components/NoteStudyTools.tsx')
  assert.doesNotMatch(source, /\{drafts\}/)
})

test('studio: Make flashcards, Generate quiz and Generate summary open full width in their own tab', () => {
  const controller = read('features/desk/components/NoteWorkspaceController.tsx')
  assert.match(controller, /onMakeFlashcards=/)
  assert.match(controller, /studio==='flashcards'/)
  assert.match(controller, /studio===?'quiz'|studio==='summary'|studio===kind/)
  // The AI panel no longer sits above the whole page.
  assert.doesNotMatch(controller, /\{generationKind&&notes\.generation&&<StudyGenerationPanel/)
  assert.doesNotMatch(controller, /drafts=\{mode === 'local' && notes\.flashcards \? <FlashcardDraftPanel/)
})

test('studio: flashcards start with a choice of method, then a review grid with a sticky Create bar', () => {
  const panel = read('features/desk/components/FlashcardDraftPanel.tsx')
  assert.match(panel, /<ChoiceTiles/)
  assert.match(panel, /From your note/)
  assert.match(panel, /Write with AI/)
  assert.match(panel, /sm:grid-cols-2/)
  // The Create bar is the studio footer, which sticks to the bottom while the card list scrolls.
  assert.match(panel, /<Studio[\s\S]*footer=\{footer\}/)
  assert.match(read('components/ds/controls.tsx'), /sticky bottom-/)
  // Source revisions are shown once for the set, not repeated on every card.
  assert.doesNotMatch(panel, /<ItemSourceRevisions/)
})

test('studio: no raw dropdowns or <details> triangles in generation and review', () => {
  for (const file of FLOW_FILES) {
    const source = read(file)
    assert.doesNotMatch(source, /<select\b/, file)
    assert.doesNotMatch(source, /<details\b/, file)
  }
})

test('sets and quizzes: "Regenerate selected content" sits in the header, not as a lone pill above it', () => {
  const flash = read('features/desk/components/ManualFlashcardPreview.tsx')
  const start = flash.indexOf('<header className="flex flex-col gap-4 rounded-3xl bg-[var(--ux-cards-bg)]')
  const header = flash.slice(start, flash.indexOf('</header>', start))
  assert.match(header, /Regenerate selected content/)
  const flow = read('features/desk/components/ManualQuizFlow.tsx')
  assert.doesNotMatch(flow, /className="mb-3 inline-flex[^"]*"[^>]*>Regenerate selected content/)
  assert.match(flow, /headerAction=/)
  const editor = read('features/desk/components/ManualQuizEditor.tsx')
  assert.match(editor.slice(editor.indexOf('<header'), editor.indexOf('</header>')), /\{headerAction\}/)
})

test('sets and quizzes: the Attached sources card shows while editing only, not during review or an attempt', () => {
  const controller = read('features/desk/components/NoteWorkspaceController.tsx')
  assert.match(controller, /onModeChange=\{setMode\}/)
  assert.equal((controller.match(/sources=\{mode==='edit'\?<WorkspaceSources/g) ?? []).length, 2)
  for (const file of ['ManualFlashcardPreview', 'ManualQuizFlow']) assert.match(read(`features/desk/components/${file}.tsx`), /onModeChange\?\.\(mode\)/, file)
})

test('regenerate: choosing and reviewing replacements both open in the full-width studio', () => {
  const panel = read('features/desk/components/RegenerationPanel.tsx')
  assert.equal((panel.match(/<Studio\b/g) ?? []).length, 2)
  // Choose: items are a selectable grid with a running count; the cost button lives in the sticky footer.
  assert.match(panel, /of 10 selected/)
  assert.match(panel, /sm:grid-cols-2/)
  assert.match(panel, /footer=\{/)
  // Review: each replacement sits beside what it replaces.
  assert.match(panel, />Before</)
  assert.match(panel, />Replacement</)
})
