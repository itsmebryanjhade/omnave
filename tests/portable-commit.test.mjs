import assert from 'node:assert/strict';
import test from 'node:test';
import { importPackage } from '../features/desk/portable/importPackage.ts';
import { planImport } from '../features/desk/portable/importPlan.ts';
import { parsePackage } from '../features/desk/portable/parsePackage.ts';
import { LocalNoteError } from '../features/desk/noteModel.ts';
import { id, makePackage } from './fixtures/portable/packages.mjs';

const NOW = '2026-11-14T09:00:00.000Z';
const counter = () => { let n = 0; return () => id(90000 + ++n); };
const parsed = () => makePackage().then(parsePackage);

// An in-memory stand-in for the Library with the same contract as the IndexedDB store: `write` is all or nothing and
// refuses with LOCAL_CONFLICT when an ID or retry key is already taken.
function memoryStore({ failOn = () => false, beforeWrite = () => {} } = {}) {
  const db = { workspaces: [], flashcardSets: [], quizzes: [], summaries: [], originals: [], flashcardSessions: [], flashcardEvents: [], quizAttempts: [] };
  const writes = [];
  return {
    db, writes,
    async snapshot() { return structuredClone(db); },
    async write({ workspace, history }) {
      beforeWrite(db, writes.length);
      writes.push({ workspace, history });
      if (workspace && failOn(workspace)) throw new LocalNoteError('LOCAL_STORAGE_QUOTA_EXCEEDED', 'Device storage is full.');
      const taken = (rows, row) => rows.some((r) => r.id === row.id);
      const rows = workspace ? [[db.workspaces, workspace], ...workspace.flashcardSets.map((r) => [db.flashcardSets, r]), ...workspace.quizzes.map((r) => [db.quizzes, r]), ...workspace.summaries.map((r) => [db.summaries, r]), ...workspace.originals.map((r) => [db.originals, r])] : [];
      const hist = [...history.flashcardSessions.map((r) => [db.flashcardSessions, r]), ...history.flashcardEvents.map((r) => [db.flashcardEvents, r]), ...history.quizAttempts.map((r) => [db.quizAttempts, r])];
      const keyTaken = (list, row) => list.some((r) => r.idempotencyKey === row.idempotencyKey);
      if ([...rows, ...hist].some(([list, row]) => taken(list, row)) || history.flashcardEvents.some((r) => keyTaken(db.flashcardEvents, r)) || history.quizAttempts.some((r) => keyTaken(db.quizAttempts, r))) {
        throw new LocalNoteError('LOCAL_CONFLICT', 'conflict', 409);
      }
      if (workspace) {
        const { flashcardSets, quizzes, summaries, originals, ...row } = workspace;
        db.workspaces.push(row); db.flashcardSets.push(...flashcardSets); db.quizzes.push(...quizzes); db.summaries.push(...summaries); db.originals.push(...originals);
      }
      for (const [list, row] of hist) list.push(row);
    },
  };
}
const run = async (incoming, store, options = {}) => {
  const plan = planImport(await store.snapshot(), incoming, counter(), NOW);
  return { plan, result: await importPackage(incoming, plan, store, { newId: counter(), now: NOW, ...options }) };
};

test('every workspace is written in package order with its own history, and the result says so', async () => {
  const store = memoryStore();
  const { result } = await run(await parsed(), store);
  assert.deepEqual(store.writes.map((w) => w.workspace.id), [id(10), id(12), id(15), id(16)]);
  assert.deepEqual(store.writes.map((w) => [w.history.flashcardEvents.length, w.history.quizAttempts.length]), [[0, 0], [0, 0], [2, 0], [0, 1]]);
  assert.deepEqual([result.imported, result.copies, result.unchanged, result.failed, result.cancelled, result.notStored], [4, 0, 0, null, false, []]);
  assert.equal(result.historyRecords, 4);
  assert.equal(store.db.originals.length, 1);
});

