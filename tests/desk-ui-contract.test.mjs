import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { renderComponent } from './helpers/render-component.mjs';

const repoRoot = new URL('../', import.meta.url);

async function readComponent(relativePath) {
  return readFile(new URL(relativePath, repoRoot), 'utf8');
}

test('DeskLanding contract defines primary creation paths, supported upload formats, light-only, and 44px controls', async () => {
  const source = await readComponent('features/desk/components/DeskLanding.tsx');
  assert.match(source, /New note/i, 'Must have New note action');
  assert.match(source, /Upload material/i, 'Must have Upload material action');
  assert.match(source, /Choose from Library/i, 'Must have Choose from Library action');
  assert.match(source, /\/upload/, 'Must link to /upload');
  assert.match(source, /\/library/, 'Must link to /library');
  assert.match(source, /onUploadMaterial/, 'Must allow the main Desk to open its upload flow');
  assert.match(source, /PowerPoint/i, 'Must describe document formats beyond PDF');
  // Light-only: no dark: classes
  assert.doesNotMatch(source, /dark:/, 'Must be light-only with no dark: variants');
});

test('the local Desk renders device notes without linking to hosted import or Library', () => {
  const html = renderComponent(new URL('../features/desk/components/DeskLanding.tsx', import.meta.url), 'DeskLanding', {
    storageMode: 'local', recent: [{ id: 'local-note', title: 'Biology', updatedAt: '2026-11-13T00:00:00Z', lastOpenedTab: 'note', sourceType: 'note' }], onCreateNote() {},
  });
  assert.match(html, /Local import coming soon/);
  assert.match(html, /href="\/desk\/library"/);
  assert.match(html, /href="\/desk\/local-note"/);
  assert.doesNotMatch(html, /href="\/(?:upload|library)"|storage=hosted/);
  assert.doesNotMatch(html, />Upload material<|>New flashcard set<|>New practice quiz</);
});

test('hosted recent notes preserve the selected cloud storage path', () => {
  const html = renderComponent(new URL('../features/desk/components/DeskLanding.tsx', import.meta.url), 'DeskLanding', {
    storageMode: 'hosted', recent: [{ id: 'hosted-note', title: 'Chemistry', updatedAt: '2026-11-13T00:00:00Z', lastOpenedTab: 'note', sourceType: 'note' }], onCreateNote() {}, onUploadMaterial() {}, onCreateFlashcardSet() {}, onCreateQuiz() {},
  });
  assert.match(html, /href="\/desk\/hosted-note\?storage=hosted"/);
  assert.match(html, />Upload material</);
  assert.match(html, />New flashcard set</);
  assert.match(html, />New practice quiz</);
});

test('a local save label reports success only for a committed save state', () => {
  const file = new URL('../features/desk/components/SaveStatus.tsx', import.meta.url);
  const saved = renderComponent(file, 'SaveStatus', { saveState: 'saved', savedLabel: 'Saved on this device' });
  assert.match(saved, /Saved on this device/);
  for (const saveState of ['dirty', 'saving', 'error', 'conflict']) {
    const html = renderComponent(file, 'SaveStatus', { saveState, savedLabel: 'Saved on this device' });
    assert.doesNotMatch(html, /Saved on this device/);
  }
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
  assert.match(source, /titleLabel = ['"]Note title['"]/, 'Title input defaults to the Note title label');
  assert.match(source, /aria-label=\{titleLabel\}/, 'Must have accessible title input');
  assert.match(source, /contentLabel = ['"]Note content['"]/, 'Editor content defaults to the Note content label');
  assert.match(source, /aria-label=\{contentLabel\}/, 'Must have accessible editor content');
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

test('save-state preview uses compact status cards instead of six constrained editors', async () => {
  const previewSource = await readComponent('app/desk/preview/DeskPreviewClient.tsx');
  const editorInstances = previewSource.match(/<MarkdownNoteEditor\b/g) ?? [];

  assert.equal(editorInstances.length, 1, 'Preview should render one interactive editor only');
  assert.match(previewSource, /<SaveStatus\b/, 'Save-state gallery should render the real SaveStatus component');
  assert.doesNotMatch(previewSource, /h-\[280px\]/, 'Save-state gallery must not constrain a full editor to 280px');
  assert.match(previewSource, /xl:grid-cols-3/, 'Compact states should use a responsive three-column desktop grid');
});

test('note editor header gives the title and feedback separate responsive space', async () => {
  const editorSource = await readComponent('features/desk/components/MarkdownNoteEditor.tsx');

  // Revised 2026-11-23: the title always has its own full-width row; feedback and mode actions share the row below.
  assert.ok(editorSource.indexOf('aria-label={titleLabel}') < editorSource.indexOf('<SaveStatus'), 'Title row comes before the feedback row');
  assert.match(editorSource, /min-w-0[\s\S]*?flex-wrap/, 'Feedback and mode actions should be allowed to wrap without overlap');
});

test('the local Desk offers a real import card once an import handler exists', () => {
  const html = renderComponent(new URL('../features/desk/components/DeskLanding.tsx', import.meta.url), 'DeskLanding', {
    storageMode: 'local', recent: [], onCreateNote() {}, onUploadMaterial() {},
  });
  assert.match(html, />Import a document</);
  assert.match(html, /Nothing is uploaded/);
  assert.doesNotMatch(html, /Local import coming soon|href="\/upload"/);
});

test('flashcard drafts are only an offer until the learner asks: nothing is scanned or listed on first render', () => {
  const html = renderComponent(new URL('../features/desk/components/FlashcardDraftPanel.tsx', import.meta.url), 'FlashcardDraftPanel', {
    markdown: 'Mitochondria :: Makes ATP\nNucleus :: Stores DNA\n', noteTitle: 'Biology', flashcards: {}, navigate() {},
  });
  assert.match(html, />Make flashcards from this note</);
  assert.doesNotMatch(html, /Flashcard drafts|Mitochondria|Makes ATP|Create flashcard set/);
});
