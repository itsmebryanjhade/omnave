import assert from 'node:assert/strict';
import test from 'node:test';
import {
  NoteAutosaveController,
  DRAFT_KEY_PREFIX,
  DEFAULT_DEBOUNCE_MS,
} from '../features/desk/useNoteAutosave.ts';

function createMockStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, val) => store.set(key, String(val)),
    removeItem: (key) => store.delete(key),
    get size() {
      return store.size;
    },
  };
}

const initialNote = {
  id: 'source-100',
  workspaceId: 'ws-100',
  title: 'Original Title',
  markdown: '# Original Content',
  version: 1,
  updatedAt: '2026-10-21T00:00:00Z',
};

test('DEFAULT_DEBOUNCE_MS is 750ms and DRAFT_KEY_PREFIX is omnave:note-draft:', () => {
  assert.equal(DEFAULT_DEBOUNCE_MS, 750);
  assert.equal(DRAFT_KEY_PREFIX, 'omnave:note-draft:');
});

test('edits debounce save by 750ms', async () => {
  let saveCalls = 0;
  const storage = createMockStorage();

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 50, // use shorter debounce for fast deterministic test
    storage,
    saveNote: async (input) => {
      saveCalls++;
      return {
        id: input.sourceId,
        workspaceId: initialNote.workspaceId,
        title: input.title,
        markdown: input.markdown,
        version: input.expectedVersion + 1,
        updatedAt: '2026-10-21T00:01:00Z',
      };
    },
  });

  assert.equal(controller.getState().saveState, 'saved');

  controller.editTitle('First Edit');
  assert.equal(controller.getState().saveState, 'dirty');
  assert.equal(saveCalls, 0);

  controller.editTitle('Second Edit');
  assert.equal(saveCalls, 0);

  // Wait past debounce
  await new Promise((r) => setTimeout(r, 80));

  assert.equal(saveCalls, 1);
  assert.equal(controller.getState().saveState, 'saved');
  assert.equal(controller.getState().title, 'Second Edit');

  controller.dispose();
});

test('only one save in flight (single-flight) and edits during save queue exactly one newest save', async () => {
  let inFlight = 0;
  let maxConcurrent = 0;
  const calls = [];
  let resolveSave1;

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 20,
    storage: createMockStorage(),
    saveNote: async (input) => {
      inFlight++;
      maxConcurrent = Math.max(maxConcurrent, inFlight);
      calls.push({ ...input });
      if (calls.length === 1) {
        await new Promise((resolve) => {
          resolveSave1 = resolve;
        });
      }
      inFlight--;
      return {
        id: input.sourceId,
        workspaceId: initialNote.workspaceId,
        title: input.title,
        markdown: input.markdown,
        version: input.expectedVersion + 1,
        updatedAt: '2026-10-21T00:01:00Z',
      };
    },
  });

  // Start first save
  controller.editTitle('Edit 1');
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(calls.length, 1);
  assert.equal(controller.getState().saveState, 'saving');

  // While save 1 is in-flight, make multiple edits
  controller.editTitle('Edit 2');
  controller.editMarkdown('Markdown 2');
  controller.editTitle('Edit 3 Final');

  await new Promise((r) => setTimeout(r, 40));
  // Save 2 should NOT have started yet because save 1 is in-flight
  assert.equal(calls.length, 1);

  // Finish save 1
  resolveSave1();
  await new Promise((r) => setTimeout(r, 60));

  // Save 2 should have completed with the newest edits (Edit 3 Final)
  assert.equal(calls.length, 2);
  assert.equal(maxConcurrent, 1, 'Only one save must ever be in-flight concurrently');
  assert.equal(calls[1].title, 'Edit 3 Final');
  assert.equal(calls[1].markdown, 'Markdown 2');
  assert.equal(calls[1].expectedVersion, 2);
  assert.equal(controller.getState().saveState, 'saved');

  controller.dispose();
});

