import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { NEW_ITEMS, NEW_EVENT, newIntent } from '../lib/navigation/appNavigation.ts'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('the New menu offers the four ways to start, each pointing at Home with an intent', () => {
  assert.deepEqual(NEW_ITEMS.map((item) => [item.intent, item.label, item.href]), [
    ['note', 'Note', '/desk?new=note'],
    ['flashcards', 'Flashcard set', '/desk?new=flashcards'],
    ['quiz', 'Practice quiz', '/desk?new=quiz'],
    ['import', 'Import a document', '/desk?new=import'],
  ])
  assert.equal(typeof NEW_EVENT, 'string')
})

test('newIntent reads only the known intents from a query string', () => {
  assert.equal(newIntent('?new=note'), 'note')
  assert.equal(newIntent('?x=1&new=quiz'), 'quiz')
  assert.equal(newIntent('?new=delete-everything'), null)
  assert.equal(newIntent(''), null)
})

test('the menu is an accessible popup used by the sidebar and the bottom bar', () => {
  const menu = read('components/navigation/NewMenu.tsx')
  assert.match(menu, /aria-haspopup="menu"/)
  assert.match(menu, /aria-expanded=/)
  assert.match(menu, /role="menu"/)
  assert.match(menu, /role="menuitem"/)
  assert.match(menu, /Escape/)
  assert.match(menu, /ArrowDown/)
  assert.match(read('components/navigation/DesktopSidebar.tsx'), /<NewMenu/)
  assert.match(read('components/BottomNav.tsx'), /<NewMenu/)
})

test('Home starts the chosen flow from the URL or from the menu while already on Home', () => {
  const controller = read('features/desk/components/DeskLandingController.tsx')
  assert.match(controller, /newIntent\(window\.location\.search\)/)
  assert.match(controller, /addEventListener\(NEW_EVENT/)
  assert.match(controller, /replaceState/)
})
