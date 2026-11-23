import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'
import { describeOfflineStatus, librarySearchHref, readLibraryQuery } from '../lib/topBarTools.ts'

test('ready shell: online and offline both say what is true', () => {
  assert.deepEqual(describeOfflineStatus({ online: true, shell: 'ready' }), { label: 'Works offline', tone: 'ready' })
  assert.deepEqual(describeOfflineStatus({ online: false, shell: 'ready' }), { label: 'Offline, saved on this device', tone: 'ready' })
})

test('preparing is shown as progress, not as ready', () => {
  assert.deepEqual(describeOfflineStatus({ online: true, shell: 'preparing' }), { label: 'Getting ready for offline', tone: 'neutral' })
})

test('failed or unsupported never claims offline support', () => {
  for (const shell of ['failed', 'unsupported']) {
    assert.deepEqual(describeOfflineStatus({ online: true, shell }), { label: 'Needs internet', tone: 'neutral' })
  }
})

test('offline without a ready shell says so plainly', () => {
  for (const shell of ['preparing', 'failed', 'unsupported']) {
    assert.deepEqual(describeOfflineStatus({ online: false, shell }), { label: 'You are offline', tone: 'warn' })
  }
})

test('search href is the local Library with a trimmed, encoded query', () => {
  assert.equal(librarySearchHref('  cell biology '), '/desk/library?q=cell%20biology')
  assert.equal(librarySearchHref('a&b=c'), '/desk/library?q=a%26b%3Dc')
  assert.equal(librarySearchHref('   '), '/desk/library')
})

test('readLibraryQuery reads q and ignores everything else', () => {
  assert.equal(readLibraryQuery('?q=cell%20biology'), 'cell biology')
  assert.equal(readLibraryQuery('?x=1'), '')
  assert.equal(readLibraryQuery(''), '')
})

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('Header mounts the top bar tools only on md and up, on the routes that show the bell', () => {
  const header = read('components/Header.tsx')
  assert.match(header, /import TopBarTools[, ]/)
  // Home carries the search in its own header slot, so only the phone search button and the status pill sit on the right there.
  assert.match(header, /showBell && \(onHomeBar \? <HomeTools \/> : <TopBarTools \/>\)/)
  const tools = read('components/TopBarTools.tsx')
  assert.match(tools, /hidden md:flex/)
  assert.match(tools, /useOfflineShellStatus/)
  assert.match(tools, /useNetworkStatus/)
  assert.match(tools, /role="status"/)
  assert.match(tools, /aria-label="Search your Library"/)
  assert.match(tools, /var\(--ux-/)
})

test('local Library reads the q parameter once on load', () => {
  const view = read('features/desk/components/LocalLibraryView.tsx')
  assert.match(view, /readLibraryQuery/)
})

test('U5b.6: the rail footer carries the same real offline status and an avatar that opens Profile', () => {
  const rail = read('components/navigation/DesktopSidebar.tsx')
  assert.match(rail, /describeOfflineStatus/)
  assert.match(rail, /useOfflineShellStatus/)
  assert.match(rail, /useNetworkStatus/)
  assert.match(rail, /role="status"/)
  assert.match(rail, /aria-label=\{status\.label\}/)
  assert.match(rail, /aria-label="Your account"/)
  assert.match(rail, /href="\/profile"/)
  assert.match(rail, /useUserContext/)
  assert.match(rail, /var\(--ux-summary-bg\)|var\(--ux-cards-bg\)/)
})

test('the offline status starts the same on the server and the client, so the rail footer hydrates cleanly', () => {
  const provider = read('components/PWAProvider.tsx')
  // Node defines `navigator`, so reading it while rendering gives the server a different answer from the browser.
  assert.doesNotMatch(provider, /useState<OfflineShellStatus>\(\s*typeof navigator/)
  assert.match(provider, /useState<OfflineShellStatus>\("preparing"\)/)
  assert.match(provider, /report\("unsupported"\)/)
})