test('importing the same file again writes nothing', async () => {
  const store = memoryStore();
  const incoming = await parsed();
  await run(incoming, store);
  const before = JSON.stringify(store.db);
  const again = await run(incoming, store);
  assert.equal(store.writes.length, 4);
  assert.deepEqual([again.result.imported, again.result.unchanged], [0, 4]);
  assert.equal(JSON.stringify(store.db), before);
});

test('a workspace that is unchanged still receives history it does not have yet', async () => {
  const store = memoryStore();
  const incoming = await parsed();
  await run(incoming, store);
  store.db.flashcardEvents = store.db.flashcardEvents.slice(0, 1);
  const again = await run(incoming, store);
  assert.equal(store.writes.length, 5);
  assert.equal(store.writes[4].workspace, null);
  assert.equal(store.db.flashcardEvents.length, 2);
  assert.equal(again.result.historyRecords, 1);
});

test('a local edit makes a copy and the learner\'s own item stays as it was', async () => {
  const store = memoryStore();
  const incoming = await parsed();
  await run(incoming, store);
  store.db.workspaces[0].note = { ...store.db.workspaces[0].note, markdown: 'edited here', version: 4 };
  const { result } = await run(incoming, store);
  assert.deepEqual([result.copies, result.unchanged], [1, 3]);
  assert.equal(store.db.workspaces[0].note.markdown, 'edited here');
  assert.equal(store.db.workspaces.length, 5);
  assert.equal(store.db.workspaces[4].title, 'Biology (imported copy)');
});

test('cancelling between workspaces keeps the earlier ones complete and reports the rest', async () => {
  const store = memoryStore();
  const controller = new AbortController();
  const { result } = await run(await parsed(), store, { signal: controller.signal, onProgress: (p) => { if (p.done === 2) controller.abort(); } });
  assert.equal(store.writes.length, 2);
  assert.deepEqual([result.imported, result.cancelled, result.failed], [2, true, null]);
  assert.deepEqual(result.notStored, ['Cards', 'Quiz']);
  assert.deepEqual(store.db.workspaces.map((w) => w.id), [id(10), id(12)]);
});

test('a storage failure stops before the next workspace and names what was not stored', async () => {
  const store = memoryStore({ failOn: (w) => w.id === id(15) });
  const { result } = await run(await parsed(), store);
  assert.deepEqual(store.db.workspaces.map((w) => w.id), [id(10), id(12)]);
  assert.equal(store.writes.length, 3);
  assert.equal(result.imported, 2);
  assert.equal(result.failed.title, 'Cards');
  assert.equal(result.failed.error.code, 'LOCAL_STORAGE_QUOTA_EXCEEDED');
  assert.deepEqual(result.notStored, ['Quiz']);
  assert.equal(store.db.flashcardSets.length, 0);
});

test('an ID that appeared after the plan was made is re-planned as a copy', async () => {
  const incoming = await parsed();
  const store = memoryStore({ beforeWrite: (db, index) => { if (index === 0) db.workspaces.push({ id: id(10), title: 'Made in another tab', updatedAt: NOW, lastOpenedTab: 'note', sourceType: 'note', note: { id: id(777), workspaceId: id(10), title: 'x', markdown: 'x', version: 1, updatedAt: NOW } }); } });
  const { result } = await run(incoming, store);
  assert.deepEqual([result.imported, result.copies, result.failed], [3, 1, null]);
  assert.equal(store.db.workspaces.find((w) => w.id === id(10)).title, 'Made in another tab');
  assert.ok(store.db.workspaces.some((w) => w.title === 'Biology (imported copy)'));
});

test('progress reports each workspace as it is stored', async () => {
  const seen = [];
  await run(await parsed(), memoryStore(), { onProgress: (p) => seen.push([p.done, p.total, p.title]) });
  assert.deepEqual(seen, [[0, 4, 'Biology'], [1, 4, 'lecture'], [2, 4, 'Cards'], [3, 4, 'Quiz'], [4, 4, '']]);
});
