import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const repoRoot = new URL('../', import.meta.url);

async function readComponent(relativePath) {
  return readFile(new URL(relativePath, repoRoot), 'utf8');
}

test('DeskLanding contract defines primary creation paths, PDF-only upload, light-only, and 44px controls', async () => {
  const source = await readComponent('features/desk/components/DeskLanding.tsx');
  assert.match(source, /New note/i, 'Must have New note action');
  assert.match(source, /Upload material/i, 'Must have Upload material action');
  assert.match(source, /Choose from Library/i, 'Must have Choose from Library action');
  assert.match(source, /\/upload/, 'Must link to /upload');
  assert.match(source, /\/library/, 'Must link to /library');
  // Copy check: PDF only, no slides
  assert.match(source, /PDF/i, 'Must state PDF support');
  assert.doesNotMatch(source, /slides/i, 'Must NOT claim slides support before AnyDoc');
  // Light-only: no dark: classes
  assert.doesNotMatch(source, /dark:/, 'Must be light-only with no dark: variants');
});

test('DeskWorkspace contract includes all five workspace tabs, honest empty states, light-only, and 44px touch targets', async () => {
  const source = await readComponent('features/desk/components/DeskWorkspace.tsx');
  // Must support all five WorkspaceTab values: note, summary, flashcards, quiz, tutor
  assert.match(source, /['"]note['"]/);
  assert.match(source, /['"]summary['"]/);
  assert.match(source, /['"]flashcards['"]/);
  assert.match(source, /['"]quiz['"]/);
  assert.match(source, /['"]tutor['"]/);
  // Must render honest not-created-yet states without calling AI
  assert.match(source, /Not created yet/i);
  // 44px touch targets on tabs and back button
  assert.match(source, /min-h-\[44px\]/, 'Must enforce at least 44px touch targets');
  // Light-only: no dark: classes
  assert.doesNotMatch(source, /dark:/, 'Must be light-only with no dark: variants');
});

test('MarkdownNoteEditor contract provides accessible title, toolbar, MarkdownRenderer, light-only, and 44px controls', async () => {
  const source = await readComponent('features/desk/components/MarkdownNoteEditor.tsx');
  assert.match(source, /SaveStatus/, 'Must include SaveStatus component');
  assert.match(source, /MarkdownRenderer/, 'Must reuse MarkdownRenderer for preview');
  assert.match(source, /aria-label=["']Note title["']|aria-label=["']Note Title["']/i, 'Must have accessible title input');
  assert.match(source, /aria-label=["']Note content["']|aria-label=["']Note markdown["']/i, 'Must have accessible editor content');
  // Toolbar commands
  assert.match(source, /Bold/i);
  assert.match(source, /Italic/i);
  assert.match(source, /Heading/i);
  assert.match(source, /Code/i);
  // 44px touch targets
  assert.match(source, /min-h-\[44px\]/, 'Must enforce at least 44px touch targets');
  // Light-only: no dark: classes
  assert.doesNotMatch(source, /dark:/, 'Must be light-only with no dark: variants');
});

test('SaveStatus handles all six SaveState states with accessible feedback, light-only, and 44px retry', async () => {
  const source = await readComponent('features/desk/components/SaveStatus.tsx');
  assert.match(source, /saved/);
  assert.match(source, /dirty/);
  assert.match(source, /saving/);
  assert.match(source, /offline/);
  assert.match(source, /conflict/);
  assert.match(source, /error/);
  assert.match(source, /aria-live=["']polite["']|role=["']status["']/, 'Must announce save state politely');
  assert.match(source, /min-h-\[44px\]/, 'Retry button must have at least 44px touch target');
  // Light-only: no dark: classes
  assert.doesNotMatch(source, /dark:/, 'Must be light-only with no dark: variants');
});

test('Desk components are reduced-motion safe for all spatial hover transforms', async () => {
  const landingSource = await readComponent('features/desk/components/DeskLanding.tsx');
  // Check that scale-105 is accompanied by motion-reduce:transform-none
  assert.match(landingSource, /motion-reduce:transform-none/, 'Scale and translation must be suppressed under reduced motion');
  // Check that translation has motion-reduce:transform-none
  assert.match(landingSource, /-translate-x-1[\s\S]*?motion-reduce:transform-none/, 'Plus icon translation must be suppressed under reduced motion');
  // Check that spinners have motion-reduce:animate-none
  assert.match(landingSource, /animate-spin[\s\S]*?motion-reduce:animate-none/, 'Spinners must disable rotation under reduced motion');

  const statusSource = await readComponent('features/desk/components/SaveStatus.tsx');
  assert.match(statusSource, /animate-spin[\s\S]*?motion-reduce:animate-none/, 'SaveStatus spinner must disable rotation under reduced motion');
});
