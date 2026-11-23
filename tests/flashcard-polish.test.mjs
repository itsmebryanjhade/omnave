import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import ts from 'typescript'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const FLOW = 'features/desk/components/ManualFlashcardPreview.tsx'

test('flashcards fill the canvas and use the design system', () => {
  const flow = read(FLOW)
  assert.doesNotMatch(flow, /max-w-(?:4xl|5xl)/)
  assert.match(flow, /--ux-cards-bg/)
  assert.match(flow, /rounded-3xl/)
  assert.doesNotMatch(flow, /rounded-(?:xl|lg) bg-\[var\(--ux-brand\)\]/, 'square primary button')
  assert.match(flow, /sticky bottom-/)
})

test('the finished review shows how each card was rated', () => {
  assert.match(read(FLOW), /aria-label="Rating breakdown"/)
})

test('inside a workspace the header back button is the only way back', () => {
  assert.match(read(FLOW), /onBack\?: \(\) => void/)
  const controller = read('features/desk/components/NoteWorkspaceController.tsx')
  const inner = controller.slice(controller.indexOf('function FlashcardWorkspaceInner'), controller.indexOf('function QuizWorkspaceInner'))
  assert.doesNotMatch(inner, /showBackLink=\{false\}/)
  const ast=ts.createSourceFile('workspace.tsx',inner,ts.ScriptTarget.Latest,true,ts.ScriptKind.TSX)
  let checked=false
  function visit(node) {
    if(ts.isJsxSelfClosingElement(node)&&node.tagName.getText(ast)==='ManualFlashcardFlow') {
      assert.ok(!node.attributes.properties.some(prop=>ts.isJsxAttribute(prop)&&prop.name.getText(ast)==='onBack'))
      checked=true
    }
    ts.forEachChild(node,visit)
  }
  visit(ast);assert.ok(checked,'the workspace renders the flashcard editor')
})
