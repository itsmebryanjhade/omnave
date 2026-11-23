import assert from 'node:assert/strict';
import test from 'node:test';
import { exportPackage } from '../features/desk/portable/exportPackage.ts';
import { PACKAGE_COUNT_LIMITS, openPackage } from '../features/desk/portable/packageModel.ts';
import { MAX_MARKDOWN_LENGTH, MAX_TITLE_LENGTH } from '../features/desk/noteModel.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const LIB = id(1);
const T = '2026-11-13T10:00:00.000Z';
const NOW = '2026-11-14T09:00:00.000Z';

const noteWs = (n, title, markdown = 'body') => ({
  libraryId: LIB, id: id(n), title, updatedAt: T, lastOpenedTab: 'note', sourceType: 'note',
  note: { id: id(n + 500), workspaceId: id(n), title, markdown, version: 3, updatedAt: T },
});
const uploadWs = (n, status = 'completed') => ({
  libraryId: LIB, id: id(n), title: 'lecture', updatedAt: T, lastOpenedTab: 'note', sourceType: 'upload',
  note: { id: id(n + 500), workspaceId: id(n), title: 'lecture', markdown: status === 'completed' ? '# Cells' : '', version: 2, updatedAt: T, conversionStatus: status, conversionErrorCode: null, conversionMessage: null, originalFileName: 'lecture.docx' },
});
const flashWs = (n) => ({ libraryId: LIB, id: id(n), title: 'Cards', updatedAt: T, lastOpenedTab: 'flashcards', sourceType: null, note: null });
const quizWs = (n) => ({ libraryId: LIB, id: id(n), title: 'Quiz', updatedAt: T, lastOpenedTab: 'quiz', sourceType: null, note: null });

const source = () => ({
  libraryId: LIB,
  workspaces: [noteWs(10, 'Biology'), noteWs(11, 'Chemistry'), uploadWs(12), uploadWs(13, 'processing'), uploadWs(14, 'failed'), flashWs(15), quizWs(16), flashWs(17)],
  flashcardSets: [
    { libraryId: LIB, id: id(150), workspaceId: id(15), title: 'Cards', version: 2, cards: [{ id: id(1500), front: 'f', back: 'b', extra: 'x' }], updatedAt: T },
    { libraryId: LIB, id: id(170), workspaceId: id(17), title: 'Other cards', version: 1, cards: [{ id: id(1700), front: 'f2', back: 'b2' }], updatedAt: T },
  ],
  flashcardSessions: [
    { libraryId: LIB, id: id(1510), setId: id(150), startedAt: T, completedAt: T },
    { libraryId: LIB, id: id(1710), setId: id(170), startedAt: T, completedAt: null },
  ],
  flashcardEvents: [
    { libraryId: LIB, id: id(1520), sessionId: id(1510), setId: id(150), cardId: id(1500), idempotencyKey: id(1530), rating: 'good', frontSnapshot: 'f', backSnapshot: 'b', createdAt: T },
    { libraryId: LIB, id: id(1720), sessionId: id(1710), setId: id(170), cardId: id(1700), idempotencyKey: id(1730), rating: 'easy', frontSnapshot: 'f2', backSnapshot: 'b2', createdAt: T },
  ],
  quizzes: [{ libraryId: LIB, id: id(160), workspaceId: id(16), title: 'Quiz', version: 4, questions: [{ id: id(1600), type: 'short-answer', prompt: 'p', options: [], correctAnswer: 'a', explanation: '', difficulty: 'easy' }], updatedAt: T }],
  quizAttempts: [{ libraryId: LIB, id: id(1610), quizId: id(160), quizVersion: 4, answers: { [id(1600)]: 'a' }, selfGrades: { [id(1600)]: true }, result: { correct: 1, total: 1, autoScored: 0, selfScored: 1 }, completedAt: T, idempotencyKey: id(1620) }],
  summaries: [{ libraryId: LIB, id: id(100), workspaceId: id(10), title: 'Summary', markdown: 'mine', version: 2, updatedAt: T, sourceNoteId: id(510), sourceNoteVersion: 3 }],
  originals: [
    { libraryId: LIB, id: id(120), workspaceId: id(12), fileName: 'lecture.docx', fileType: 'application/vnd.docx', size: 4, createdAt: T, blob: new Blob([new Uint8Array([1, 2, 3, 4])]) },
    { libraryId: LIB, id: id(130), workspaceId: id(13), fileName: 'pending.pdf', fileType: 'application/pdf', size: 2, createdAt: T, blob: new Blob([new Uint8Array([9, 9])]) },
  ],
});

