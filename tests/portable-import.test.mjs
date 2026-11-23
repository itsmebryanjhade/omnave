import assert from 'node:assert/strict';
import test from 'node:test';
import { parsePackage } from '../features/desk/portable/parsePackage.ts';
import { planImport } from '../features/desk/portable/importPlan.ts';
import { MAX_MARKDOWN_LENGTH, MAX_TITLE_LENGTH } from '../features/desk/noteModel.ts';
import { ORIGINAL_BYTES, T, baseRecords, hostile, id, makePackage } from './fixtures/portable/packages.mjs';

const NOW = '2026-11-14T09:00:00.000Z';
const rejects = (promise, code, message) => assert.rejects(promise, (error) => {
  assert.equal(error.code, code, error.message);
  if (message) assert.match(error.message, message);
  return true;
});
const bad = (mutate, message, code = 'PACKAGE_INVALID', options) => async () => {
  const records = baseRecords();
  mutate(records);
  await rejects(makePackage(records, options).then(parsePackage), code, message);
};

test('a valid package parses into workspaces with everything that belongs to each', async () => {
  const parsed = await parsePackage(await makePackage());
  assert.deepEqual(parsed.workspaces.map((w) => w.id), [id(10), id(12), id(15), id(16)]);
  const [note, upload, cards, quiz] = parsed.workspaces;
  assert.equal(note.note.markdown, 'body');
  assert.deepEqual(note.summaries.map((s) => s.id), [id(100)]);
  assert.equal(upload.note.conversionStatus, 'completed');
  assert.deepEqual([...upload.originals[0].bytes], [...ORIGINAL_BYTES]);
  assert.equal(cards.flashcardSets[0].cards.length, 2);
  assert.equal(quiz.quizzes[0].questions[0].type, 'short-answer');
  assert.equal(parsed.history.flashcardEvents.length, 2);
  assert.equal(parsed.history.quizAttempts.length, 1);
});

test('a package without history parses with empty history', async () => {
  const parsed = await parsePackage(await makePackage(baseRecords(), { history: false }));
  assert.deepEqual(parsed.history, { flashcardSessions: [], flashcardEvents: [], quizAttempts: [] });
});

test('unknown fields are stripped from every record', async () => {
  const r = baseRecords();
  r.workspaces[0].libraryId = 'x'; r.notes[0].extra = 1; r.flashcards[0].cards[0].extra = 1; r.flashcards[0].extra = 1;
  r.quizzes[0].questions[0].extra = 1; r.summaries[0].extra = 1; r.originals[0].extra = 1; r.history.flashcardEvents[0].extra = 1;
  const parsed = await parsePackage(await makePackage(r));
  const text = JSON.stringify(parsed, (key, value) => (key === 'bytes' ? undefined : value));
  assert.ok(!text.includes('"extra"') && !text.includes('libraryId'));
});

test('schema versions: a newer package asks for an update, an unknown one is unsupported', async () => {
  await rejects(makePackage(baseRecords(), { manifest: { schemaVersion: 3 } }).then(parsePackage), 'PACKAGE_TOO_NEW');
  await rejects(makePackage(baseRecords(), { manifest: { schemaVersion: 0 } }).then(parsePackage), 'PACKAGE_UNSUPPORTED');
});

test('bad IDs, mismatched IDs and duplicates are refused with the item named', async () => {
  await bad((r) => { r.workspaces[0].id = 'nope'; }, /workspace/)();
  await bad((r) => { r.notes[0].workspaceId = id(15); }, /Biology/)();
  await bad((r) => { r.workspaces.push({ ...r.workspaces[0] }); }, /more than once|duplicate/i)();
  await bad((r) => { r.flashcards[0].cards[1].id = r.flashcards[0].cards[0].id; }, /Cards/)();
});

test('limits are the same as the editors use', async () => {
  await bad((r) => { r.notes[0].title = 'x'.repeat(MAX_TITLE_LENGTH + 1); }, /title/)();
  await bad((r) => { r.notes[0].markdown = 'x'.repeat(MAX_MARKDOWN_LENGTH + 1); }, /too long/)();
  await bad((r) => { r.summaries[0].markdown = 'x'.repeat(MAX_MARKDOWN_LENGTH + 1); }, /Summary/)();
  await bad((r) => { r.flashcards[0].cards[0].front = 'x'.repeat(4001); }, /4,000/)();
  await bad((r) => { r.flashcards[0].title = 'x'.repeat(121); }, /120/)();
  await bad((r) => { r.flashcards[0].cards = Array.from({ length: 501 }, (_, i) => ({ id: id(20000 + i), front: 'f', back: 'b' })); }, /500/)();
  await bad((r) => { r.quizzes[0].questions[0].difficulty = 'impossible'; }, /difficulty/)();
  await bad((r) => { r.quizzes[0].questions[0].prompt = 'x'.repeat(4001); }, /size/)();
  await bad((r) => { r.workspaces[0].title = 'x'.repeat(256); }, /title/)();
});

