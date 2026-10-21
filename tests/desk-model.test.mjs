import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createDeskEditorState,
  deskEditorReducer,
} from '../features/desk/model.ts';

const initialNote = {
  id: 'note-1',
  workspaceId: 'ws-1',
  title: 'Initial Title',
  markdown: '# Initial Markdown',
  version: 1,
  updatedAt: '2026-10-21T00:00:00.000Z',
};

test('initial state is created with saved state and matching content', () => {
  const state = createDeskEditorState(initialNote);
  assert.equal(state.title, 'Initial Title');
  assert.equal(state.markdown, '# Initial Markdown');
  assert.equal(state.saveState, 'saved');
  assert.equal(state.editRevision, 0);
  assert.equal(state.lastSavedRevision, 0);
  assert.equal(state.inFlightRevision, null);
  assert.equal(state.note.version, 1);
});

test('editing title or markdown changes saved state to dirty and increments revision', () => {
  const s0 = createDeskEditorState(initialNote);

  const s1 = deskEditorReducer(s0, {
    type: 'EDIT_TITLE',
    title: 'Updated Title',
  });
  assert.equal(s1.title, 'Updated Title');
  assert.equal(s1.saveState, 'dirty');
  assert.equal(s1.editRevision, 1);

  const s2 = deskEditorReducer(s1, {
    type: 'EDIT_MARKDOWN',
    markdown: '# Updated Content',
  });
  assert.equal(s2.markdown, '# Updated Content');
  assert.equal(s2.saveState, 'dirty');
  assert.equal(s2.editRevision, 2);
});

test('save start changes dirty to saving and records in-flight revision', () => {
  const s0 = createDeskEditorState(initialNote);
  const s1 = deskEditorReducer(s0, {
    type: 'EDIT_TITLE',
    title: 'Updated Title',
  });
  assert.equal(s1.saveState, 'dirty');

  const s2 = deskEditorReducer(s1, {
    type: 'SAVE_START',
    revision: s1.editRevision,
  });
  assert.equal(s2.saveState, 'saving');
  assert.equal(s2.inFlightRevision, 1);
});

test('save response for current request updates version and becomes saved', () => {
  const s0 = createDeskEditorState(initialNote);
  const s1 = deskEditorReducer(s0, {
    type: 'EDIT_TITLE',
    title: 'New Title',
  });
  const s2 = deskEditorReducer(s1, {
    type: 'SAVE_START',
    revision: 1,
  });

  const s3 = deskEditorReducer(s2, {
    type: 'SAVE_SUCCESS',
    revision: 1,
    response: {
      version: 2,
      updatedAt: '2026-10-21T00:01:00.000Z',
    },
  });

  assert.equal(s3.saveState, 'saved');
  assert.equal(s3.note.version, 2);
  assert.equal(s3.lastSavedRevision, 1);
  assert.equal(s3.inFlightRevision, null);
  assert.equal(s3.title, 'New Title');
});

test('a stale response does not change content or version', () => {
  const s0 = createDeskEditorState(initialNote);
  const s1 = deskEditorReducer(s0, {
    type: 'EDIT_TITLE',
    title: 'First Edit',
  });
  const s2 = deskEditorReducer(s1, {
    type: 'SAVE_START',
    revision: 1,
  });
  const s3 = deskEditorReducer(s2, {
    type: 'EDIT_TITLE',
    title: 'Second Edit while saving',
  });
  // Now in flight is revision 1, but user has revision 2.
  // Suppose an old response with revision 0 arrives (stale)
  const s4 = deskEditorReducer(s3, {
    type: 'SAVE_SUCCESS',
    revision: 0,
    response: {
      version: 999,
      updatedAt: '2026-10-21T99:99:99.000Z',
    },
  });

  assert.equal(s4.title, 'Second Edit while saving');
  assert.equal(s4.note.version, 1);
  assert.equal(s4.saveState, 'saving');
});

test('edits during an in-flight save remain dirty after the in-flight save succeeds', () => {
  const s0 = createDeskEditorState(initialNote);
  const s1 = deskEditorReducer(s0, {
    type: 'EDIT_TITLE',
    title: 'First Edit',
  });
  const s2 = deskEditorReducer(s1, {
    type: 'SAVE_START',
    revision: 1,
  });
  const s3 = deskEditorReducer(s2, {
    type: 'EDIT_MARKDOWN',
    markdown: 'Newer Markdown',
  });

  assert.equal(s3.editRevision, 2);

  const s4 = deskEditorReducer(s3, {
    type: 'SAVE_SUCCESS',
    revision: 1,
    response: {
      version: 2,
      updatedAt: '2026-10-21T00:02:00.000Z',
    },
  });

  assert.equal(s4.saveState, 'dirty');
  assert.equal(s4.note.version, 2);
  assert.equal(s4.title, 'First Edit');
  assert.equal(s4.markdown, 'Newer Markdown');
});

test('offline and conflict states retain the newest title and markdown', () => {
  const s0 = createDeskEditorState(initialNote);
  const s1 = deskEditorReducer(s0, {
    type: 'EDIT_TITLE',
    title: 'Draft Title Offline',
  });
  const s2 = deskEditorReducer(s1, {
    type: 'EDIT_MARKDOWN',
    markdown: 'Draft Markdown Offline',
  });
  const s3 = deskEditorReducer(s2, {
    type: 'SAVE_START',
    revision: 2,
  });

  const offlineState = deskEditorReducer(s3, {
    type: 'SAVE_FAILURE',
    revision: 2,
    errorType: 'offline',
    message: 'Network offline',
  });

  assert.equal(offlineState.saveState, 'offline');
  assert.equal(offlineState.title, 'Draft Title Offline');
  assert.equal(offlineState.markdown, 'Draft Markdown Offline');

  const conflictState = deskEditorReducer(s3, {
    type: 'SAVE_FAILURE',
    revision: 2,
    errorType: 'conflict',
    message: 'Conflict detected',
  });

  assert.equal(conflictState.saveState, 'conflict');
  assert.equal(conflictState.title, 'Draft Title Offline');
  assert.equal(conflictState.markdown, 'Draft Markdown Offline');
});