const read = async (result, name) => JSON.parse(new TextDecoder().decode(await (await openPackage(result.blob)).readVerified(name)));
const files = async (result) => (await openPackage(result.blob)).names();

test('only the selected workspaces and what belongs to them are exported', async () => {
  const result = await exportPackage(source(), [id(10)], { includeHistory: false, createdAt: NOW });
  const workspaces = await read(result, 'records/workspaces.json');
  assert.deepEqual(workspaces.map((w) => w.id), [id(10)]);
  assert.deepEqual(Object.keys(workspaces[0]).sort(), ['id', 'lastOpenedTab', 'sourceType', 'title', 'updatedAt']);
  const notes = await read(result, 'records/notes.json');
  assert.deepEqual(notes, [{ id: id(510), workspaceId: id(10), title: 'Biology', markdown: 'body', version: 3, updatedAt: T }]);
  assert.deepEqual(await read(result, 'records/summaries.json'), [{ id: id(100), workspaceId: id(10), title: 'Summary', markdown: 'mine', version: 2, updatedAt: T, sourceNoteId: id(510), sourceNoteVersion: 3 }]);
  assert.deepEqual(await read(result, 'records/flashcards.json'), []);
  assert.deepEqual(await read(result, 'records/quizzes.json'), []);
  assert.ok(!(await files(result)).some((name) => name.startsWith('originals/')));
});

test('flashcard sets, quizzes and cards keep only their allowed fields, and nothing internal leaks', async () => {
  const result = await exportPackage(source(), [id(15), id(16)], { includeHistory: false, createdAt: NOW });
  assert.deepEqual(await read(result, 'records/flashcards.json'), [{ id: id(150), workspaceId: id(15), title: 'Cards', version: 2, cards: [{ id: id(1500), front: 'f', back: 'b' }], updatedAt: T }]);
  const quizzes = await read(result, 'records/quizzes.json');
  assert.deepEqual(Object.keys(quizzes[0]).sort(), ['id', 'questions', 'title', 'updatedAt', 'version', 'workspaceId']);
  for (const name of await files(result)) {
    const text = new TextDecoder().decode(await (await openPackage(result.blob)).readVerified(name));
    assert.ok(!text.includes('libraryId'), name);
  }
});

test('a converted document travels with its original, byte for byte, and its conversion state', async () => {
  const result = await exportPackage(source(), [id(12)], { includeHistory: false, createdAt: NOW });
  const [note] = await read(result, 'records/notes.json');
  assert.deepEqual([note.conversionStatus, note.originalFileName, note.markdown], ['completed', 'lecture.docx', '# Cells']);
  assert.deepEqual(await read(result, 'records/originals.json'), [{ id: id(120), workspaceId: id(12), fileName: 'lecture.docx', fileType: 'application/vnd.docx', size: 4, createdAt: T, path: `originals/${id(120)}` }]);
  assert.deepEqual([...await (await openPackage(result.blob)).readVerified(`originals/${id(120)}`)], [1, 2, 3, 4]);
  assert.equal(result.counts.originals, 1);
});

test('a document that is still converting or needs attention is skipped and reported, not exported half-finished', async () => {
  const result = await exportPackage(source(), [id(12), id(13), id(14)], { includeHistory: false, createdAt: NOW });
  assert.deepEqual((await read(result, 'records/workspaces.json')).map((w) => w.id), [id(12)]);
  assert.deepEqual(result.skipped.map((s) => [s.workspaceId, s.reason]).sort(), [[id(13), 'still-converting'], [id(14), 'needs-attention']]);
  assert.ok(!(await files(result)).includes(`originals/${id(130)}`));
  await assert.rejects(exportPackage(source(), [id(13)], { includeHistory: false, createdAt: NOW }), { code: 'EXPORT_EMPTY' });
});

