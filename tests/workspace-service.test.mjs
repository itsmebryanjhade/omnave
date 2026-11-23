import assert from 'node:assert/strict';
import test from 'node:test';
import {
  listRecentWorkspaces,
  createNoteWorkspace,
  getWorkspace,
  saveNote,
  WorkspaceServiceError,
  MAX_TITLE_LENGTH,
  MAX_MARKDOWN_LENGTH,
} from '../features/desk/server/workspaceService.ts';

const VALID_USER_ID = '11111111-1111-4111-a111-111111111111';
const VALID_WS_ID = '22222222-2222-4222-a222-222222222222';
const VALID_SOURCE_ID = '33333333-3333-4333-a333-333333333333';

test('createNoteWorkspace normalizes blank, whitespace, and missing titles to Untitled note', async () => {
  let capturedRpcArgs = null;
  const mockDb = {
    rpc: async (fn, args) => {
      capturedRpcArgs = args;
      return {
        data: {
          workspace: {
            id: VALID_WS_ID,
            user_id: VALID_USER_ID,
            title: args.p_title,
            last_opened_tab: 'note',
            last_position: {},
            created_at: '2026-10-21T00:00:00Z',
            updated_at: '2026-10-21T00:00:00Z',
          },
          source: {
            id: VALID_SOURCE_ID,
            workspace_id: VALID_WS_ID,
            user_id: VALID_USER_ID,
            source_type: 'note',
            title: args.p_title,
            markdown: args.p_markdown,
            version: 1,
            created_at: '2026-10-21T00:00:00Z',
            updated_at: '2026-10-21T00:00:00Z',
          },
        },
        error: null,
      };
    },
  };

  // Blank title
  const resultBlank = await createNoteWorkspace(mockDb, VALID_USER_ID, { title: '', markdown: 'Test' });
  assert.equal(capturedRpcArgs.p_title, 'Untitled note');
  assert.equal(resultBlank.title, 'Untitled note');
  assert.equal(resultBlank.note.markdown, 'Test');

  // Whitespace-only title
  await createNoteWorkspace(mockDb, VALID_USER_ID, { title: '   \t  ', markdown: '' });
  assert.equal(capturedRpcArgs.p_title, 'Untitled note');

  // Missing title
  await createNoteWorkspace(mockDb, VALID_USER_ID, {});
  assert.equal(capturedRpcArgs.p_title, 'Untitled note');
});

test('createNoteWorkspace enforces title length and markdown size limits', async () => {
  const mockDb = { rpc: async () => ({ data: null, error: null }) };

  const longTitle = 'a'.repeat(MAX_TITLE_LENGTH + 1);
  await assert.rejects(
    async () => createNoteWorkspace(mockDb, VALID_USER_ID, { title: longTitle }),
    (err) => err instanceof WorkspaceServiceError && err.code === 'TITLE_TOO_LONG' && err.status === 400,
  );

  const largeMarkdown = 'm'.repeat(MAX_MARKDOWN_LENGTH + 1);
  await assert.rejects(
    async () => createNoteWorkspace(mockDb, VALID_USER_ID, { markdown: largeMarkdown }),
    (err) => err instanceof WorkspaceServiceError && err.code === 'MARKDOWN_TOO_LARGE' && err.status === 400,
  );
});

test('createNoteWorkspace maps database failures to stable non-sensitive errors', async () => {
  const mockDb = {
    rpc: async () => ({
      data: null,
      error: { message: 'pg_catalog fatal syntax check failure relation does not exist', code: '42P01' },
    }),
  };

  await assert.rejects(
    async () => createNoteWorkspace(mockDb, VALID_USER_ID, { title: 'My Note' }),
    (err) => {
      assert.ok(err instanceof WorkspaceServiceError);
      assert.equal(err.code, 'DATABASE_ERROR');
      assert.equal(err.status, 500);
      assert.doesNotMatch(err.message, /fatal syntax|relation/i);
      return true;
    },
  );
});

