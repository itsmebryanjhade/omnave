import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_BACKUP_BYTES, backupFileName, exportNoteBackup, parseNoteBackup, planRestore,
} from '../features/desk/storage/noteBackup.ts';
import { MAX_MARKDOWN_LENGTH, MAX_TITLE_LENGTH } from '../features/desk/noteModel.ts';

const W = '11111111-1111-4111-8111-111111111111';
const S = '22222222-2222-4222-8222-222222222222';
const note = (over = {}) => ({
  id: W, title: 'Biology', updatedAt: '2026-11-13T01:00:00.000Z', lastOpenedTab: 'note', sourceType: 'note',
  note: { id: S, workspaceId: W, title: 'Biology', markdown: '# Cells\n\nMitochondria', version: 3, updatedAt: '2026-11-13T01:00:00.000Z' },
  ...over,
});
const envelope = (workspace) => JSON.stringify({ format: 'omnave-note', schemaVersion: 1, workspace });

test('an exported note round-trips and passes its own import limits, including the largest allowed note', () => {
  assert.deepEqual(parseNoteBackup(exportNoteBackup(note())), note());
  const biggest = note();
  biggest.title = biggest.note.title = 'T'.repeat(MAX_TITLE_LENGTH);
  biggest.note.markdown = '\u0000'.repeat(MAX_MARKDOWN_LENGTH);
  const text = exportNoteBackup(biggest);
  assert.ok(new TextEncoder().encode(text).length < MAX_BACKUP_BYTES);
  assert.equal(parseNoteBackup(text).note.markdown.length, MAX_MARKDOWN_LENGTH);
});

test('only manual notes can be exported, and only allowed fields are written', () => {
  assert.throws(() => exportNoteBackup(note({ sourceType: 'upload' })), { code: 'BACKUP_UNSUPPORTED' });
  assert.throws(() => exportNoteBackup(note({ note: null })), { code: 'BACKUP_UNSUPPORTED' });
  const dirty = note({ flashcardSet: { id: 'x' }, quiz: { id: 'y' }, secret: 'token' });
  dirty.note.conversionMessage = 'internal';
  const written = JSON.parse(exportNoteBackup(dirty));
  assert.deepEqual(Object.keys(written.workspace).sort(), ['id', 'lastOpenedTab', 'note', 'sourceType', 'title', 'updatedAt']);
  assert.deepEqual(Object.keys(written.workspace.note).sort(), ['id', 'markdown', 'title', 'updatedAt', 'version', 'workspaceId']);
});

test('corrupt, wrong-format, wrong-version, oversized and malformed input is rejected before any write', () => {
  const bad = [
    ['not json', 'BACKUP_CORRUPT'],
    ['[]', 'BACKUP_UNSUPPORTED'],
    [JSON.stringify({ format: 'other', schemaVersion: 1, workspace: note() }), 'BACKUP_UNSUPPORTED'],
    [JSON.stringify({ format: 'omnave-note', schemaVersion: 2, workspace: note() }), 'BACKUP_UNSUPPORTED'],
    [envelope(note({ id: 'nope' })), 'BACKUP_INVALID'],
    [envelope(note({ sourceType: 'upload' })), 'BACKUP_INVALID'],
    [envelope({ ...note(), note: { ...note().note, workspaceId: S } }), 'BACKUP_INVALID'],
    [envelope({ ...note(), note: { ...note().note, version: 0 } }), 'BACKUP_INVALID'],
    [envelope({ ...note(), note: { ...note().note, version: Number.MAX_SAFE_INTEGER } }), 'BACKUP_INVALID'],
    [envelope({ ...note(), note: { ...note().note, markdown: 5 } }), 'BACKUP_INVALID'],
    [envelope({ ...note(), updatedAt: 'yesterday' }), 'BACKUP_INVALID'],
    [envelope({ ...note(), title: 'T'.repeat(MAX_TITLE_LENGTH + 1), note: { ...note().note, title: 'T'.repeat(MAX_TITLE_LENGTH + 1) } }), 'BACKUP_INVALID'],
    [envelope({ ...note(), note: { ...note().note, markdown: 'x'.repeat(MAX_MARKDOWN_LENGTH + 1) } }), 'BACKUP_INVALID'],
    ['x'.repeat(MAX_BACKUP_BYTES + 1), 'BACKUP_TOO_LARGE'],
  ];
  for (const [text, code] of bad) assert.throws(() => parseNoteBackup(text), { code }, code + ' ' + text.slice(0, 40));
});

test('injected extra records and fields are not imported', () => {
  const text = envelope({ ...note(), flashcardSet: { id: 'x' }, quiz: { id: 'y' }, libraryId: 'evil', note: { ...note().note, conversionStatus: 'failed', originalFileName: 'a.pdf' } });
  assert.deepEqual(parseNoteBackup(text), note());
});

const ids = () => { let n = 0; return () => `00000000-0000-4000-8000-00000000000${++n}`; };
const NOW = '2026-11-14T00:00:00.000Z';

test('a note that is not in the library is created with its identity', () => {
  const plan = planRestore({ incoming: note(), byWorkspaceId: undefined, bySourceId: undefined, newId: ids(), now: NOW });
  assert.equal(plan.outcome, 'created');
  assert.deepEqual(plan.workspace, note());
});

test('an identical retry is unchanged and writes nothing', () => {
  const plan = planRestore({ incoming: note(), byWorkspaceId: note(), bySourceId: note(), newId: ids(), now: NOW });
  assert.equal(plan.outcome, 'unchanged');
  assert.equal(plan.workspaceId, W);
  assert.equal(plan.workspace, undefined);
});

test('a different note with the same ID is kept and the import becomes a labeled copy with fresh IDs', () => {
  const existing = note({ note: { ...note().note, markdown: 'edited later', version: 4 } });
  const plan = planRestore({ incoming: note(), byWorkspaceId: existing, bySourceId: existing, newId: ids(), now: NOW });
  assert.equal(plan.outcome, 'conflict-copy');
  const copy = plan.workspace;
  assert.notEqual(copy.id, W);
  assert.notEqual(copy.note.id, S);
  assert.equal(copy.note.workspaceId, copy.id);
  assert.equal(copy.title, 'Biology (restored copy)');
  assert.equal(copy.note.markdown, '# Cells\n\nMitochondria');
  assert.equal(copy.note.version, 1);
  assert.equal(copy.updatedAt, NOW);
});

test('a source-ID collision under another workspace also becomes a copy, and long titles stay within the limit', () => {
  const other = note({ id: '33333333-3333-4333-8333-333333333333' });
  const long = note();
  long.title = long.note.title = 'T'.repeat(MAX_TITLE_LENGTH);
  const plan = planRestore({ incoming: long, byWorkspaceId: undefined, bySourceId: other, newId: ids(), now: NOW });
  assert.equal(plan.outcome, 'conflict-copy');
  assert.ok(plan.workspace.title.length <= MAX_TITLE_LENGTH);
  assert.ok(plan.workspace.title.endsWith('(restored copy)'));
});

test('backup file names are safe and readable', () => {
  assert.equal(backupFileName(note()), 'omnave-note-biology.json');
  assert.equal(backupFileName(note({ title: '../Évil: name?*' })), 'omnave-note-vil-name.json');
  assert.equal(backupFileName(note({ title: '   ' })), 'omnave-note.json');
});
