import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { DATABASE_VERSION, STORE_SPECS, storesToCreate } from '../features/desk/storage/studyModel.ts';
import { groupDraftJobs, normalizeDraftBatch } from '../features/desk/drafts/draftBatch.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NOW = '2026-11-14T12:00:00.000Z';
const cards = (n, from = 0) => Array.from({ length: n }, (_, i) => ({ id: id(1000 + from + i), front: `Front ${from + i}`, back: `Back ${from + i}` }));
const batch = (extra = {}) => ({ jobId: id(1), batchIndex: 0, workspaceId: id(2), noteTitle: 'Cell biology', cards: cards(3), ...extra });
const refused = (extra) => assert.throws(() => normalizeDraftBatch(batch(extra), NOW), (error) => error.code === 'INVALID_DRAFT_BATCH');

test('database upgrades add draft stores without recreating existing libraries', () => {
  assert.equal(DATABASE_VERSION, 5);
  assert.deepEqual(storesToCreate(2).map((s) => s.name), ['aiDrafts','studyDrafts','regenerationDrafts']);
  assert.deepEqual(storesToCreate(3).map((s) => s.name), ['studyDrafts','regenerationDrafts']);
  assert.deepEqual(storesToCreate(4).map(s=>s.name), ['regenerationDrafts']);
  assert.deepEqual(storesToCreate(5), []);
  assert.ok(storesToCreate(1).map((s) => s.name).includes('aiDrafts'));
  assert.ok(!storesToCreate(2).some((s) => ['workspaces', 'metadata', 'flashcardSets', 'quizzes', 'summaries', 'originals'].includes(s.name)), 'nothing existing is recreated');
});

test('drafts are scoped to a library and can be found by job', () => {
  const spec = STORE_SPECS.find((s) => s.name === 'aiDrafts');
  assert.deepEqual(spec.keyPath, ['libraryId', 'id']);
  assert.equal(spec.since, 3);
  assert.ok(spec.indexes.some((i) => i.name === 'library' && i.keyPath === 'libraryId'));
  assert.deepEqual(spec.indexes.find((i) => i.name === 'job').keyPath, ['libraryId', 'jobId']);
});

test('a valid batch is stored with its own key, the time, and only the known fields', () => {
  const stored = normalizeDraftBatch({ ...batch(), libraryId: 'leak', extra: 1, cards: cards(2).map((c) => ({ ...c, source: 'ai' })) }, NOW);
  assert.deepEqual(Object.keys(stored).sort(), ['cards', 'createdAt', 'batchIndex', 'id', 'jobId', 'noteTitle', 'workspaceId'].sort());
  assert.equal(stored.id, `${id(1)}:0`);
  assert.equal(stored.createdAt, NOW);
  assert.deepEqual(stored.cards, cards(2));
});

test('a bad batch is refused: IDs, index, title, card count, card IDs and sides', () => {
  refused({ jobId: 'nope' });
  refused({ workspaceId: 'nope' });
  refused({ batchIndex: 5 });
  refused({ batchIndex: -1 });
  refused({ batchIndex: 1.5 });
  refused({ noteTitle: 'x'.repeat(256) });
  refused({ noteTitle: 5 });
  refused({ cards: [] });
  refused({ cards: cards(11) });
  refused({ cards: 'x' });
  refused({ cards: [{ id: 'nope', front: 'a', back: 'b' }] });
  refused({ cards: [{ id: id(1), front: 'a', back: 'b' }, { id: id(1), front: 'c', back: 'd' }] });
  refused({ cards: [{ id: id(1), front: '', back: 'b' }] });
  refused({ cards: [{ id: id(1), front: 'a', back: 'x'.repeat(4001) }] });
  refused({ cards: [{ id: id(1), front: 7, back: 'b' }] });
  assert.doesNotThrow(() => normalizeDraftBatch(batch({ noteTitle: 'x'.repeat(255), cards: [{ id: id(1), front: 'x'.repeat(4000), back: 'y'.repeat(4000) }] }), NOW));
});

test('jobs are grouped newest first with their cards in batch order', () => {
  const make = (jobId, batchIndex, createdAt, title, n, from) => ({ ...normalizeDraftBatch({ jobId, batchIndex, workspaceId: id(2), noteTitle: title, cards: cards(n, from) }, createdAt) });
  const jobs = groupDraftJobs([
    make(id(10), 1, '2026-11-14T10:05:00.000Z', 'Older note', 2, 20),
    make(id(11), 0, '2026-11-14T11:00:00.000Z', 'Newer note', 3, 30),
    make(id(10), 0, '2026-11-14T10:00:00.000Z', 'Older note', 4, 10),
  ]);
  assert.deepEqual(jobs.map((j) => [j.jobId, j.noteTitle, j.batches, j.cards.length]), [[id(11), 'Newer note', 1, 3], [id(10), 'Older note', 2, 6]]);
  assert.deepEqual(jobs[1].cards.map((c) => c.front), ['Front 10', 'Front 11', 'Front 12', 'Front 13', 'Front 20', 'Front 21']);
  assert.equal(jobs[1].createdAt, '2026-11-14T10:00:00.000Z');
  assert.deepEqual(groupDraftJobs([]), []);
});

test('the local drafts storage receives a batch only once, keeps edits, and discards a whole job', async () => {
  const source = await readFile(new URL('../features/desk/storage/localDrafts.ts', import.meta.url), 'utf8');
  assert.match(source, /receiveBatch/);
  assert.match(source, /\.add\(/, 'a repeated arrival must not overwrite the learner\'s edits');
  assert.match(source, /saveEdits/);
  assert.match(source, /discardJob/);
  assert.match(source, /index\('job'\)/);
  assert.doesNotMatch(source, /fetch\(|XMLHttpRequest|navigator\.sendBeacon/, 'local storage makes no network request');
  const notes = await readFile(new URL('../features/desk/storage/localNotes.ts', import.meta.url), 'utf8');
  assert.match(notes, /drafts: createLocalDrafts\(libraryId\)/);
});

test('drafts are never part of a study package', async () => {
  const exported = await readFile(new URL('../features/desk/storage/localStudy.ts', import.meta.url), 'utf8');
  const stores = exported.slice(exported.indexOf('const stores = ['), exported.indexOf(']', exported.indexOf('const stores = [')));
  assert.doesNotMatch(stores, /aiDrafts/);
});
