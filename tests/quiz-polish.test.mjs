import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const ATTEMPT = 'features/desk/components/ManualQuizAttempt.tsx'
const EDITOR = 'features/desk/components/ManualQuizEditor.tsx'

const quiz = {
  id: 'quiz-1', title: 'Cell biology',
  questions: [
    { id: 'q1', type: 'multiple-choice', prompt: 'Powerhouse?', options: ['Nucleus', 'Mitochondrion'], correctAnswer: 'Mitochondrion', explanation: '', difficulty: 'easy' },
    { id: 'q2', type: 'true-false', prompt: 'Cells have membranes.', options: ['true', 'false'], correctAnswer: 'true', explanation: '', difficulty: 'moderate' },
  ],
}

test('the quiz attempt shows a progress bar and lettered choices', () => {
  const html = renderComponent(new URL(`../${ATTEMPT}`, import.meta.url), 'ManualQuizAttempt', { quiz, onEdit: () => {} })
  assert.match(html, /role="progressbar"[^>]*aria-valuenow="1"[^>]*aria-valuemax="2"|aria-valuemax="2"[^>]*aria-valuenow="1"/)
  assert.match(html, /aria-label="Quiz progress"/)
  assert.match(html, />A<\/span>[\s\S]*>B<\/span>/)
  assert.match(html, /Edit quiz/)
})

test('quiz screens use the design system: quiz tint, rounded-3xl cards, pill buttons', () => {
  for (const file of [ATTEMPT, EDITOR]) {
    const source = read(file)
    assert.match(source, /--ux-quiz-bg/, file)
    assert.match(source, /rounded-3xl/, file)
    assert.match(source, /rounded-full/, file)
    assert.doesNotMatch(source, /rounded-lg bg-\[var\(--ux-brand\)\]/, `${file}: square primary button`)
  }
  assert.match(read(ATTEMPT), /percent/)
})

test('the editor keeps its actions in reach and shows attempts in its header', () => {
  const editor = read(EDITOR)
  assert.match(editor, /sticky bottom-/)
  assert.match(editor, /attemptCount\?: number \| null/)
  assert.match(read('features/desk/components/ManualQuizFlow.tsx'), /attemptCount=\{attemptCount\}/)
})

test('quiz screens fill the canvas and use the workspace header for going back', () => {
  for (const file of [ATTEMPT, EDITOR, 'features/desk/components/ManualQuizFlow.tsx']) {
    assert.doesNotMatch(read(file), /max-w-(?:3xl|5xl)/, `${file} is capped`)
  }
  const controller = read('features/desk/components/NoteWorkspaceController.tsx')
  assert.doesNotMatch(controller, /Return to note/)
  const quizInner = controller.slice(controller.indexOf('function QuizWorkspaceInner'))
  assert.doesNotMatch(quizInner.slice(0, quizInner.indexOf('\n}\n') + 1 || 800), /showBackLink=\{false\}|onBack=\{\(\) => navigate\('\/desk'\)\}/)
})
