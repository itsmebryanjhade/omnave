import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const repoRoot = new URL('../', import.meta.url);

async function readComponent(relativePath) {
  return readFile(new URL(relativePath, repoRoot), 'utf8');
}

test('Desk preview page is a Server Component with production guard', async () => {
  const pageSource = await readComponent('app/desk/preview/page.tsx');
  // Must NOT be a Client Component
  assert.doesNotMatch(pageSource, /['"]use client['"]/, 'page.tsx must be a Server Component with no "use client"');
  // Production guard
  assert.match(pageSource, /notFound\(\)/, 'Must call notFound() in production');
  assert.match(pageSource, /NODE_ENV === ['"]production['"]/, 'Must check for production environment');
  // Mounts client component
  assert.match(pageSource, /<DeskPreviewClient\s*\/>/, 'Must delegate rendering to DeskPreviewClient');
});

test('DeskPreviewClient is a Client Component mounting DeskLanding with realistic data', async () => {
  const clientSource = await readComponent('app/desk/preview/DeskPreviewClient.tsx');
  assert.match(clientSource, /['"]use client['"]/, 'DeskPreviewClient.tsx must be a Client Component');
  assert.match(clientSource, /DeskLanding/, 'Must mount DeskLanding');
  assert.match(clientSource, /MOCK_RECENT_WORKSPACES|recent/i, 'Must supply realistic recent workspaces');
});

test('DeskPreviewClient mounts DeskWorkspace and all tool tabs', async () => {
  const clientSource = await readComponent('app/desk/preview/DeskPreviewClient.tsx');
  assert.match(clientSource, /DeskWorkspace/, 'Must mount DeskWorkspace');
  assert.match(clientSource, /['"]note['"]/i, 'Must support Note tab');
  assert.match(clientSource, /['"]summary['"]/i, 'Must support Summary tab');
  assert.match(clientSource, /['"]flashcards['"]/i, 'Must support Flashcards tab');
  assert.match(clientSource, /['"]quiz['"]/i, 'Must support Quiz tab');
  assert.match(clientSource, /['"]tutor['"]/i, 'Must support Tutor tab');
});

test('DeskPreviewClient showcases MarkdownNoteEditor across all save states', async () => {
  const clientSource = await readComponent('app/desk/preview/DeskPreviewClient.tsx');
  assert.match(clientSource, /MarkdownNoteEditor/, 'Must mount MarkdownNoteEditor');
  assert.match(clientSource, /saved/);
  assert.match(clientSource, /dirty/);
  assert.match(clientSource, /saving/);
  assert.match(clientSource, /offline/);
  assert.match(clientSource, /conflict/);
  assert.match(clientSource, /error/);
});

test('DeskPreviewClient exposes the manual flashcard mock only in its preview flow', async () => {
  const clientSource = await readComponent('app/desk/preview/DeskPreviewClient.tsx');
  const landingSource = await readComponent('features/desk/components/DeskLanding.tsx');
  const flashcardSource = await readComponent('features/desk/components/ManualFlashcardPreview.tsx');
  assert.match(clientSource, /ManualFlashcardPreview/);
  assert.match(clientSource, /onCreateFlashcardSet=/);
  assert.match(flashcardSource, /Preview only/);
  assert.match(flashcardSource, /onRetry=/);
  assert.match(flashcardSource, /Again[\s\S]*Hard[\s\S]*Good[\s\S]*Easy/);
  assert.match(flashcardSource, /min-h-\[44px\]/);
  assert.match(flashcardSource, /focus-visible:ring-2/);
  assert.match(flashcardSource, /motion-reduce:transition-none/);
  assert.match(landingSource, /onCreateFlashcardSet\?:/);
  assert.match(landingSource, /New flashcard set/);
  assert.match(landingSource, /New flashcard deck \(coming soon\)/);
});
