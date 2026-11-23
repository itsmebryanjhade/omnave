import assert from 'node:assert/strict';
import test from 'node:test';
import { createDeskStorage, deskStorageHref } from '../features/desk/storage/noteStorage.ts';
import { createNoteOnce, loadWorkspaceForDesk } from '../features/desk/controllerFlows.ts';
import { NoteAutosaveController, DRAFT_KEY_PREFIX } from '../features/desk/useNoteAutosave.ts';
import { applyLocalNoteSave } from '../features/desk/noteModel.ts';
import * as hostedNotes from '../features/desk/client.ts';

const original = {
  id: '11111111-1111-4111-8111-111111111111', title: 'Biology',
  updatedAt: '2026-11-13T00:00:00.000Z', sourceType: 'note', lastOpenedTab: 'note',
  note: {
    id: '22222222-2222-4222-8222-222222222222', workspaceId: '11111111-1111-4111-8111-111111111111',
    title: 'Biology', markdown: '# Original', version: 1, updatedAt: '2026-11-13T00:00:00.000Z',
  },
};

test('local creation uses its selected store once and never calls the hosted client', async (t) => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected hosted request'); });
  let finish, calls = 0, opens = 0;
  const routes = [];
  const notes = {
    ...hostedNotes,
    createNoteWorkspace: async () => { calls++; await new Promise(resolve => { finish = resolve; }); return original; },
    getWorkspace: async () => original,
  };
  const storage = await createDeskStorage('local', { local: async () => { opens++; return notes; }, hosted: hostedNotes }, route => routes.push(route));
  const lock = { current: false };
  const first = createNoteOnce(lock, storage.notes.createNoteWorkspace, storage.navigate);
  assert.equal(await createNoteOnce(lock, storage.notes.createNoteWorkspace, storage.navigate), false);
  finish();
  await first;
  assert.equal(calls, 1);
  assert.equal(opens, 1);
  assert.deepEqual(routes, ['/desk/11111111-1111-4111-8111-111111111111']);
  assert.equal((await loadWorkspaceForDesk(original.id, storage.notes.getWorkspace)).status, 'ready');
});

test('hosted creation keeps its explicit storage choice during navigation', async (t) => {
  t.mock.method(globalThis, 'fetch', async (url, init) => {
    assert.equal(url, '/api/workspaces');
    assert.equal(init.method, 'POST');
    return Response.json({ workspace: original }, { status: 201 });
  });
  const routes = [];
  const storage = await createDeskStorage('hosted', {
    hosted: hostedNotes,
    local: async () => { throw new Error('Hosted mode must not open a local Library'); },
  }, route => routes.push(route));
  await createNoteOnce({ current: false }, storage.notes.createNoteWorkspace, storage.navigate);
  assert.deepEqual(routes, ['/desk/11111111-1111-4111-8111-111111111111?storage=hosted']);
  assert.equal(deskStorageHref('/desk/123?tab=quiz', 'hosted'), '/desk/123?tab=quiz&storage=hosted');
  assert.equal(deskStorageHref('/desk?storage=hosted', 'local'), '/desk');
});

test('a failed local opening does not silently switch to hosted storage', async (t) => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected hosted request'); });
  await assert.rejects(createDeskStorage('local', {
    hosted: hostedNotes,
    local: async () => { throw Object.assign(new Error('Storage denied'), { code: 'LOCAL_STORAGE_UNAVAILABLE' }); },
  }, () => {}), { code: 'LOCAL_STORAGE_UNAVAILABLE' });
});

test('the existing autosave controller saves through the selected adapter and refreshes recent titles', async (t) => {
  t.mock.method(globalThis, 'fetch', () => { throw new Error('Unexpected hosted request'); });
  let persisted = structuredClone(original);
  const notes = {
    ...hostedNotes,
    saveNote: async input => { persisted = applyLocalNoteSave(persisted, input, '2026-11-13T01:00:00.000Z'); return persisted.note; },
    listRecentWorkspaces: async () => [{ id: persisted.id, title: persisted.title }],
  };
  const storage = await createDeskStorage('local', { local: async () => notes, hosted: hostedNotes }, () => {});
  const controller = new NoteAutosaveController({ initialNote: original.note, saveNote: storage.notes.saveNote, debounceMs: 10_000 });
  t.after(() => controller.dispose());
  controller.edit({ title: 'Renamed biology', markdown: '# Edited locally' });
  await controller.triggerSave();
  assert.equal(controller.getState().saveState, 'saved');
  assert.equal(controller.getState().note.version, 2);
  assert.equal((await storage.notes.listRecentWorkspaces())[0].title, 'Renamed biology');
  assert.equal(persisted.note.markdown, '# Edited locally');
});

for (const [code, status, state] of [['LOCAL_STORAGE_QUOTA_EXCEEDED', 507, 'error'], ['SOURCE_VERSION_CONFLICT', 409, 'conflict']]) {
  test(`${code} preserves the newest visible edit and recovery draft without reporting saved`, async (t) => {
    let fail;
    const drafts = new Map();
    const states = [];
    const storage = await createDeskStorage('local', {
      hosted: hostedNotes,
      local: async () => ({ ...hostedNotes, saveNote: () => new Promise((_, reject) => { fail = reject; }) }),
    }, () => {});
    const controller = new NoteAutosaveController({
      initialNote: original.note, saveNote: storage.notes.saveNote, debounceMs: 10_000,
      storage: { getItem: key => drafts.get(key) ?? null, setItem: (key, value) => drafts.set(key, value), removeItem: key => drafts.delete(key) },
      onStateChange: value => states.push(value.saveState),
    });
    t.after(() => controller.dispose());
    controller.editMarkdown('First edit');
    const pending = controller.triggerSave();
    controller.editMarkdown('Newest unsaved edit');
    fail(Object.assign(new Error('Write could not commit'), { code, status }));
    await pending;
    assert.equal(controller.getState().saveState, state);
    assert.equal(controller.getState().markdown, 'Newest unsaved edit');
    assert.equal(JSON.parse(drafts.get(DRAFT_KEY_PREFIX + original.note.id)).markdown, 'Newest unsaved edit');
    assert.equal(states.includes('saved'), false);
    assert.equal(controller.getState().note.version, 1);
  });
}