test('stale responses cannot replace current content', async () => {
  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 10,
    storage: createMockStorage(),
    saveNote: async (input) => ({
      id: input.sourceId,
      workspaceId: initialNote.workspaceId,
      title: input.title,
      markdown: input.markdown,
      version: 2,
      updatedAt: '2026-10-21T00:01:00Z',
    }),
  });

  controller.editTitle('Newest Title');
  assert.equal(controller.getState().title, 'Newest Title');

  // Simulate an out-of-order stale response arriving for revision -1
  controller.handleSaveSuccess(-1, { version: 99, updatedAt: 'old' });
  assert.equal(controller.getState().title, 'Newest Title');
  assert.equal(controller.getState().note.version, 1);

  controller.dispose();
});

test('network failure stores the newest local draft and sets state to offline', async () => {
  const storage = createMockStorage();
  const draftKey = `${DRAFT_KEY_PREFIX}${initialNote.id}`;

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 10,
    storage,
    saveNote: async () => {
      const err = new Error('Failed to fetch');
      err.code = 'NETWORK_ERROR';
      throw err;
    },
  });

  controller.edit({ title: 'Offline Title', markdown: 'Offline Markdown' });
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(controller.getState().saveState, 'offline');
  assert.equal(controller.getState().title, 'Offline Title');

  // Verify draft was stored in storage
  const savedDraft = JSON.parse(storage.getItem(draftKey));
  assert.equal(savedDraft.title, 'Offline Title');
  assert.equal(savedDraft.markdown, 'Offline Markdown');

  controller.dispose();
});

test('reconnect retries once after offline state', async () => {
  let attempts = 0;
  const storage = createMockStorage();

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 10,
    storage,
    saveNote: async (input) => {
      attempts++;
      if (attempts === 1) {
        throw new Error('Network failure');
      }
      return {
        id: input.sourceId,
        workspaceId: initialNote.workspaceId,
        title: input.title,
        markdown: input.markdown,
        version: 2,
        updatedAt: '2026-10-21T00:02:00Z',
      };
    },
  });

  controller.editTitle('Retry Title');
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(attempts, 1);
  assert.equal(controller.getState().saveState, 'offline');

  // Trigger reconnect
  controller.handleOnline();
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(attempts, 2);
  assert.equal(controller.getState().saveState, 'saved');
  assert.equal(controller.getState().title, 'Retry Title');

  controller.dispose();
});

test('409 enters conflict state without deleting the local draft', async () => {
  const storage = createMockStorage();
  const draftKey = `${DRAFT_KEY_PREFIX}${initialNote.id}`;

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 10,
    storage,
    saveNote: async () => {
      const err = new Error('SOURCE_VERSION_CONFLICT');
      err.status = 409;
      err.code = 'SOURCE_VERSION_CONFLICT';
      throw err;
    },
  });

  controller.editTitle('Conflict Title');
  await new Promise((r) => setTimeout(r, 30));

  assert.equal(controller.getState().saveState, 'conflict');
  assert.equal(controller.getState().title, 'Conflict Title');

  // Draft must NOT be deleted
  assert.ok(storage.getItem(draftKey), 'Draft must be retained on conflict');

  controller.dispose();
});

test('recovers local draft on initialization when storage contains newer uncommitted draft', () => {
  const storage = createMockStorage();
  const draftKey = `${DRAFT_KEY_PREFIX}${initialNote.id}`;
  storage.setItem(
    draftKey,
    JSON.stringify({
      sourceId: initialNote.id,
      expectedVersion: initialNote.version,
      title: 'Recovered Draft Title',
      markdown: '# Recovered Draft Body',
      updatedAt: '2026-10-21T00:05:00Z',
    }),
  );

  const controller = new NoteAutosaveController({
    initialNote,
    storage,
    saveNote: async () => initialNote,
  });

  assert.equal(controller.isDraftRecovered(), true);
  assert.equal(controller.getState().title, 'Recovered Draft Title');
  assert.equal(controller.getState().markdown, '# Recovered Draft Body');
  assert.equal(controller.getState().saveState, 'dirty');

  controller.dispose();
});

test('clears storage draft after successful save when up to date', async () => {
  const storage = createMockStorage();
  const draftKey = `${DRAFT_KEY_PREFIX}${initialNote.id}`;

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 10,
    storage,
    saveNote: async (input) => ({
      id: input.sourceId,
      workspaceId: initialNote.workspaceId,
      title: input.title,
      markdown: input.markdown,
      version: 2,
      updatedAt: '2026-10-21T00:01:00Z',
    }),
  });

  controller.editTitle('Clean Title');
  assert.ok(storage.getItem(draftKey));

  await new Promise((r) => setTimeout(r, 30));

  assert.equal(controller.getState().saveState, 'saved');
  assert.equal(storage.getItem(draftKey), null, 'Draft must be removed once save succeeds and editor is up to date');

  controller.dispose();
});