test('the same values at the limits are accepted', async () => {
  const r = baseRecords();
  r.workspaces[0].title = 'x'.repeat(MAX_TITLE_LENGTH); r.notes[0].title = 'x'.repeat(MAX_TITLE_LENGTH); r.notes[0].markdown = 'x'.repeat(MAX_MARKDOWN_LENGTH);
  r.flashcards[0].cards[0].front = 'x'.repeat(4000);
  await parsePackage(await makePackage(r));
});

test('references must resolve: a record whose workspace is absent, a summary of another note, an unfinished document', async () => {
  await bad((r) => { r.flashcards[0].workspaceId = id(999); }, /Cards.*workspace|workspace.*Cards/i)();
  await bad((r) => { r.notes[0].workspaceId = id(999); }, /note/i)();
  await bad((r) => { r.quizzes[0].workspaceId = id(999); }, /Quiz/)();
  await bad((r) => { r.summaries[0].workspaceId = id(999); }, /Summary/)();
  await bad((r) => { r.summaries[0].sourceNoteId = id(512); }, /Summary/)();
  await bad((r) => { r.notes[1].conversionStatus = 'processing'; }, /unfinished|finished/)();
  await bad((r) => { r.workspaces[2].sourceType = 'note'; }, /note/)();
});

test('originals: wrong hash, wrong size, wrong path and undescribed files are refused', async () => {
  await rejects(makePackage(baseRecords(), { badHash: [`originals/${id(120)}`] }).then(parsePackage), 'PACKAGE_INTEGRITY');
  await bad((r) => { r.originals[0].size = 5; }, /size/)();
  await bad((r) => { r.originals[0].path = 'originals/other'; }, /path|original/i)();
  await bad((r) => { r.originals[0].workspaceId = id(999); }, /lecture\.docx/)();
  const stray = makePackage(baseRecords(), { raw: { [`originals/${id(999)}`]: new Uint8Array([1]) } });
  await rejects(stray.then(parsePackage), 'PACKAGE_INVALID', /not described/);
});

test('files and counts must agree with the manifest', async () => {
  await rejects(makePackage(baseRecords(), { files: { 'records/notes.json': null } }).then(parsePackage), 'PACKAGE_INVALID', /notes\.json/);
  await rejects(makePackage(baseRecords(), { files: { 'records/notes.json': 'not json' } }).then(parsePackage), 'PACKAGE_INVALID', /notes\.json/);
  await rejects(makePackage(baseRecords(), { files: { 'records/notes.json': { a: 1 } } }).then(parsePackage), 'PACKAGE_INVALID', /notes\.json/);
  await rejects(makePackage(baseRecords(), { manifest: { counts: { workspaces: 3, records: 5, originals: 1 } } }).then(parsePackage), 'PACKAGE_INVALID', /count/);
  await rejects(makePackage(baseRecords(), { manifest: { includesHistory: false } }).then(parsePackage), 'PACKAGE_INVALID', /history/);
  await rejects(makePackage(baseRecords(), { history: false, manifest: { includesHistory: true } }).then(parsePackage), 'PACKAGE_INVALID', /history/);
});

test('history must point at sets and quizzes in the package and be well formed', async () => {
  await bad((r) => { r.history.flashcardEvents[0].sessionId = id(999); }, /session/i)();
  await bad((r) => { r.history.flashcardSessions[0].setId = id(999); }, /session/i)();
  await bad((r) => { r.history.flashcardEvents[0].rating = 'perfect'; }, /rating/i)();
  await bad((r) => { r.history.flashcardEvents[1].idempotencyKey = r.history.flashcardEvents[0].idempotencyKey; }, /retry key|more than once/i)();
  await bad((r) => { r.history.flashcardEvents[0].idempotencyKey = ''; }, /retry key/i)();
  await bad((r) => { r.history.quizAttempts[0].quizId = id(999); }, /attempt/i)();
  await bad((r) => { r.history.quizAttempts[0].result.correct = -1; }, /attempt/i)();
  await bad((r) => { r.history.flashcardEvents[0].frontSnapshot = 'x'.repeat(4001); }, /4,000|snapshot/i)();
});

