import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';

const page = await readFile(new URL('../app/library/page.tsx', import.meta.url), 'utf8');

test('Library loads the shared data contract and exposes all content filters', () => {
  assert.match(page, /fetch\(['"]\/api\/library/);
  for (const label of ['All', 'Notes', 'Documents', 'Flashcards', 'Quizzes']) {
    assert.ok(page.includes(label), `missing ${label} filter`);
  }
  assert.match(page, /filterLibraryItems/);
  assert.match(page, /formatLibraryRelationships/);
  assert.match(page, /aria-pressed=\{activeFilter === value\}/);
  assert.match(page, /focus-visible:ring-2/);
  assert.match(page, /aria-busy="true"/);
  assert.match(page, /role="alert"/);
});

test('Library preserves safe destinations, deletion, retry, and accessible request states', () => {
  assert.match(page, /return "\/lesson\/" \+ item\.id/);
  assert.match(page, /DeleteLessonDialog/);
  assert.match(page, /return deskStorageHref\("\/desk\/" \+ item\.id, 'hosted'\)/);
  assert.match(page, /\?tab=" \+ tab/);
  assert.match(page, /role="status"/);
  assert.match(page, /Retry/);
});
