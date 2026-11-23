import assert from 'node:assert/strict';
import test from 'node:test';
import { listLibraryItems, LibraryServiceError } from '../features/library/server/libraryService.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const WORKSPACE_ID = '22222222-2222-4222-8222-222222222222';
const MATERIAL_ID = '33333333-3333-4333-8333-333333333333';
const unrelatedWorkspaceId = '44444444-4444-4444-8444-444444444444';

function createDb() {
  const queries = [];
  const rows = {
    materials: [
      { id: MATERIAL_ID, title: 'Uploaded Biology', material_type: 'pdf', is_processed: true, flashcards: [{}, {}], quizzes: [{}], created_at: '2026-10-21T00:00:00Z', updated_at: '2026-10-21T00:00:00Z' },
    ],
    study_workspaces: [
      {
        id: WORKSPACE_ID, title: 'Cellular respiration', last_opened_tab: 'note',
        created_at: '2026-10-22T00:00:00Z', updated_at: '2026-10-23T00:00:00Z',
        study_sources: [{ source_type: 'note', title: 'ATP pathways' }],
        manual_flashcard_sets: [{ manual_flashcards: [{ id: '1' }, { id: '2' }, { id: '3' }] }],
        manual_quizzes: [{ manual_quiz_questions: [{ id: 'q1' }, { id: 'q2' }] }],
      },
      {
        id: unrelatedWorkspaceId, title: 'Manual deck', last_opened_tab: 'flashcards',
        created_at: '2026-10-20T00:00:00Z', updated_at: '2026-10-20T00:00:00Z',
        study_sources: [], manual_flashcard_sets: [{ manual_flashcards: [{ id: '4' }] }], manual_quizzes: [],
      },
    ],
    study_sources: [{ workspace_id: WORKSPACE_ID }],
  };
  return {
    queries,
    db: {
      from(table) {
        let textSearch = false;
        const query = {
          select() { return query; },
          eq(key, value) { queries.push({ table, key, value }); return query; },
          not() { return query; },
          order() { return query; },
          textSearch() { textSearch = true; return query; },
          then(resolve, reject) {
            const data = table === 'study_sources' && !textSearch ? [] : rows[table] ?? [];
            return Promise.resolve({ data, error: null }).then(resolve, reject);
          },
        };
        return query;
      },
    },
  };
}

test('Library rows combine workspace relationships without returning source or answer content', async () => {
  const { db, queries } = createDb();
  const result = await listLibraryItems(db, USER_ID);

  assert.deepEqual(result.map(({ id }) => id), [WORKSPACE_ID, MATERIAL_ID, unrelatedWorkspaceId]);
  assert.deepEqual(result[0], {
    id: WORKSPACE_ID, kind: 'workspace', title: 'Cellular respiration',
    createdAt: '2026-10-22T00:00:00Z', updatedAt: '2026-10-23T00:00:00Z',
    lastOpenedTab: 'note', noteCount: 1, documentCount: 0, flashcardCount: 3, quizCount: 1,
  });
  assert.deepEqual(result[1], {
    id: MATERIAL_ID, kind: 'material', title: 'Uploaded Biology', materialType: 'pdf', isProcessed: true,
    createdAt: '2026-10-21T00:00:00Z', updatedAt: '2026-10-21T00:00:00Z', flashcardCount: 2, quizCount: 1,
  });
  assert.ok(result.every((item) => !('markdown' in item) && !('correctAnswer' in item)));
  assert.ok(queries.every(({ key, value }) => key === 'user_id' && value === USER_ID));
});

test('Library search includes a workspace matching indexed Markdown and excludes unrelated titles', async () => {
  const { db } = createDb();
  const result = await listLibraryItems(db, USER_ID, 'mitochondria');
  assert.deepEqual(result.map(({ id }) => id), [WORKSPACE_ID]);
});

test('Library service rejects an invalid owner ID before querying', async () => {
  const { db, queries } = createDb();
  await assert.rejects(listLibraryItems(db, 'not-a-uuid'), (error) =>
    error instanceof LibraryServiceError && error.code === 'INVALID_USER_ID' && error.status === 400,
  );
  assert.equal(queries.length, 0);
});

test('Library reports a missing Study Desk relationship as a migration-required error', async () => {
  const db = {
    from(table) {
      const query = {
        select() { return query; },
        eq() { return query; },
        not() { return query; },
        order() { return query; },
        then(resolve, reject) {
          const result = table === 'study_workspaces'
            ? { data: null, error: { code: 'PGRST200', message: 'relationship to manual_flashcard_sets was not found' } }
            : { data: [], error: null };
          return Promise.resolve(result).then(resolve, reject);
        },
      };
      return query;
    },
  };

  await assert.rejects(listLibraryItems(db, USER_ID), (error) =>
    error instanceof LibraryServiceError && error.code === 'LIBRARY_STORAGE_UNAVAILABLE' && error.status === 503,
  );
});
