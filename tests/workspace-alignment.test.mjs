// Workspace alignment with the landing look (docs/design/DESIGN_SYSTEM.md sections 14 and 15).
// Written before the redesign on purpose: these fail until each piece is aligned, one step at a time.
import assert from 'node:assert/strict'
import { readFileSync, readdirSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'

const kit = new URL('../components/ds/dashboard.tsx', import.meta.url)
const render = (name, props) => renderComponent(kit, name, props)
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

test('kit: shared pill buttons replace per-file button styles', async () => {
  const ds = await import('../components/ds/buttons.ts')
  for (const name of ['PILL_PRIMARY', 'PILL_SECONDARY', 'PILL_GHOST']) {
    assert.match(ds[name], /rounded-full/, name)
    assert.match(ds[name], /min-h-\[44px\]/, name)
    assert.match(ds[name], /focus-visible:ring-2/, name)
  }
  assert.match(ds.PILL_PRIMARY, /bg-\[var\(--ux-brand\)\]/)
  assert.match(ds.PILL_SECONDARY, /border-\[var\(--ux-border\)\]/)
})

test('kit: page header uses the brand eyebrow and balanced titles', () => {
  const html = render('PageHeader', { eyebrow: 'On this device', title: 'Progress' })
  assert.match(html, /<p[^>]*text-\[var\(--ux-brand\)\][^>]*font-semibold[^>]*>On this device<\/p>|<p[^>]*font-semibold[^>]*text-\[var\(--ux-brand\)\][^>]*>On this device<\/p>/)
  assert.match(html, /<h1[^>]*text-balance[^>]*>Progress<\/h1>/)
})

test('kit: quick-action tiles use the 24 px card shape', () => {
  const html = render('ActionTile', { tone: 'notes', icon: 'I', label: 'New note', onClick() {} })
  assert.match(html, /rounded-3xl/)
  assert.doesNotMatch(html, /rounded-\[18px\]/)
})

test('kit: the active filter chip is a soft lavender pill, not solid black', () => {
  const html = render('FilterChips', { label: 'Filter', options: [{ key: 'all', label: 'All' }, { key: 'notes', label: 'Notes' }], value: 'all', onChange() {} })
  const active = html.match(/<button[^>]*aria-pressed="true"[^>]*>/)?.[0] ?? ''
  assert.match(active, /bg-\[var\(--ux-notes-bg\)\]/)
  assert.doesNotMatch(active, /bg-\[var\(--ux-ink\)\]/)
})

test('kit: an example preview for empty states, labelled as an example', () => {
  const html = render('EmptyPreview', { title: 'No cards yet', text: 'Make a set to start reviewing.', action: 'ACTION', children: 'GHOST' })
  assert.match(html, /Example/)
  assert.match(html, /aria-hidden="true"[^>]*>[\s\S]*GHOST/)
  assert.match(html, /No cards yet/)
  assert.match(html, /ACTION/)
})

test('workspace: no square buttons left (rounded-lg, rounded-xl or 14 px on button styles)', () => {
  const dir = new URL('../features/desk/components/', import.meta.url)
  const offenders = []
  for (const file of readdirSync(dir).filter((f) => f.endsWith('.tsx'))) {
    const source = read(`features/desk/components/${file}`)
    // Named button style constants and <button>/<Link> class strings.
    for (const match of source.matchAll(/(?:const (?:button|primary|secondary|PRIMARY|SECONDARY)\b[^\n]*|<(?:button|Link)\b[^>]*)/g)) {
      if (/rounded-(?:lg|xl|\[14px\])/.test(match[0])) offenders.push(file)
    }
  }
  assert.deepEqual([...new Set(offenders)], [])
})

test('workspace: the attached-sources card is a compact row, not three lines of small print', () => {
  const sources = read('features/desk/components/WorkspaceSources.tsx')
  // One header row: an icon, the title, one line of help, and the button. No stacked help and status lines.
  assert.match(sources, /<IconWell/)
  assert.doesNotMatch(sources, /This saves text copies for reference; it does not generate study material\./)
  assert.doesNotMatch(sources, /No sources attached\. Manual notes, cards and quizzes work on their own\./)
  assert.doesNotMatch(sources, /className="mb-5 /)
})

const landingUrl = new URL('../features/desk/components/DeskLanding.tsx', import.meta.url)

test('home: every button is a shared pill; no squared or solid-black buttons', () => {
  for (const file of ['features/desk/components/DeskLanding.tsx', 'features/desk/components/HomeStats.tsx']) {
    const source = read(file)
    assert.match(source, /from '@\/components\/ds\/buttons'/, file)
    assert.doesNotMatch(source, /rounded-\[14px\]/, file)
    assert.doesNotMatch(source, /bg-\[var\(--ux-ink\)\] px-4 text-sm font-semibold text-white/, file)
  }
})

test('home: an empty Recent list shows an example preview with one action', () => {
  const html = renderComponent(landingUrl, 'DeskLanding', { storageMode: 'local', recent: [], onCreateNote() {} })
  assert.match(html, /Example/)
  assert.match(html, /No recent workspaces yet/)
  assert.match(html, /aria-hidden="true"[^>]*>[\s\S]*Cell structure/)
})

test('home: a faint dot grid and glow sit behind the header only, decorative', () => {
  const source = read('features/desk/components/DeskLanding.tsx')
  assert.match(source, /aria-hidden="true"[^>]*radial-gradient\(var\(--ux-border\)/)
  assert.match(source, /pointer-events-none absolute[^"]*-z-10/)
})

test('home: cards rise in once, gently, and stay still for reduced motion', () => {
  assert.match(read('features/desk/components/DeskLanding.tsx'), /ds-rise/)
  const css = read('app/globals.css')
  assert.match(css, /@keyframes ds-rise/)
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.ds-rise \{ animation: none; \}/)
})

const LIBRARY_FILES = ['LocalLibraryView', 'PortableImportPanel', 'PortableExportControls', 'AccountTransferPanel', 'TransferInboxPanel', 'TransferSendPanel']
  .map((name) => `features/desk/components/${name}.tsx`)

test('library: every button is a shared pill, including the backup and transfer panels', () => {
  for (const file of LIBRARY_FILES) {
    const source = read(file)
    assert.match(source, /from '@\/components\/ds\/buttons'/, file)
    assert.doesNotMatch(source, /rounded-\[14px\]|rounded-lg border border-\[var\(--ux-border\)\] bg-\[var\(--ux-surface\)\] px-4/, file)
  }
})

test('library: an empty Library shows an example preview; a search with no results stays plain', () => {
  const view = read('features/desk/components/LocalLibraryView.tsx')
  assert.match(view, /<EmptyPreview/)
  assert.match(view, /title="Your Library is empty"/)
  assert.match(view, /No results found/)
})

test('library: "Back up or move" is two matching halves, not a box beside a loose button', () => {
  const view = read('features/desk/components/LocalLibraryView.tsx')
  assert.match(view, /Import a package/)
  assert.match(view, /Move between devices/)
  // The import panel no longer draws its own box inside the card.
  assert.doesNotMatch(read('features/desk/components/PortableImportPanel.tsx'), /aria-label="Import a study package" className="[^"]*rounded-xl border/)
})

test('library: sections rise in once like Home', () => {
  assert.match(read('features/desk/components/LocalLibraryView.tsx'), /ds-rise/)
})

const NOTE_FILES = ['DeskWorkspace', 'NoteStudyTools', 'NoteBackupControls', 'FlashcardDraftPanel', 'CloudDraftSection', 'NoteWorkspaceController', 'SaveStatus', 'WorkspaceSources', 'SourceArtifacts']
  .map((name) => `features/desk/components/${name}.tsx`)

test('note: every button in the note workspace is a shared pill, and none is solid black', () => {
  for (const file of NOTE_FILES) {
    const source = read(file)
    assert.match(source, /from '@\/components\/ds\/buttons'/, file)
    for (const match of source.matchAll(/(?:const (?:button|primary|secondary|OPEN)\b[^\n]*|<(?:button|Link)\b[^>]*)/g)) {
      assert.doesNotMatch(match[0], /rounded-(?:lg|xl|md|\[14px\])/, `${file}: ${match[0].slice(0, 80)}`)
      assert.doesNotMatch(match[0], /bg-\[var\(--ux-ink\)\]/, `${file}: ${match[0].slice(0, 80)}`)
    }
  }
})

test('note: the title gets its own full-width row; formatting, save status and Edit/Preview share the next', () => {
  const editor = read('features/desk/components/MarkdownNoteEditor.tsx')
  assert.doesNotMatch(editor, /lg:grid-cols-\[minmax\(0,1fr\)_auto\]/)
  assert.ok(editor.indexOf('role="toolbar"') < editor.indexOf('<SaveStatus'), 'toolbar comes first in the second row')
})

test('note: the empty Flashcards tab shows an example preview', () => {
  assert.match(read('features/desk/components/SourceArtifacts.tsx'), /<EmptyPreview/)
})

test('progress: pill buttons, an example chart when empty, and the same rise-in as Home', () => {
  const view = read('features/desk/components/ProgressView.tsx')
  assert.match(view, /from '@\/components\/ds\/buttons'/)
  assert.doesNotMatch(view, /rounded-\[14px\]/)
  assert.match(view, /<EmptyPreview/)
  assert.match(view, /ds-rise/)
})

test('progress: the 7-day chart labels each day that has activity with its count', () => {
  assert.match(read('features/desk/components/ProgressView.tsx'), /days <= 7 && bar\.total > 0/)
})
