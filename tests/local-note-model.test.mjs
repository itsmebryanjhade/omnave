import assert from 'node:assert/strict';
import test from 'node:test';
import { applyLocalNoteSave, normalizeNoteInput } from '../features/desk/noteModel.ts';

const workspace = {
  id: '22222222-2222-4222-a222-222222222222',
  title: 'Before',
  updatedAt: '2026-11-13T00:00:00.000Z',
  lastOpenedTab: 'note',
  sourceType: 'note',
  note: {
    id: '33333333-3333-4333-a333-333333333333',
    workspaceId: '22222222-2222-4222-a222-222222222222',
    title: 'Before',
    markdown: '# Before',
    version: 2,
    updatedAt: '2026-11-13T00:00:00.000Z',
  },
};
const change = {
  sourceId: '33333333-3333-4333-a333-333333333333',
  expectedVersion: 2,
  title: '  After  ',
  markdown: '# After',
};

test('normalizes blank note titles without modifying Markdown', () => {
  assert.deepEqual(normalizeNoteInput({}), { title: 'Untitled note', markdown: '' });
  assert.deepEqual(normalizeNoteInput({ title: ' \t ', markdown: '\n# Heading\n' }), {
    title: 'Untitled note', markdown: '\n# Heading\n',
  });
  assert.equal(normalizeNoteInput({ title: '  Cell biology  ' }).title, 'Cell biology');
});

test('accepts the current note limits and rejects content beyond them', () => {
  assert.equal(normalizeNoteInput({ title: 'a'.repeat(255) }).title.length, 255);
  assert.equal(normalizeNoteInput({ markdown: 'm'.repeat(500_000) }).markdown.length, 500_000);
  assert.throws(() => normalizeNoteInput({ title: 'a'.repeat(256) }), { code: 'TITLE_TOO_LONG' });
  assert.throws(() => normalizeNoteInput({ markdown: 'm'.repeat(500_001) }), { code: 'MARKDOWN_TOO_LARGE' });
});

test('rejects malformed input rather than persisting non-text note fields', () => {
  for (const input of [null, [], 'note']) {
    assert.throws(() => normalizeNoteInput(input), { code: 'INVALID_NOTE_INPUT' });
  }
  assert.throws(() => normalizeNoteInput({ title: 12 }), { code: 'INVALID_TITLE' });
  assert.throws(() => normalizeNoteInput({ markdown: { text: 'not a string' } }), { code: 'INVALID_MARKDOWN' });
});

test('a save advances the revision and updates the recent workspace title atomically', () => {
  const result = applyLocalNoteSave(workspace, change, '2026-11-13T01:00:00.000Z');
  assert.equal(result.title, 'After');
  assert.equal(result.note.title, 'After');
  assert.equal(result.note.markdown, '# After');
  assert.equal(result.note.version, 3);
  assert.equal(result.updatedAt, '2026-11-13T01:00:00.000Z');
  assert.equal(result.note.updatedAt, result.updatedAt);
  assert.equal(result.note.id, workspace.note.id);
  assert.equal(workspace.note.markdown, '# Before');
  assert.equal(workspace.note.version, 2);
});

test('a stale save preserves the newer source and exposes the existing conflict contract', () => {
  const before = structuredClone(workspace);
  assert.throws(() => applyLocalNoteSave(workspace, { ...change, expectedVersion: 1 }, '2026-11-13T01:00:00.000Z'), {
    code: 'SOURCE_VERSION_CONFLICT', status: 409,
  });
  assert.deepEqual(workspace, before);
});

test('refuses to save a source through a mismatched workspace', () => {
  const otherId = '44444444-4444-4444-a444-444444444444';
  assert.throws(() => applyLocalNoteSave(workspace, { ...change, sourceId: otherId }, '2026-11-13T01:00:00.000Z'), {
    code: 'SOURCE_NOT_FOUND', status: 404,
  });
  const mismatch = { ...workspace, note: { ...workspace.note, workspaceId: otherId } };
  assert.throws(() => applyLocalNoteSave(mismatch, change, '2026-11-13T01:00:00.000Z'), { code: 'SOURCE_NOT_FOUND' });
  assert.throws(() => applyLocalNoteSave({ ...workspace, note: null }, change, '2026-11-13T01:00:00.000Z'), { code: 'SOURCE_NOT_FOUND' });
});

test('rejects invalid or unsafe revisions without changing saved content', () => {
  for (const expectedVersion of [0, -1, 1.5, NaN, Infinity, '2', Number.MAX_SAFE_INTEGER + 1]) {
    assert.throws(() => applyLocalNoteSave(workspace, { ...change, expectedVersion }, '2026-11-13T01:00:00.000Z'), { code: 'INVALID_VERSION' });
  }
  const exhausted = { ...workspace, note: { ...workspace.note, version: Number.MAX_SAFE_INTEGER } };
  assert.throws(() => applyLocalNoteSave(exhausted, { ...change, expectedVersion: Number.MAX_SAFE_INTEGER }, '2026-11-13T01:00:00.000Z'), { code: 'INVALID_VERSION' });
});

test('save validation uses the same title and Markdown boundaries as creation', () => {
  assert.throws(() => applyLocalNoteSave(workspace, { ...change, title: 'a'.repeat(256) }, '2026-11-13T01:00:00.000Z'), { code: 'TITLE_TOO_LONG' });
  assert.throws(() => applyLocalNoteSave(workspace, { ...change, markdown: 'm'.repeat(500_001) }, '2026-11-13T01:00:00.000Z'), { code: 'MARKDOWN_TOO_LARGE' });
});
