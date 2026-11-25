import assert from 'node:assert/strict'
import { existsSync, readFileSync } from 'node:fs'
import test from 'node:test'
import { renderComponent } from './helpers/render-component.mjs'

const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), 'utf8')
const kit = new URL('../components/ds/skeleton.tsx', import.meta.url)

test('kit: a page skeleton is one polite busy status with a spoken label; the bones are hidden from screen readers', () => {
  for (const name of ['HomeSkeleton', 'LibrarySkeleton', 'WorkspaceSkeleton', 'ProgressSkeleton', 'ProfileSkeleton', 'SettingsSkeleton', 'PageSkeleton', 'PanelSkeleton']) {
    const html = renderComponent(kit, name, {})
    assert.match(html, /role="status"[^>]*aria-busy="true"|aria-busy="true"[^>]*role="status"/, name)
    assert.match(html, /class="sr-only">[^<]*Loading/, name)
    assert.match(html, /ds-skeleton/, name)
    assert.doesNotMatch(html, /<span class="ds-skeleton[^"]*"(?![^>]*aria-hidden)/, `${name}: every bone is aria-hidden`)
  }
})

test('kit: bones pulse gently and stay still for reduced motion', () => {
  const css = read('app/globals.css')
  assert.match(css, /@keyframes ds-skeleton/)
  assert.match(css, /\.ds-skeleton \{[^}]*background/)
  assert.match(css, /prefers-reduced-motion: reduce[\s\S]*\.ds-skeleton \{ animation: none; \}/)
})

test('every workspace page shows its own skeleton while it loads', () => {
  const routes = {
    'app/desk/loading.tsx': 'HomeSkeleton',
    'app/desk/library/loading.tsx': 'LibrarySkeleton',
    'app/desk/[workspaceId]/loading.tsx': 'WorkspaceSkeleton',
    'app/progress/loading.tsx': 'ProgressSkeleton',
    'app/profile/loading.tsx': 'ProfileSkeleton',
    'app/settings/loading.tsx': 'SettingsSkeleton',
    'app/library/loading.tsx': 'LibrarySkeleton',
  }
  for (const [file, name] of Object.entries(routes)) {
    assert.ok(existsSync(new URL(`../${file}`, import.meta.url)), `${file} exists`)
    assert.match(read(file), new RegExp(`<${name}`), file)
  }
})

test('in-page loading uses skeletons instead of spinners or "Opening…" text', () => {
  const swaps = {
    'features/desk/components/DeskLandingController.tsx': [/<HomeSkeleton/, /Loading Study Desk/],
    'features/desk/components/NoteWorkspaceController.tsx': [/<WorkspaceSkeleton/, /Loading workspace\.\.\./],
    'features/desk/components/LocalLibraryView.tsx': [/<LibraryRowsSkeleton|<StatBones/, /Opening your Library/],
    'features/desk/components/ProgressView.tsx': [/<ProgressSkeleton/, /Opening your study records/],
    'features/desk/components/OfflineDeskRuntime.tsx': [/<PageSkeleton/, /Opening notes…/],
    'features/desk/components/ManualQuizFlow.tsx': [/<PanelSkeleton/, /Loading saved quiz/],
    'features/desk/components/ManualSummaryPanel.tsx': [/<PanelSkeleton/, /Opening summary/],
    'components/layout/WorkspaceShell.tsx': [/<PageSkeleton/, /animate-spin/],
    'features/desk/storage/DeskStorageProvider.tsx': [/fallback \?\? <PageSkeleton/, /Opening notes…<\/p>/],
    'app/desk/page.tsx': [/fallback=\{<HomeSkeleton \/>\}/, /^$/],
    'app/desk/library/page.tsx': [/fallback=\{<LibrarySkeleton \/>\}/, /^$/],
    'app/desk/[workspaceId]/page.tsx': [/fallback=\{<WorkspaceSkeleton \/>\}/, /^$/],
  }
  for (const [file, [uses, gone]] of Object.entries(swaps)) {
    const source = read(file)
    assert.match(source, uses, file)
    assert.doesNotMatch(source, gone, file)
  }
})
