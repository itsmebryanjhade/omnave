import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const workspaceFile = new URL('../features/desk/components/DeskWorkspace.tsx', import.meta.url)
const toolsFile = new URL('../features/desk/components/NoteStudyTools.tsx', import.meta.url)
const note = { id: 'w1', title: 'Photosynthesis', updatedAt: '2026-11-15T00:00:00Z', lastOpenedTab: 'note', sourceType: 'note' }
const base = { workspace: note, activeTab: 'note', onTabChange() {}, aside: 'ASIDE-MARKER' }

test('the tab strip is four rounded tabs; the unbuilt Tutor tab is not offered', () => {
  const html = renderComponent(workspaceFile, 'DeskWorkspace', { ...base, children: 'NOTE-BODY' })
  for (const label of ['Note', 'Summary', 'Flashcards', 'Quiz']) assert.match(html, new RegExp(`<span>${label}</span>`))
  assert.doesNotMatch(html, /Tutor/)
  assert.match(html, /role="tablist"/)
  assert.match(html, /rounded-full/)
})

test('the header shows a breadcrumb and the title, with a round back button', () => {
  const html = renderComponent(workspaceFile, 'DeskWorkspace', { ...base, children: 'x' })
  assert.match(html, /Library · Note/)
  assert.match(html, />Photosynthesis</)
  assert.match(html, /aria-label="Back to Desk"/)
  assert.doesNotMatch(html, /Study Desk · /)
})

test('the study tools column sits beside the note on the Note tab only', () => {
  const onNote = renderComponent(workspaceFile, 'DeskWorkspace', { ...base, children: 'NOTE-BODY' })
  assert.match(onNote, /NOTE-BODY/)
  assert.match(onNote, /ASIDE-MARKER/)
  assert.match(onNote, /lg:grid-cols-\[minmax\(0,1fr\)_clamp\(320px,22vw,400px\)\]/)
  const onSummary = renderComponent(workspaceFile, 'DeskWorkspace', { ...base, activeTab: 'summary', summary: 'SUMMARY-BODY' })
  assert.match(onSummary, /SUMMARY-BODY/)
  assert.doesNotMatch(onSummary, /ASIDE-MARKER/)
})

test('the workspace no longer boxes itself into a centred narrow column', () => {
  const source = read('features/desk/components/DeskWorkspace.tsx')
  assert.doesNotMatch(source, /max-w-6xl|max-w-5xl/)
  assert.doesNotMatch(source, /bg-neutral|border-neutral/)
  assert.match(source, /var\(--ux-/)
})

const tools = { hasSummary: true, hasQuiz: true, onOpenTab() {}, onMakeFlashcards() {}, backup: 'BACKUP-STUB' }

test('study tools: flashcards, quiz, summary and backup as tinted cards that open the real tools', () => {
  const html = renderComponent(toolsFile, 'NoteStudyTools', tools)
  assert.match(html, />Study tools</)
  assert.match(html, />Flashcards</)
  // Making flashcards opens full width in the Flashcards tab; the card only holds its button.
  assert.match(html, />Make flashcards</)
  assert.match(html, />Practice quiz</)
  assert.match(html, />Open quiz</)
  assert.match(html, />Summary</)
  assert.match(html, />Open summary</)
  assert.match(html, />Back up or move</)
  assert.match(html, /BACKUP-STUB/)
  assert.match(html, /var\(--ux-cards-bg\)/)
  assert.match(html, /var\(--ux-quiz-bg\)/)
  assert.match(html, /var\(--ux-summary-bg\)/)
  assert.match(html, /var\(--ux-import-bg\)/)
})

test('study tools only offer what exists in this storage mode', () => {
  const hosted = renderComponent(toolsFile, 'NoteStudyTools', { hasQuiz: true, onOpenTab() {} })
  assert.match(hosted, />Practice quiz</)
  assert.doesNotMatch(hosted, />Make flashcards<|BACKUP-STUB|>Summary<|>Back up or move</)
  const none = renderComponent(toolsFile, 'NoteStudyTools', { onOpenTab() {} })
  assert.equal(none, '')
})

test('the note card uses the new tokens and keeps its accessible controls', () => {
  const source = read('features/desk/components/MarkdownNoteEditor.tsx')
  assert.match(source, /rounded-3xl/)
  assert.match(source, /var\(--ux-border\)/)
  assert.doesNotMatch(source, /bg-neutral-|border-neutral-/)
  for (const label of ['Heading', 'Bold', 'Italic', 'Code', 'Unordered list', 'Ordered list', 'Switch to edit mode', 'Switch to preview mode']) assert.match(source, new RegExp(label))
})

test('the controller moves the draft panel and backup into the study tools column', () => {
  const controller = read('features/desk/components/NoteWorkspaceController.tsx')
  assert.match(controller, /<NoteStudyTools/)
  assert.match(controller, /aside=\{/)
  // They are no longer stacked under the editor.
  assert.doesNotMatch(controller, /<\/>\s*\) : \(\s*<div className="flex min-h-\[260px\][\s\S]*?<MarkdownNoteEditor[\s\S]*?<FlashcardDraftPanel[^>]*\/>\}\s*\{mode === 'local' && workspace\.sourceType === 'note'/)
})

test('the shell leaves out its top bar where the workspace draws its own header', () => {
  const shell = read('components/layout/WorkspaceShell.tsx')
  assert.match(shell, /!isQuizActive && !pageProvidesHeader\(pathname\)/)
})

test('a single-tool workspace (flashcards only or quiz only) has no one-tab strip', () => {
  const single = renderComponent(workspaceFile, 'DeskWorkspace', {
    workspace: { id: 'f1', title: 'Cells', updatedAt: '2026-11-15T00:00:00Z', lastOpenedTab: 'flashcards', sourceType: null },
    activeTab: 'flashcards', onTabChange() {}, flashcards: 'FLASH-BODY', showBackLink: false,
  })
  assert.match(single, /FLASH-BODY/)
  assert.doesNotMatch(single, /role="tablist"/)
  assert.doesNotMatch(single, /role="tab"/)
  assert.match(single, /role="tabpanel"[^>]*aria-label="Flashcards"/)
  const multi = renderComponent(workspaceFile, 'DeskWorkspace', { workspace: note, activeTab: 'note', onTabChange() {}, children: 'x' })
  assert.match(multi, /role="tablist"/)
})
