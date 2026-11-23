import assert from 'node:assert/strict'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'

const kit = new URL('../components/ds/dashboard.tsx', import.meta.url)
const render = (name, props) => renderComponent(kit, name, props)

test('PageHeader: eyebrow, one h1 and an actions slot on the right', () => {
  const html = render('PageHeader', { eyebrow: 'Sunday evening', title: 'Progress', actions: 'ACTIONS' })
  assert.match(html, /Sunday evening/)
  assert.match(html, /<h1[^>]*>Progress<\/h1>/)
  assert.match(html, /ACTIONS/)
})

test('Card: white bordered panel by default, a tool tint when asked, optional heading and actions', () => {
  const plain = render('Card', { children: 'BODY' })
  assert.match(plain, /rounded-3xl/)
  assert.match(plain, /border-\[var\(--ux-border\)\]/)
  assert.match(plain, /bg-\[var\(--ux-surface\)\]/)
  const tinted = render('Card', { tone: 'quiz', title: 'Quiz', actions: 'MORE', children: 'BODY' })
  assert.match(tinted, /bg-\[var\(--ux-quiz-bg\)\]/)
  assert.match(tinted, /<h2[^>]*>Quiz<\/h2>/)
  assert.match(tinted, /MORE/)
})

test('StatGrid and StatCard: labelled section, two across then four, label, value, caption and an action', () => {
  const grid = render('StatGrid', { label: 'Overview', children: 'CARDS' })
  assert.match(grid, /<section[^>]*aria-label="Overview"/)
  assert.match(grid, /grid-cols-2/)
  assert.match(grid, /xl:grid-cols-4/)
  const card = render('StatCard', { label: 'This week', icon: 'I', tone: 'summary', value: 7, caption: 'study actions', action: 'GO' })
  assert.match(card, />This week</)
  assert.match(card, />7</)
  assert.match(card, />study actions</)
  assert.match(card, /GO/)
  assert.match(card, /bg-\[var\(--ux-summary-bg\)\]/)
})

test('ActionTile: a button by default, a link when given href, tinted, at least 44 px, reduced-motion safe', () => {
  const button = render('ActionTile', { tone: 'cards', icon: 'I', label: 'New flashcard set', onClick() {} })
  assert.match(button, /<button[^>]*type="button"/)
  assert.match(button, />New flashcard set</)
  assert.match(button, /bg-\[var\(--ux-cards-bg\)\]/)
  assert.match(button, /min-h-\[64px\]/)
  assert.match(button, /motion-reduce:transform-none/)
  const link = render('ActionTile', { tone: 'import', icon: 'I', label: 'Upload material', href: '/upload' })
  assert.match(link, /<a[^>]*href="\/upload"/)
})

test('FilterChips: a labelled group of toggle buttons, one pressed', () => {
  const html = render('FilterChips', { label: 'Show by type', value: 'b', onChange() {}, options: [{ key: 'a', label: 'All' }, { key: 'b', label: 'Notes' }] })
  assert.match(html, /role="group"[^>]*aria-label="Show by type"/)
  assert.match(html, /aria-pressed="false"[^>]*>All</)
  assert.match(html, /aria-pressed="true"[^>]*>Notes</)
  assert.match(html, /min-h-\[44px\]/)
})

test('TableCard and TableRow: titled card, column headings on wide screens, rows share the card grid', () => {
  const columns = 'minmax(0,1fr)_120px'
  const html = render('TableCard', {
    label: 'Recent work', title: 'Recent', toolbar: 'CHIPS', actions: 'VIEW', columns, headings: ['Name', 'Type'], children: 'ROWS',
  })
  assert.match(html, /<section[^>]*aria-label="Recent work"/)
  assert.match(html, /<h2[^>]*>Recent<\/h2>/)
  assert.match(html, /CHIPS/)
  assert.match(html, /VIEW/)
  assert.match(html, />Name</)
  assert.match(html, />Type</)
  assert.match(html, /--table-columns:minmax\(0,1fr\) 120px/)
  const rowHtml = render('TableRow', { href: '/desk/a', children: 'CELLS' })
  assert.match(rowHtml, /<a[^>]*href="\/desk\/a"/)
  assert.match(rowHtml, /md:grid-cols-\[var\(--table-columns\)\]/)
})

test('Chip and IconWell carry the tool tints', () => {
  assert.match(render('Chip', { tone: 'notes', children: 'Note' }), /bg-\[var\(--ux-notes-bg\)\][^>]*>Note</)
  assert.match(render('IconWell', { tone: 'import', children: 'I' }), /bg-\[var\(--ux-import-bg\)\]/)
})

import { readFileSync } from 'node:fs'

test('the design system documents the kit, its page anatomy and its rules', () => {
  const doc = readFileSync(new URL('../docs/design/DESIGN_SYSTEM.md', import.meta.url), 'utf8')
  assert.match(doc, /## 13\. Dashboard kit/)
  for (const name of ['PageHeader', 'StatGrid', 'StatCard', 'ActionTile', 'FilterChips', 'TableCard', 'TableRow', 'Chip', 'IconWell']) assert.match(doc, new RegExp(name))
  assert.match(doc, /Real numbers only/)
})