test('does not autosave a recovered draft created from an older server version', async () => {
  const storage = createMockStorage();
  const draftKey = `${DRAFT_KEY_PREFIX}${initialNote.id}`;
  storage.setItem(
    draftKey,
    JSON.stringify({
      sourceId: initialNote.id,
      expectedVersion: initialNote.version - 1,
      title: 'Older local draft',
      markdown: '# Older local content',
      updatedAt: '2026-10-20T23:00:00Z',
    }),
  );
  let saveCalls = 0;

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 10,
    storage,
    saveNote: async () => {
      saveCalls++;
      return initialNote;
    },
  });

  controller.start();
  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.equal(controller.isDraftRecovered(), true);
  assert.equal(controller.getState().title, 'Older local draft');
  assert.equal(controller.getState().saveState, 'conflict');
  assert.equal(saveCalls, 0, 'A stale recovered draft must never overwrite newer server content');
  assert.ok(storage.getItem(draftKey), 'The conflicting draft must remain recoverable');

  controller.dispose();
});

test('edits made to a conflicting recovered draft stay local and do not autosave', async () => {
  const storage = createMockStorage();
  storage.setItem(
    `${DRAFT_KEY_PREFIX}${initialNote.id}`,
    JSON.stringify({
      sourceId: initialNote.id,
      expectedVersion: initialNote.version - 1,
      title: 'Older local draft',
      markdown: '# Older local content',
      updatedAt: '2026-10-20T23:00:00Z',
    }),
  );
  let saveCalls = 0;

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 10,
    storage,
    saveNote: async () => {
      saveCalls++;
      return initialNote;
    },
  });

  controller.editTitle('Edited conflicting draft');
  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.equal(controller.getState().title, 'Edited conflicting draft');
  assert.equal(controller.getState().saveState, 'conflict');
  assert.equal(saveCalls, 0);

  controller.dispose();
});

test('ignores a stored draft that belongs to a different source', () => {
  const storage = createMockStorage();
  storage.setItem(
    `${DRAFT_KEY_PREFIX}${initialNote.id}`,
    JSON.stringify({
      sourceId: 'different-source',
      expectedVersion: initialNote.version,
      title: 'Foreign draft',
      markdown: '# Foreign content',
      updatedAt: '2026-10-21T00:05:00Z',
    }),
  );

  const controller = new NoteAutosaveController({
    initialNote,
    storage,
    saveNote: async () => initialNote,
  });

  assert.equal(controller.isDraftRecovered(), false);
  assert.equal(controller.getState().title, initialNote.title);
  assert.equal(controller.getState().markdown, initialNote.markdown);

  controller.dispose();
});

test('autosaves a compatible recovered draft and clears recovery status after acknowledgement', async () => {
  const storage = createMockStorage();
  const draftKey = `${DRAFT_KEY_PREFIX}${initialNote.id}`;
  storage.setItem(
    draftKey,
    JSON.stringify({
      sourceId: initialNote.id,
      expectedVersion: initialNote.version,
      title: 'Recovered and saved',
      markdown: '# Recovered body',
      updatedAt: '2026-10-21T00:05:00Z',
    }),
  );
  let saveCalls = 0;

  const controller = new NoteAutosaveController({
    initialNote,
    debounceMs: 10,
    storage,
    saveNote: async (input) => {
      saveCalls++;
      return {
        ...initialNote,
        title: input.title,
        markdown: input.markdown,
        version: initialNote.version + 1,
        updatedAt: '2026-10-21T00:06:00Z',
      };
    },
  });

  controller.start();
  await new Promise((resolve) => setTimeout(resolve, 30));

  assert.equal(saveCalls, 1);
  assert.equal(controller.getState().saveState, 'saved');
  assert.equal(controller.isDraftRecovered(), false);
  assert.equal(storage.getItem(draftKey), null);

  controller.dispose();
});
