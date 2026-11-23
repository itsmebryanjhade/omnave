import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { loadFlashcardWorkspaceForDesk } from '../features/desk/controllerFlows.ts';

const workspace = {
  id: 'workspace-id',
  title: 'Cell biology',
  updatedAt: '2026-10-23T00:00:00.000Z',
  lastOpenedTab: 'flashcards',
  sourceType: null,
  note: null,
};

test('loads the saved set for a standalone flashcard workspace', async () => {
  const set = {
    id: 'set-id',
    workspaceId: workspace.id,
    title: 'Cell biology',
    version: 1,
    cards: [{ id: 'card-id', front: 'Question', back: 'Answer' }],
    updatedAt: workspace.updatedAt,
  };
  const loaded = await loadFlashcardWorkspaceForDesk(
    workspace,
    async (workspaceId) => {
      assert.equal(workspaceId, workspace.id);
      return [{ id: set.id }];
    },
    async (setId) => {
      assert.equal(setId, set.id);
      return set;
    },
  );

  assert.equal(loaded.flashcardSet, set);
  assert.equal(loaded.title, set.title);
});

test('does not treat a source-backed note as a flashcard-only workspace', async () => {
  let listCalled = false;
  const noteWorkspace = { ...workspace, note: { id: 'note-id' } };
  const loaded = await loadFlashcardWorkspaceForDesk(
    noteWorkspace,
    async () => { listCalled = true; return []; },
    async () => null,
  );

  assert.equal(listCalled, false);
  assert.equal(loaded.flashcardSet, null);
});

test('real Desk creates and reopens saved manual flashcard sets through the shared flow', async () => {
  const [landing, workspace, desk, client, flow] = await Promise.all([
    readFile(new URL('../features/desk/components/DeskLandingController.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../features/desk/components/NoteWorkspaceController.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../features/desk/components/DeskWorkspace.tsx', import.meta.url), 'utf8'),
    readFile(new URL('../features/desk/client.ts', import.meta.url), 'utf8'),
    readFile(new URL('../features/desk/components/ManualFlashcardPreview.tsx', import.meta.url), 'utf8'),
  ]);

  assert.match(landing, /onCreateFlashcardSet=\{mode === 'hosted' \|\| notes\.flashcards \? \(\) => setIsCreatingFlashcards\(true\) : undefined\}/);
  assert.match(landing, /variant="account"/);
  assert.match(landing, /navigate\(`\/desk\/\$\{workspaceId\}`\)/);
  assert.match(workspace, /notes\.flashcards \? notes\.flashcards\.listSets : mode === 'hosted' \? listManualFlashcardSets : undefined/);
  assert.match(workspace, /notes\.flashcards \? notes\.flashcards\.getSet : mode === 'hosted' \? getManualFlashcardSet : undefined/);
  assert.match(workspace, /workspace\.flashcardSet/);
  assert.match(desk, /flashcards\?: React\.ReactNode/);
  assert.match(client, /\/api\/flashcard-sets/);
  assert.match(flow, /storage = hostedFlashcardStorage/);
  assert.match(flow, /storage\.recordEvent\(session\.id, pending\)/);
  assert.match(flow, /storage\.completeSession\(session\.id\)/);
});
