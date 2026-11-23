import assert from 'node:assert/strict';
import test from 'node:test';
import { normalizeArtifactSource } from '../features/desk/generation/artifactSource.ts';

const source = { workspaceId: '11111111-1111-4111-8111-111111111111', noteId: '22222222-2222-4222-8222-222222222222', version: 3, title: 'Cells', text: 'Cells are units of life.', method: 'ai' };
test('source snapshots keep the exact revision and text, with only declared fields', () => {
  assert.deepEqual(normalizeArtifactSource({ ...source, ignored: 'no' }), source);
  assert.equal(normalizeArtifactSource(undefined), undefined);
});
test('source snapshots reject malformed identity, revisions, methods and excessive text', () => {
  for (const change of [{ version: 0 }, { version: 1.5 }, { noteId: 'bad' }, { method: 'unknown' }, { text: 'x'.repeat(500001) }]) {
    assert.throws(() => normalizeArtifactSource({ ...source, ...change }));
  }
});
