import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const repoRoot = new URL('../', import.meta.url);

async function readSource(relativePath) {
  return readFile(new URL(relativePath, repoRoot), 'utf8');
}

test('DesktopSidebar.tsx is attached to the left edge, icon-only at md and labelled from lg, with focusable tooltips', async () => {
  const code = await readSource('components/navigation/DesktopSidebar.tsx');

  assert.match(code, /APP_NAV_ITEMS/);
  assert.match(code, /NEW_ACTION/);
  assert.match(code, /getActiveAppNavKey/);

  // Attached to the edge (no floating inset), 84px wide, hidden below md
  assert.match(code, /hidden md:flex/);
  assert.match(code, /md:fixed md:inset-y-0 md:left-0/);
  assert.match(code, /md:w-\[88px\] lg:w-\[232px\]/);
  assert.doesNotMatch(code, /md:left-4|md:top-4/);

  // Icon-only: every link has an accessible name and a tooltip on hover and keyboard focus
  assert.match(code, /aria-label=\{item\.label\}/);
  assert.match(code, /role="tooltip"/);
  assert.match(code, /group-focus-visible:/);
  assert.match(code, /group-hover:/);

  // Brand, tokens, focus ring, reduced motion
  assert.match(code, /OmnaveMark/);
  assert.match(code, /var\(--ux-/);
  assert.match(code, /focus-visible:ring-2/);
  assert.match(code, /motion-reduce:/);
});

test('WorkspaceShell.tsx offsets content for the sidebar (88px at md, 232px from lg) and keeps Header, rail and bottom bar mounted', async () => {
  const code = await readSource('components/layout/WorkspaceShell.tsx');

  assert.match(code, /import DesktopSidebar from ['"].*DesktopSidebar['"]/);
  assert.match(code, /md:ml-\[88px\] lg:ml-\[232px\]/);
  assert.doesNotMatch(code, /md:pl-(?:68|72|\[84px\])/);
  assert.match(code, /<DesktopSidebar/);
  assert.match(code, /<Header/);
  assert.match(code, /<BottomNav/);

  // Cream canvas replaces the white sheet; the shell is still hidden in an active quiz
  assert.match(code, /var\(--ux-canvas\)/);
  assert.match(code, /isQuizActive/);
});

test('BottomNav.tsx is a labelled bar with a raised New button built from the shared navigation model', async () => {
  const code = await readSource('components/BottomNav.tsx');

  assert.match(code, /APP_NAV_ITEMS/);
  assert.match(code, /NEW_ACTION/);
  assert.match(code, /getActiveAppNavKey/);
  assert.doesNotMatch(code, /<NavItem[^>]*href=["']\/upload["']/);

  // Phones only, safe area, labelled items, 44px targets, focus ring, tap motion that respects reduced motion
  assert.match(code, /md:hidden/);
  assert.match(code, /env\(safe-area-inset-bottom\)/);
  assert.match(code, /min-h-\[44px\]/);
  assert.match(code, /whileTap/);
  assert.match(code, /motion-reduce:/);
  assert.match(code, /focus-visible:ring-2/);
  assert.match(code, /var\(--ux-/);
  assert.match(code, /aria-current/);
});

test('Header.tsx supports Study Desk title and action controls', async () => {
  const code = await readSource('components/Header.tsx');

  assert.match(code, /pathname === ['"]\/desk['"]|pathname\.startsWith\(['"]\/desk['"]\)/);
  assert.match(code, /Study Desk/i);
  assert.match(code, /showBell[\s\S]*?\/desk/);
  assert.match(code, /showSettings[\s\S]*?\/desk/);
});

test('Header sits on the cream canvas with dark text on every route (no purple band, no white-on-purple branches)', async () => {
  const code = await readSource('components/Header.tsx');

  assert.doesNotMatch(code, /isFlatWhiteRoute/);
  assert.doesNotMatch(code, /bg-\[#6949a8\]\/80/);
  assert.doesNotMatch(code, /text-white/);
  assert.doesNotMatch(code, /bg-white\/(15|20|25|10)/);
  assert.match(code, /var\(--ux-canvas\)/);
  assert.match(code, /var\(--ux-ink\)/);
  assert.match(code, /focus-visible:ring-\[var\(--ux-brand\)\]/);
});

test('WorkspaceShell has no purple frame or rounded white sheet', async () => {
  const code = await readSource('components/layout/WorkspaceShell.tsx');

  assert.doesNotMatch(code, /bg-\[#6949a8\]/);
  assert.doesNotMatch(code, /rounded-t-\[40px\]/);
  assert.doesNotMatch(code, /isFlatWhiteRoute/);
});

test('app/template.tsx only fades the new page in: no exit overlap, no slide, and reduced motion is respected', async () => {
  const code = await readSource('app/template.tsx');
  // An exiting copy kept on screen (AnimatePresence/popLayout) overlapped the old and new pages for ~250 ms.
  assert.doesNotMatch(code, /AnimatePresence|popLayout|exit=/);
  assert.doesNotMatch(code, /\by:\s*/);
  assert.match(code, /useReducedMotion|prefers-reduced-motion|reduceMotion/i);
});

test('app/template.tsx keys the page transition on the rendered route, not the address bar, so the offline shell mounts once', async () => {
  const code = await readSource('app/template.tsx');
  assert.match(code, /useSelectedLayoutSegments/);
  assert.match(code, /key=\{pageKey\}/);
  assert.doesNotMatch(code, /key=\{pathname\}/);
});

test('the scrolling canvas softens its top and bottom edges instead of cutting content off', async () => {
  const shell = await readSource('components/layout/WorkspaceShell.tsx');
  assert.match(shell, /canvas-edge canvas-edge-top/);
  assert.match(shell, /canvas-edge canvas-edge-bottom/);
  assert.match(shell, /pointer-events-none sticky top-0/);
  assert.match(shell, /pointer-events-none sticky bottom-0/);
  const css = await readSource('app/globals.css');
  assert.match(css, /\.canvas-edge\s*\{[^}]*backdrop-filter/);
  assert.match(css, /\.canvas-edge-top\s*\{[^}]*mask-image/);
  assert.match(css, /\.canvas-edge-bottom\s*\{[^}]*mask-image/);
});