test('the hostile fixtures are all refused', async () => {
  for (const [name, build] of Object.entries(hostile)) await assert.rejects(build().then(parsePackage), undefined, name);
});

// ---- planning ----

const localFrom = (parsed) => ({
  workspaces: parsed.workspaces.map((w) => ({ libraryId: 'L', id: w.id, title: w.title, updatedAt: w.updatedAt, lastOpenedTab: w.lastOpenedTab, sourceType: w.sourceType, note: w.note })),
  flashcardSets: parsed.workspaces.flatMap((w) => w.flashcardSets), quizzes: parsed.workspaces.flatMap((w) => w.quizzes),
  summaries: parsed.workspaces.flatMap((w) => w.summaries), originals: parsed.workspaces.flatMap((w) => w.originals.map((original) => Object.fromEntries(Object.entries(original).filter(([key]) => key !== 'bytes')))),
  flashcardSessions: parsed.history.flashcardSessions, flashcardEvents: parsed.history.flashcardEvents, quizAttempts: parsed.history.quizAttempts,
});
const emptyLocal = () => localFrom({ workspaces: [], history: { flashcardSessions: [], flashcardEvents: [], quizAttempts: [] } });
const counter = () => { let n = 0; return () => id(90000 + ++n); };
const plan = (local, incoming, newId = counter()) => planImport(local, incoming, newId, NOW);
const incomingPackage = () => makePackage().then(parsePackage);

test('into an empty library everything is created with its own IDs and all history', async () => {
  const p = plan(emptyLocal(), await incomingPackage());
  assert.deepEqual(p.workspaces.map((w) => w.outcome), ['created', 'created', 'created', 'created']);
  assert.deepEqual(p.workspaces.map((w) => w.workspaceId), [id(10), id(12), id(15), id(16)]);
  assert.equal(p.history.flashcardEvents.length, 2);
  assert.equal(p.history.quizAttempts.length, 1);
  assert.match(p.summary.text, /4 new/);
});

test('importing the same package again changes nothing', async () => {
  const incoming = await incomingPackage();
  const p = plan(localFrom(incoming), incoming);
  assert.deepEqual(p.workspaces.map((w) => w.outcome), ['unchanged', 'unchanged', 'unchanged', 'unchanged']);
  assert.deepEqual([p.history.flashcardSessions.length, p.history.flashcardEvents.length, p.history.quizAttempts.length], [0, 0, 0]);
  assert.match(p.summary.text, /already/);
});

test('a differing item with the same ID becomes a labelled copy with fresh IDs and correct references', async () => {
  const incoming = await incomingPackage();
  const local = localFrom(incoming);
  local.workspaces[0] = { ...local.workspaces[0], note: { ...local.workspaces[0].note, markdown: 'edited here', version: 4 } };
  const p = plan(local, incoming);
  const copy = p.workspaces[0];
  assert.equal(copy.outcome, 'conflict-copy');
  assert.notEqual(copy.workspaceId, id(10));
  assert.equal(copy.workspace.title, 'Biology (imported copy)');
  assert.equal(copy.workspace.note.title, 'Biology (imported copy)');
  assert.equal(copy.workspace.note.markdown, 'body');
  assert.equal(copy.workspace.note.workspaceId, copy.workspaceId);
  assert.notEqual(copy.workspace.note.id, id(510));
  assert.equal(copy.workspace.summaries[0].workspaceId, copy.workspaceId);
  assert.notEqual(copy.workspace.summaries[0].id, id(100));
  assert.equal(copy.workspace.summaries[0].sourceNoteId, copy.workspace.note.id);
  assert.equal(copy.workspace.summaries[0].sourceNoteVersion, 3);
  assert.deepEqual(p.workspaces.slice(1).map((w) => w.outcome), ['unchanged', 'unchanged', 'unchanged']);
  assert.equal(local.workspaces[0].note.markdown, 'edited here');
});

test('a copy of a set, a quiz and a document gets fresh IDs everywhere and no history', async () => {
  const incoming = await incomingPackage();
  const local = localFrom(incoming);
  local.flashcardSets = [{ ...local.flashcardSets[0], title: 'Changed here' }];
  local.quizzes = [{ ...local.quizzes[0], version: 9 }];
  local.originals = [{ ...local.originals[0], size: 99 }];
  const p = plan(local, incoming);
  const [, upload, cards, quiz] = p.workspaces;
  assert.deepEqual([upload.outcome, cards.outcome, quiz.outcome], ['conflict-copy', 'conflict-copy', 'conflict-copy']);
  assert.notEqual(cards.workspace.flashcardSets[0].id, id(150));
  assert.equal(cards.workspace.flashcardSets[0].workspaceId, cards.workspaceId);
  assert.notEqual(quiz.workspace.quizzes[0].id, id(160));
  assert.notEqual(upload.workspace.originals[0].id, id(120));
  assert.deepEqual([...upload.workspace.originals[0].bytes], [...ORIGINAL_BYTES]);
  assert.equal(upload.workspace.originals[0].workspaceId, upload.workspaceId);
  assert.equal(p.history.flashcardEvents.length + p.history.quizAttempts.length + p.history.flashcardSessions.length, 0);
});