test('saveNote enforces valid UUIDs and positive expectedVersion', async () => {
  const mockDb = { rpc: async () => ({ data: null, error: null }) };

  await assert.rejects(
    async () => saveNote(mockDb, VALID_USER_ID, {
      sourceId: 'not-a-uuid',
      expectedVersion: 1,
      title: 'Title',
      markdown: 'Content',
    }),
    (err) => err instanceof WorkspaceServiceError && err.code === 'INVALID_SOURCE_ID' && err.status === 400,
  );

  await assert.rejects(
    async () => saveNote(mockDb, VALID_USER_ID, {
      sourceId: VALID_SOURCE_ID,
      expectedVersion: 0,
      title: 'Title',
      markdown: 'Content',
    }),
    (err) => err instanceof WorkspaceServiceError && err.code === 'INVALID_VERSION' && err.status === 400,
  );

  await assert.rejects(
    async () => saveNote(mockDb, VALID_USER_ID, {
      sourceId: VALID_SOURCE_ID,
      expectedVersion: -2,
      title: 'Title',
      markdown: 'Content',
    }),
    (err) => err instanceof WorkspaceServiceError && err.code === 'INVALID_VERSION' && err.status === 400,
  );
});

test('saveNote maps source version conflict to 409', async () => {
  const mockDb = {
    rpc: async () => ({
      data: null,
      error: { message: 'SOURCE_VERSION_CONFLICT', code: 'P0001' },
    }),
  };

  await assert.rejects(
    async () => saveNote(mockDb, VALID_USER_ID, {
      sourceId: VALID_SOURCE_ID,
      expectedVersion: 1,
      title: 'Updated',
      markdown: 'Updated markdown',
    }),
    (err) => err instanceof WorkspaceServiceError && err.code === 'SOURCE_VERSION_CONFLICT' && err.status === 409,
  );
});

test('saveNote maps absent or cross-account records to 404', async () => {
  const mockDb = {
    rpc: async () => ({
      data: null,
      error: { message: 'SOURCE_NOT_FOUND', code: 'P0002' },
    }),
  };

  await assert.rejects(
    async () => saveNote(mockDb, VALID_USER_ID, {
      sourceId: VALID_SOURCE_ID,
      expectedVersion: 1,
      title: 'Updated',
      markdown: 'Updated markdown',
    }),
    (err) => err instanceof WorkspaceServiceError && err.code === 'SOURCE_NOT_FOUND' && err.status === 404,
  );
});

test('saveNote updates successfully and returns updated NoteSource', async () => {
  const mockDb = {
    rpc: async (fn, args) => {
      assert.equal(fn, 'update_note_source');
      assert.equal(args.p_source_id, VALID_SOURCE_ID);
      assert.equal(args.p_expected_version, 2);
      return {
        data: {
          id: VALID_SOURCE_ID,
          workspace_id: VALID_WS_ID,
          user_id: VALID_USER_ID,
          source_type: 'note',
          title: args.p_title,
          markdown: args.p_markdown,
          version: 3,
          created_at: '2026-10-21T00:00:00Z',
          updated_at: '2026-10-21T01:00:00Z',
        },
        error: null,
      };
    },
  };

  const updated = await saveNote(mockDb, VALID_USER_ID, {
    sourceId: VALID_SOURCE_ID,
    expectedVersion: 2,
    title: 'New Title',
    markdown: '# New Content',
  });

  assert.equal(updated.id, VALID_SOURCE_ID);
  assert.equal(updated.version, 3);
  assert.equal(updated.title, 'New Title');
  assert.equal(updated.markdown, '# New Content');
});

test('getWorkspace rejects invalid UUIDs and returns null for absent or cross-account records', async () => {
  const mockDb = {
    from: () => ({
      select: () => ({
        eq: () => ({
          eq: () => ({
            maybeSingle: async () => ({ data: null, error: null }),
          }),
        }),
      }),
    }),
  };

  await assert.rejects(
    async () => getWorkspace(mockDb, VALID_USER_ID, 'invalid-uuid'),
    (err) => err instanceof WorkspaceServiceError && err.code === 'INVALID_WORKSPACE_ID' && err.status === 400,
  );

  const notFound = await getWorkspace(mockDb, VALID_USER_ID, VALID_WS_ID);
  assert.equal(notFound, null);
});

