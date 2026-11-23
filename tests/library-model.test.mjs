import assert from 'node:assert/strict';
import test from 'node:test';
import { filterLibraryItems, formatLibraryRelationships } from '../features/library/model.ts';

const items = [
  {
    id: 'material-1', kind: 'material', title: 'Uploaded notes', createdAt: '2026-10-20', updatedAt: '2026-10-20',
    materialType: 'pdf', isProcessed: true, flashcardCount: 3, quizCount: 1,
  },
  {
    id: 'workspace-1', kind: 'workspace', title: 'Cellular respiration', createdAt: '2026-10-21', updatedAt: '2026-10-22',
    lastOpenedTab: 'note', noteCount: 1, documentCount: 0, flashcardCount: 25, quizCount: 2,
  },
  {
    id: 'workspace-2', kind: 'workspace', title: 'Manual cards', createdAt: '2026-10-22', updatedAt: '2026-10-22',
    lastOpenedTab: 'flashcards', noteCount: 0, documentCount: 0, flashcardCount: 4, quizCount: 0,
  },
  {
    id: 'workspace-3', kind: 'workspace', title: 'Manual note', createdAt: '2026-10-19', updatedAt: '2026-10-19',
    lastOpenedTab: 'note', noteCount: 1, documentCount: 0, flashcardCount: 0, quizCount: 0,
  },
];

test('Library filters preserve all entries and match workspace relationships', () => {
  assert.deepEqual(filterLibraryItems(items, 'all'), items);
  assert.deepEqual(filterLibraryItems(items, 'notes').map((item) => item.id), ['workspace-1', 'workspace-3']);
  assert.deepEqual(filterLibraryItems(items, 'documents').map((item) => item.id), ['material-1']);
  assert.deepEqual(filterLibraryItems(items, 'flashcards').map((item) => item.id), ['material-1', 'workspace-1', 'workspace-2']);
  assert.deepEqual(filterLibraryItems(items, 'quizzes').map((item) => item.id), ['material-1', 'workspace-1']);
});

test('Library relationship labels omit empty types and use singular/plural labels', () => {
  assert.deepEqual(formatLibraryRelationships(items[1]), ['1 note', '25 cards', '2 quizzes']);
  assert.deepEqual(formatLibraryRelationships({ ...items[2], flashcardCount: 1 }), ['1 card']);
});

