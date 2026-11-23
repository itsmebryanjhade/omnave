import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const logo = new URL('../components/brand/OmnaveLogo.tsx', import.meta.url)

test('the mark: two stacked books (purple, rose) with white pages, topped by an orange flashcard with a folded corner', () => {
  const html = renderComponent(logo, 'OmnaveMark', { size: 40 })
  assert.match(html, /<svg[^>]*width="40"[^>]*height="40"/)
  for (const colour of ['#6949a8', '#E35D7A']) assert.match(html, new RegExp(`<rect[^>]*fill="${colour}"`))
  // The top book has become a flashcard: an orange card with a pale dog-ear and two white text lines.
  assert.match(html, /<path[^>]*fill="#F59E4B"/)
  assert.match(html, /<path[^>]*fill="#FDD3A6"/)
  assert.equal((html.match(/fill="#ffffff"/g) ?? []).length, 4)
  // No pale fills: the mark has to stand out on white and on the cream canvas.
  assert.doesNotMatch(html, /#E9E2F7|#FBE3D2|#F8D9DE/)
  assert.match(html, /aria-hidden="true"/)
  const named = renderComponent(logo, 'OmnaveMark', { title: 'Omnave' })
  assert.match(named, /role="img"/)
  assert.match(named, /aria-label="Omnave"/)
})

test('the logo pairs the mark with the lower-case wordmark', () => {
  const html = renderComponent(logo, 'OmnaveLogo', {})
  assert.match(html, />omnave</)
  assert.match(html, /<svg/)
})

test('a static copy of the mark exists for places that need a file', () => {
  assert.match(read('public/omnave-mark.svg'), /fill="#FDD3A6"/)
  const svg = read('public/omnave-mark.svg')
  for (const colour of ['#6949a8', '#E35D7A', '#F59E4B']) assert.match(svg, new RegExp(`fill="${colour}"`))
})

test('the sidebar groups its links, shows labels from lg, and ends with offline status and the account', () => {
  const rail = read('components/navigation/DesktopSidebar.tsx')
  assert.match(rail, /OmnaveMark|OmnaveLogo/)
  assert.doesNotMatch(rail, /\/icon\.png/)
  assert.match(rail, /label: 'Study'/)
  assert.match(rail, /label: 'You'/)
  assert.match(rail, /hidden lg:inline|hidden lg:block/)
  assert.match(rail, /href="\/profile"/)
  assert.match(rail, /Sign in/)
  assert.match(rail, /lg:w-\[232px\]/)
})

test('from md the cream canvas fills the window and the white sidebar curves into it (no cut corners to show through)', () => {
  const shell = read('components/layout/WorkspaceShell.tsx')
  // The canvas is a plain rectangle; the whole frame behind it is the same cream, so no corner can show anything else.
  assert.doesNotMatch(shell, /md:rounded-l-\[36px\]|md:bg-\[var\(--ux-surface\)\]/)
  assert.doesNotMatch(shell, /md:my-3|md:mr-3|md:rounded-\[28px\]/)
  // The sidebar carries the curve, on its right side where it meets the canvas.
  assert.match(read('components/navigation/DesktopSidebar.tsx'), /md:rounded-r-\[36px\]/)
})

test('the phone header uses the new mark too', () => {
  const header = read('components/Header.tsx')
  assert.match(header, /OmnaveMark/)
  assert.doesNotMatch(header, /src="\/icon\.png"/)
})

test('the sidebar lists recent materials below Profile, from this device, only where labels show', () => {
  const recent = read('components/navigation/SidebarRecent.tsx')
  assert.match(recent, /openLocalNotes/)
  assert.match(recent, /listRecentWorkspaces/)
  assert.match(recent, /recentNav/)
  assert.match(recent, /"hidden [^"]*lg:flex/)
  assert.match(recent, /aria-label="Recent"/)
  assert.match(recent, /aria-current/)
  const rail = read('components/navigation/DesktopSidebar.tsx')
  assert.match(rail, /<SidebarRecent/)
  // Long lists scroll inside the sidebar; the offline card and account stay at the bottom.
  assert.match(rail, /min-h-0 flex-1 overflow-y-auto/)
})

test('from md the canvas stays put and only its content scrolls, so the curve is always visible', () => {
  const shell = read('components/layout/WorkspaceShell.tsx')
  assert.match(shell, /md:h-screen md:overflow-hidden/)
  assert.match(shell, /id="app-scroll"/)
  assert.match(shell, /md:h-screen md:overflow-y-auto/)
  assert.doesNotMatch(shell, /md:min-h-screen/)
  const restorer = read('components/TabScrollRestorer.tsx')
  assert.match(restorer, /app-scroll/)
})