test('getWorkspace returns WorkspaceDetail with associated NoteSource', async () => {
  const mockDb = {
    from: (table) => {
      if (table === 'study_workspaces') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                maybeSingle: async () => ({
                  data: {
                    id: VALID_WS_ID,
                    title: 'Bio 101',
                    last_opened_tab: 'note',
                    user_id: VALID_USER_ID,
                    updated_at: '2026-10-21T00:00:00Z',
                  },
                  error: null,
                }),
              }),
            }),
          }),
        };
      }
      if (table === 'study_sources') {
        return {
          select: () => ({
            eq: () => ({
              eq: () => ({
                order: () => ({
                  limit: async () => ({
                    data: [
                      {
                        id: VALID_SOURCE_ID,
                        workspace_id: VALID_WS_ID,
                        title: 'Bio 101',
                        markdown: '# Notes',
                        version: 2,
                        updated_at: '2026-10-21T00:00:00Z',
                        source_type: 'note',
                      },
                    ],
                    error: null,
                  }),
                }),
              }),
            }),
          }),
        };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  const detail = await getWorkspace(mockDb, VALID_USER_ID, VALID_WS_ID);
  assert.ok(detail);
  assert.equal(detail.id, VALID_WS_ID);
  assert.equal(detail.title, 'Bio 101');
  assert.equal(detail.lastOpenedTab, 'note');
  assert.equal(detail.sourceType, 'note');
  assert.equal(detail.note?.id, VALID_SOURCE_ID);
  assert.equal(detail.note?.version, 2);
});

test('getWorkspace exposes upload conversion status and safe diagnostics for the Desk', async () => {
  const mockDb = {
    from: (table) => {
      if (table === 'study_workspaces') {
        return { select: () => ({ eq: () => ({ eq: () => ({ maybeSingle: async () => ({
          data: { id: VALID_WS_ID, title: 'Lecture.pptx', last_opened_tab: 'note', user_id: VALID_USER_ID, updated_at: '2026-10-21T00:00:00Z' },
          error: null,
        }) }) }) }) };
      }
      if (table === 'study_sources') {
        return { select: () => ({ eq: () => ({ eq: () => ({ order: () => ({ limit: async () => ({
          data: [{
            id: VALID_SOURCE_ID,
            workspace_id: VALID_WS_ID,
            title: 'Lecture.pptx',
            markdown: '',
            version: 1,
            updated_at: '2026-10-21T00:00:00Z',
            source_type: 'upload',
            conversion_status: 'failed',
            original_file_name: 'Lecture.pptx',
            file_metadata: { conversion: { status: 'failed', errorCode: 'needs_ocr', message: 'This file needs OCR.' } },
          }],
          error: null,
        }) }) }) }) }) };
      }
      throw new Error(`Unexpected table ${table}`);
    },
  };

  const detail = await getWorkspace(mockDb, VALID_USER_ID, VALID_WS_ID);
  assert.equal(detail?.sourceType, 'upload');
  assert.equal(detail?.note?.conversionStatus, 'failed');
  assert.equal(detail?.note?.conversionErrorCode, 'needs_ocr');
  assert.equal(detail?.note?.conversionMessage, 'This file needs OCR.');
  assert.equal(detail?.note?.originalFileName, 'Lecture.pptx');
});

test('listRecentWorkspaces clamps limits and maps WorkspaceSummary results', async () => {
  let capturedLimit = null;
  const mockDb = {
    from: () => ({
      select: () => ({
        eq: () => ({
          order: () => ({
            limit: async (lim) => {
              capturedLimit = lim;
              return {
                data: [
                  {
                    id: VALID_WS_ID,
                    title: 'Physics',
                    updated_at: '2026-10-21T00:00:00Z',
                    last_opened_tab: 'quiz',
                    study_sources: [{ source_type: 'note' }],
                  },
                ],
                error: null,
              };
            },
          }),
        }),
      }),
    }),
  };

  // Limit clamping: negative or 0 clamps to 1
  await listRecentWorkspaces(mockDb, VALID_USER_ID, -5);
  assert.equal(capturedLimit, 1);

  // Limit clamping: > 50 clamps to 50
  await listRecentWorkspaces(mockDb, VALID_USER_ID, 200);
  assert.equal(capturedLimit, 50);

  // Default limit
  const summaries = await listRecentWorkspaces(mockDb, VALID_USER_ID, 8);
  assert.equal(capturedLimit, 8);
  assert.equal(summaries.length, 1);
  assert.equal(summaries[0].id, VALID_WS_ID);
  assert.equal(summaries[0].title, 'Physics');
  assert.equal(summaries[0].lastOpenedTab, 'quiz');
  assert.equal(summaries[0].sourceType, 'note');
});