test('study history is included only when asked, and only for the selected sets and quizzes', async () => {
  const without = await exportPackage(source(), [id(15), id(16)], { includeHistory: false, createdAt: NOW });
  assert.ok(!(await files(without)).includes('records/history.json'));
  assert.equal((await openPackage(without.blob)).manifest.includesHistory, false);

  const withHistory = await exportPackage(source(), [id(15), id(16)], { includeHistory: true, createdAt: NOW });
  assert.equal((await openPackage(withHistory.blob)).manifest.includesHistory, true);
  const history = await read(withHistory, 'records/history.json');
  assert.deepEqual(history.flashcardSessions.map((s) => s.id), [id(1510)]);
  assert.deepEqual(history.flashcardEvents.map((e) => [e.id, e.idempotencyKey]), [[id(1520), id(1530)]]);
  assert.deepEqual(history.quizAttempts.map((a) => [a.id, a.quizVersion, a.idempotencyKey]), [[id(1610), 4, id(1620)]]);
  assert.ok(!JSON.stringify(history).includes(id(1720)), 'the unselected set\'s history stays behind');
  assert.ok(!JSON.stringify(history).includes('libraryId'));
});

test('the manifest counts match the files and the result carries a readable file name', async () => {
  const result = await exportPackage(source(), [id(10), id(12), id(15), id(16)], { includeHistory: true, createdAt: NOW });
  const { manifest } = await openPackage(result.blob);
  assert.deepEqual(manifest.counts, { workspaces: 4, records: 5, originals: 1 }); // 2 notes + 1 set + 1 quiz + 1 summary; history is not counted
  assert.deepEqual(result.counts, manifest.counts);
  assert.equal(manifest.originLibraryId, LIB);
  assert.equal(manifest.createdAt, NOW);
  assert.equal(result.fileName, 'omnave-2026-11-14.omnave');
  assert.equal(new Set(manifest.entries.map((e) => e.name)).size, manifest.entries.length);
});

test('the same selection and data always produce the same files, in a stable order', async () => {
  const a = await exportPackage(source(), [id(11), id(10)], { includeHistory: true, createdAt: NOW });
  const b = await exportPackage(source(), [id(10), id(11)], { includeHistory: true, createdAt: NOW });
  assert.deepEqual((await openPackage(a.blob)).manifest.entries, (await openPackage(b.blob)).manifest.entries);
  assert.deepEqual((await read(a, 'records/workspaces.json')).map((w) => w.id), [id(10), id(11)]);
});

test('empty and unknown selections are refused with a reason, and missing items are reported', async () => {
  await assert.rejects(exportPackage(source(), [], { includeHistory: false }), { code: 'EXPORT_EMPTY' });
  await assert.rejects(exportPackage(source(), [id(999)], { includeHistory: false }), { code: 'EXPORT_EMPTY' });
  const result = await exportPackage(source(), [id(10), id(999)], { includeHistory: false, createdAt: NOW });
  assert.deepEqual(result.missing, [id(999)]);
  assert.equal(result.counts.workspaces, 1);
});

test('selections over the limits are refused before anything is built', async () => {
  const many = source();
  many.workspaces = Array.from({ length: PACKAGE_COUNT_LIMITS.maxWorkspaces + 1 }, (_, i) => noteWs(2000 + i, `Note ${i}`));
  await assert.rejects(exportPackage(many, many.workspaces.map((w) => w.id), { includeHistory: false }), { code: 'PACKAGE_LIMIT', message: /100/ });
  // One original per import, so only unusual data can exceed the original-document limit; it is still refused.
  const docs = source();
  docs.workspaces = Array.from({ length: 80 }, (_, i) => uploadWs(3000 + i));
  docs.originals = docs.workspaces.flatMap((w, i) => [0, 1, 2].map((k) => ({ libraryId: LIB, id: id(4000 + i * 3 + k), workspaceId: w.id, fileName: 'a.docx', fileType: '', size: 1, createdAt: T, blob: new Blob([new Uint8Array([1])]) })));
  await assert.rejects(exportPackage(docs, docs.workspaces.map((w) => w.id), { includeHistory: false }), { code: 'PACKAGE_LIMIT', message: /200/ });
});

test('a note at the largest size still exports and reads back', async () => {
  const big = source();
  big.workspaces = [noteWs(10, 'T'.repeat(MAX_TITLE_LENGTH), 'x'.repeat(MAX_MARKDOWN_LENGTH))];
  const result = await exportPackage(big, [id(10)], { includeHistory: false, createdAt: NOW });
  const [note] = await read(result, 'records/notes.json');
  assert.equal(note.markdown.length, MAX_MARKDOWN_LENGTH);
});
