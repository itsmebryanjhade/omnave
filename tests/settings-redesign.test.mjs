import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const kit = new URL('../components/ds/dashboard.tsx', import.meta.url)

test('TableRow can also be an action: a full-width button row', () => {
  const html = renderComponent(kit, 'TableRow', { onClick() {}, children: 'Sign out' })
  assert.match(html, /<button[^>]*type="button"[^>]*>Sign out<\/button>/)
  assert.match(html, /w-full/)
  const danger = renderComponent(kit, 'TableRow', { onClick() {}, tone: 'danger', children: 'Delete' })
  assert.match(danger, /hover:bg-red-50/)
})

test('Settings is built from the kit and keeps every action it had', () => {
  const page = read('app/settings/page.tsx')
  assert.match(page, /components\/ds\/dashboard/)
  for (const piece of ['<PageHeader', '<TableCard', '<TableRow', '<IconWell']) assert.match(page, new RegExp(piece))
  assert.match(page, /title="Settings"/)
  // The same three actions, with the same safeguards.
  assert.match(page, /supabase\.auth\.signOut\(\)/)
  assert.match(page, /clearOfflineStudyData\(\)/)
  assert.match(page, /fetch\('\/api\/account', \{ method: 'DELETE' \}\)/)
  assert.match(page, /deleteConfirmation !== 'DELETE'/)
  assert.match(page, /role="dialog"[^>]*aria-modal="true"/)
  // Sections sit side by side on wide screens instead of one narrow column.
  assert.match(page, /lg:grid-cols-2/)
  assert.doesNotMatch(page, /max-w-xl/)
})

test('the shell top bar no longer repeats "Settings" with its own back button', () => {
  const header = read('components/Header.tsx')
  assert.doesNotMatch(header, /pathname === '\/settings'\) \{/)
  assert.match(header, /pathname === '\/settings'/)
})

test('settings has a back button that returns to where the user came from', () => {
  const page = readFileSync(new URL('../app/settings/page.tsx', import.meta.url), 'utf8')
  assert.match(page, /aria-label="Go back"/)
  assert.match(page, /router\.back\(\)/)
  assert.match(page, /router\.push\('\/profile'\)/)
})