test('a copy title is shortened to fit', async () => {
  const r = baseRecords();
  r.workspaces[0].title = 'x'.repeat(255); r.notes[0].title = 'x'.repeat(255);
  const incoming = await parsePackage(await makePackage(r));
  const local = localFrom(incoming);
  local.workspaces[0] = { ...local.workspaces[0], note: { ...local.workspaces[0].note, version: 9 } };
  const copy = plan(local, incoming).workspaces[0];
  assert.equal(copy.workspace.title.length, 255);
  assert.ok(copy.workspace.title.endsWith(' (imported copy)'));
});

test('an ID that already belongs to another workspace makes a copy', async () => {
  const incoming = await incomingPackage();
  const local = emptyLocal();
  local.workspaces = [{ libraryId: 'L', id: id(777), title: 'Other', updatedAt: T, lastOpenedTab: 'note', sourceType: 'note', note: { id: id(510), workspaceId: id(777), title: 'Other', markdown: 'x', version: 1, updatedAt: T } }];
  const p = plan(local, incoming);
  assert.equal(p.workspaces[0].outcome, 'conflict-copy');
  assert.equal(p.workspaces[1].outcome, 'created');
  const summaryClash = emptyLocal();
  summaryClash.summaries = [{ id: id(100), workspaceId: id(777), title: 's', markdown: '', version: 1, updatedAt: T, sourceNoteId: null, sourceNoteVersion: null }];
  assert.equal(plan(summaryClash, incoming).workspaces[0].outcome, 'conflict-copy');
});

test('history is merged by retry key: known events are skipped, new ones added, clashing row IDs replaced', async () => {
  const incoming = await incomingPackage();
  const local = localFrom(incoming);
  local.flashcardEvents = [{ ...incoming.history.flashcardEvents[0] }, { ...incoming.history.flashcardEvents[1], idempotencyKey: id(4444) }];
  local.quizAttempts = [];
  const newId = counter();
  const p = plan(local, incoming, newId);
  assert.deepEqual(p.history.flashcardEvents.map((e) => e.idempotencyKey), [id(1531)]);
  assert.notEqual(p.history.flashcardEvents[0].id, id(1521));
  assert.deepEqual(p.history.flashcardSessions, []);
  assert.deepEqual(p.history.quizAttempts.map((a) => a.id), [id(1610)]);
});

test('a session ID used locally for another set gets a fresh ID and its events follow', async () => {
  const incoming = await incomingPackage();
  const local = emptyLocal();
  local.flashcardSessions = [{ id: id(1510), setId: id(8888), startedAt: T, completedAt: null }];
  const p = plan(local, incoming);
  const [session] = p.history.flashcardSessions;
  assert.notEqual(session.id, id(1510));
  assert.ok(p.history.flashcardEvents.every((e) => e.sessionId === session.id));
});

test('the plan is deterministic', async () => {
  const incoming = await incomingPackage();
  const local = localFrom(incoming);
  local.workspaces[0] = { ...local.workspaces[0], note: { ...local.workspaces[0].note, version: 9 } };
  const strip = (p) => JSON.stringify(p, (key, value) => (key === 'bytes' ? value?.length : value));
  assert.equal(strip(plan(local, incoming)), strip(plan(local, incoming)));
});

test('planning writes nothing and leaves both inputs unchanged', async () => {
  const incoming = await incomingPackage();
  const local = localFrom(incoming);
  const before = JSON.stringify([local, incoming.workspaces.map((w) => w.note)]);
  plan(local, incoming);
  assert.equal(JSON.stringify([local, incoming.workspaces.map((w) => w.note)]), before);
});

test('view state alone (the tab last opened) does not make a re-import a copy', async () => {
  const incoming = await incomingPackage();
  const local = localFrom(incoming);
  local.workspaces[0] = { ...local.workspaces[0], lastOpenedTab: 'summary' };
  assert.equal(plan(local, incoming).workspaces[0].outcome, 'unchanged');
});
