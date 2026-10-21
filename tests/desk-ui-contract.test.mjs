import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const repoRoot = new URL('../', import.meta.url);

async function readComponent(relativePath) {
  return readFile(new URL(relativePath, repoRoot), 'utf8');
}

test('DeskLanding contract defines primary creation paths and recent workspaces', async () => {
  const source = await readComponent('features/desk/components/DeskLanding.tsx');
  assert.match(source, /New note/i, 'Must have New note action');
  assert.match(source, /Upload material/i, 'Must have Upload material action');
  assert.match(source, /Choose from Library/i, 'Must have Choose from Library action');
  assert.match(source, /\/upload/, 'Must link to /upload');
  assert.match(source, /\/library/, 'Must link to /library');
});

test('DeskWorkspace contract includes all five workspace tabs and honest empty states', async () => {
  const source = await readComponent('features/desk/components/DeskWorkspace.tsx');
  // Must support all five WorkspaceTab values: note, summary, flashcards, quiz, tutor
  assert.match(source, /['"]note['"]/);
  assert.match(source, /['"]summary['"]/);
  assert.match(source, /['"]flashcards['"]/);
  assert.match(source, /['"]quiz['"]/);
  assert.match(source, /['"]tutor['"]/);
  // Must render honest not-created-yet states without calling AI
  assert.match(source, /Not created yet/i);
});

test('MarkdownNoteEditor contract provides accessible title, toolbar, and SaveStatus', async () => {
  const source = await readComponent('features/desk/components/MarkdownNoteEditor.tsx');
  assert.match(source, /SaveStatus/, 'Must include SaveStatus component');
  assert.match(source, /aria-label=["']Note title["']|aria-label=["']Note Title["']/i, 'Must have accessible title input');
  assert.match(source, /aria-label=["']Note content["']|aria-label=["']Note markdown["']/i, 'Must have accessible editor content');
  // Toolbar commands
  assert.match(source, /Bold/i);
  assert.match(source, /Italic/i);
  assert.match(source, /Heading/i);
  assert.match(source, /Code/i);
});

test('SaveStatus handles all six SaveState states with accessible feedback', async () => {
  const source = await readComponent('features/desk/components/SaveStatus.tsx');
  assert.match(source, /saved/);
  assert.match(source, /dirty/);
  assert.match(source, /saving/);
  assert.match(source, /offline/);
  assert.match(source, /conflict/);
  assert.match(source, /error/);
  assert.match(source, /aria-live=["']polite["']|role=["']status["']/, 'Must announce save state politely');
});
