import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const repoRoot = new URL('../', import.meta.url);

async function readComponent(relativePath) {
  return readFile(new URL(relativePath, repoRoot), 'utf8');
}

test('Desk preview page exists and is disabled in production', async () => {
  const source = await readComponent('app/desk/preview/page.tsx');
  assert.match(source, /notFound\(\)/, 'Must call notFound() in production');
  assert.match(source, /NODE_ENV === ['"]production['"]/, 'Must check for production environment');
});

test('Desk preview page mounts DeskLanding with realistic recent-workspace data', async () => {
  const source = await readComponent('app/desk/preview/page.tsx');
  assert.match(source, /DeskLanding/, 'Must mount DeskLanding');
  assert.match(source, /recent/i, 'Must supply recent workspaces');
});

test('Desk preview page mounts DeskWorkspace and all tool tabs', async () => {
  const source = await readComponent('app/desk/preview/page.tsx');
  assert.match(source, /DeskWorkspace/, 'Must mount DeskWorkspace');
  assert.match(source, /summary/i, 'Must support Summary tab');
  assert.match(source, /flashcards/i, 'Must support Flashcards tab');
  assert.match(source, /quiz/i, 'Must support Quiz tab');
  assert.match(source, /tutor/i, 'Must support Tutor tab');
});

test('Desk preview page showcases MarkdownNoteEditor across all save states', async () => {
  const source = await readComponent('app/desk/preview/page.tsx');
  assert.match(source, /MarkdownNoteEditor/, 'Must mount MarkdownNoteEditor');
  assert.match(source, /saved/);
  assert.match(source, /dirty/);
  assert.match(source, /saving/);
  assert.match(source, /offline/);
  assert.match(source, /conflict/);
  assert.match(source, /error/);
});
