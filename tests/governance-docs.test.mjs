import assert from 'node:assert/strict';
import { access, readFile } from 'node:fs/promises';
import test from 'node:test';

const repoRoot = new URL('../', import.meta.url);

async function fileExists(relativePath) {
  try {
    await access(new URL(relativePath, repoRoot));
    return true;
  } catch {
    return false;
  }
}

async function readRepoFile(relativePath) {
  return readFile(new URL(relativePath, repoRoot), 'utf8');
}

test('authoritative governance documents exist', async () => {
  assert.equal(await fileExists('AGENTS.md'), true, 'AGENTS.md should exist');
  assert.equal(await fileExists('docs/product/PRODUCT_RULES.md'), true, 'PRODUCT_RULES.md should exist');
  assert.equal(await fileExists('docs/design/DESIGN_SYSTEM.md'), true, 'DESIGN_SYSTEM.md should exist');
  assert.equal(await fileExists('docs/engineering/ENGINEERING_RULES.md'), true, 'ENGINEERING_RULES.md should exist');
});

test('AGENTS.md retains Next.js guide warning and links the three governance documents', async () => {
  const agentsContent = await readRepoFile('AGENTS.md');
  assert.match(agentsContent, /node_modules\/next\/dist\/docs\//, 'Should retain Next.js docs warning');
  assert.match(agentsContent, /docs\/product\/PRODUCT_RULES\.md/, 'Should link to PRODUCT_RULES.md');
  assert.match(agentsContent, /docs\/design\/DESIGN_SYSTEM\.md/, 'Should link to DESIGN_SYSTEM.md');
  assert.match(agentsContent, /docs\/engineering\/ENGINEERING_RULES\.md/, 'Should link to ENGINEERING_RULES.md');
});

test('PRODUCT_RULES.md establishes user-control and no-automatic-generation rules', async () => {
  const productContent = await readRepoFile('docs/product/PRODUCT_RULES.md');
  assert.match(productContent, /Nothing generates automatically/i, 'Product rules must state nothing generates automatically');
  assert.match(productContent, /docs\/superpowers\/specs\/2026-10-21-omnave-study-desk-design\.md/, 'Should reference approved spec');
});

test('DESIGN_SYSTEM.md pins one logo, responsive behavior, visible focus, and reduced motion', async () => {
  const designContent = await readRepoFile('docs/design/DESIGN_SYSTEM.md');
  // The owner replaced the logo on 2026-11-15; the rule is now "use this one mark and no other".
  assert.match(designContent, /OmnaveMark/, 'Design system must name the one logo component');
  assert.match(designContent, /Do not introduce any other logo/i, 'Design system must forbid other logos');
  assert.match(designContent, /responsive/i, 'Design system must require responsive behavior');
  assert.match(designContent, /visible focus|focus-visible/i, 'Design system must require visible focus');
  assert.match(designContent, /reduced-motion|prefers-reduced-motion/i, 'Design system must require reduced motion support');
  assert.match(designContent, /#6949a8/i, 'Design system must specify primary purple #6949a8');
  assert.match(designContent, /Poppins/i, 'Design system must specify Poppins typography');
  assert.match(designContent, /dark mode.*deferred/i, 'Design system must state that dark mode is deferred');
  assert.match(designContent, /44×44|44x44/i, 'Design system must specify 44px mobile touch target rule');
  assert.match(designContent, /docs\/superpowers\/specs\/2026-10-21-omnave-study-desk-design\.md/, 'Should reference approved spec');
});

test('ENGINEERING_RULES.md requires RLS, additive migrations, TDD, and preserving unrelated changes', async () => {
  const engContent = await readRepoFile('docs/engineering/ENGINEERING_RULES.md');
  assert.match(engContent, /row-level security|RLS/i, 'Engineering rules must require RLS');
  assert.match(engContent, /additive migration/i, 'Engineering rules must require additive migrations');
  assert.match(engContent, /TDD|test-driven/i, 'Engineering rules must require TDD');
  assert.match(engContent, /unrelated changes/i, 'Engineering rules must require preservation of unrelated changes');
  assert.match(engContent, /docs\/superpowers\/specs\/2026-10-21-omnave-study-desk-design\.md/, 'Should reference approved spec');
});

test('DESIGN_SYSTEM.md documents the landing, auth and onboarding language and how the workspace adopts it', async () => {
  const design = await readRepoFile('docs/design/DESIGN_SYSTEM.md');
  assert.match(design, /## 14\. Brand surfaces: landing, auth and onboarding/);
  for (const piece of ['Pill buttons', 'Glow and dot grid', 'Live previews', 'Floating chips', 'landing-float', 'landing-marquee', 'rounded-\[36px\]', 'useReducedMotion', 'Sample']) {
    assert.match(design, new RegExp(piece), piece);
  }
  assert.match(design, /## 15\. Bringing the workspace in line/);
  assert.match(design, /Retired/);
});
