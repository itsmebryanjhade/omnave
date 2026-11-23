import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')

// A bare background utility, not a hover:/focus: variant.
const paintsCanvas = /(?<![:\w-])bg-\[var\(--ux-canvas\)\]/g

test('the shell is the only thing that paints the canvas', () => {
  const shell = read('components/layout/WorkspaceShell.tsx')
  const header = read('components/Header.tsx')
  // One paint, on the outer wrapper, at every width: the whole frame is cream and the white sidebar sits on it.
  assert.equal((shell.match(paintsCanvas) ?? []).length, 1)
  assert.match(shell, /pwa-safe-root bg-\[var\(--ux-canvas\)\]/)
  assert.doesNotMatch(shell, /md:bg-\[var\(--ux-(canvas|surface)\)\]/)
  // Neither the header, nor its loading skeleton, nor the content area adds its own.
  assert.equal((header.match(paintsCanvas) ?? []).length, 0)
  assert.doesNotMatch(shell, /bg-\[var\(--ux-canvas\)\] relative z-10 flex flex-col/)
})

test('header and body use one shared container so they line up', () => {
  const container = read('components/layout/pageContainer.ts')
  assert.match(container, /export const PAGE_CONTAINER = '[^']*max-w-\[1800px\][^']*'/)
  assert.match(read('components/layout/WorkspaceShell.tsx'), /PAGE_CONTAINER/)
  assert.match(read('components/Header.tsx'), /PAGE_CONTAINER/)
  assert.doesNotMatch(read('components/Header.tsx'), /max-w-5xl md:max-w-7xl/)
  assert.doesNotMatch(read('components/layout/WorkspaceShell.tsx'), /max-w-5xl md:max-w-7xl/)
})

// Everything mounted inside the shell: no full-bleed background and no viewport-high wrapper.
const insideShell = [
  'app/desk/page.tsx',
  'app/desk/library/page.tsx',
  'app/desk/[workspaceId]/page.tsx',
  'features/desk/components/OfflineDeskRuntime.tsx',
  'features/desk/components/DeskLanding.tsx',
  'features/desk/components/DeskLandingController.tsx',
  'features/desk/storage/DeskStorageProvider.tsx',
]
for (const file of insideShell) {
  test(`${file} does not paint its own canvas`, () => {
    const source = read(file)
    assert.doesNotMatch(source, /min-h-screen/)
    assert.doesNotMatch(source, /<main[^>]*\bbg-/)
  })
}

test('the Home landing is not boxed into a centred narrow column', () => {
  for (const file of ['features/desk/components/DeskLanding.tsx', 'features/desk/components/DeskLandingController.tsx', 'features/desk/storage/DeskStorageProvider.tsx', 'features/desk/components/LocalLibraryView.tsx']) {
    const source = read(file)
    // The landing path and the local Library fill the width beside the rail.
    assert.doesNotMatch(source, /max-w-5xl/, file)
  }
})

test('the page stretches to use a wide window instead of leaving wide empty margins', () => {
  const container = read('components/layout/pageContainer.ts')
  const cap = Number(container.match(/max-w-\[(\d+)px\]/)[1])
  assert.ok(cap >= 1800, `cap is ${cap}px`)
  assert.match(container, /\bw-full\b/)
})
