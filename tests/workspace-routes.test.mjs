import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DeskApiError,
  listRecentWorkspaces,
  createNoteWorkspace,
  getWorkspace,
  saveNote,
} from '../features/desk/client.ts';
import { WorkspaceServiceError } from '../features/desk/server/workspaceService.ts';
import {
  createSourceDetailHandlers,
  createWorkspaceCollectionHandlers,
  createWorkspaceDetailHandlers,
} from '../features/desk/server/workspaceRouteHandlers.ts';

const USER_ID = '11111111-1111-4111-a111-111111111111';
const WORKSPACE_ID = '22222222-2222-4222-a222-222222222222';
const SOURCE_ID = '33333333-3333-4333-a333-333333333333';

function authenticationError() {
  const error = new Error('Authentication required');
  error.name = 'AuthenticationError';
  return error;
}

function authenticated() {
  return Promise.resolve({ supabase: {}, user: { id: USER_ID } });
}

test('create, list, read, and update handlers return 401 without calling application services', async () => {
  let serviceCalls = 0;
  const collection = createWorkspaceCollectionHandlers({
    authenticate: async () => { throw authenticationError(); },
    listRecent: async () => { serviceCalls += 1; return []; },
    createWorkspace: async () => { serviceCalls += 1; throw new Error('should not run'); },
  });
  const workspaceDetail = createWorkspaceDetailHandlers({
    authenticate: async () => { throw authenticationError(); },
    getWorkspaceById: async () => { serviceCalls += 1; return null; },
  });
  const sourceDetail = createSourceDetailHandlers({
    authenticate: async () => { throw authenticationError(); },
    saveSource: async () => { serviceCalls += 1; throw new Error('should not run'); },
  });

  const responses = await Promise.all([
    collection.GET(new Request('http://localhost/api/workspaces')),
    collection.POST(new Request('http://localhost/api/workspaces', {
      method: 'POST', body: JSON.stringify({}),
    })),
    workspaceDetail.GET(
      new Request(`http://localhost/api/workspaces/${WORKSPACE_ID}`),
      { params: Promise.resolve({ id: WORKSPACE_ID }) },
    ),
    sourceDetail.PATCH(
      new Request(`http://localhost/api/sources/${SOURCE_ID}`, {
        method: 'PATCH', body: JSON.stringify({ expectedVersion: 1, title: 'Title', markdown: 'Body' }),
      }),
      { params: Promise.resolve({ id: SOURCE_ID }) },
    ),
  ]);

  for (const response of responses) {
    assert.equal(response.status, 401);
    assert.deepEqual(await response.json(), {
      error: { code: 'UNAUTHENTICATED', message: 'Authentication required' },
    });
  }
  assert.equal(serviceCalls, 0);
});

test('workspace list rejects malformed limits and authenticates once', async () => {
  let authCalls = 0;
  let listCalls = 0;
  const handlers = createWorkspaceCollectionHandlers({
    authenticate: async () => {
      authCalls += 1;
      return authenticated();
    },
    listRecent: async () => { listCalls += 1; return []; },
    createWorkspace: async () => { throw new Error('not used'); },
  });

  const malformed = await handlers.GET(new Request('http://localhost/api/workspaces?limit=8abc'));
  assert.equal(malformed.status, 400);
  assert.equal((await malformed.json()).error.code, 'INVALID_LIMIT');
  assert.equal(authCalls, 1);
  assert.equal(listCalls, 0);
});

test('workspace creation rejects malformed JSON and invalid field types', async () => {
  let createCalls = 0;
  const handlers = createWorkspaceCollectionHandlers({
    authenticate: authenticated,
    listRecent: async () => [],
    createWorkspace: async () => { createCalls += 1; throw new Error('should not run'); },
  });

  for (const request of [
    new Request('http://localhost/api/workspaces', { method: 'POST', body: '{' }),
    new Request('http://localhost/api/workspaces', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: 'null',
    }),
    new Request('http://localhost/api/workspaces', {
      method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 42 }),
    }),
  ]) {
    const response = await handlers.POST(request);
    assert.equal(response.status, 400);
    assert.equal((await response.json()).error.code, 'INVALID_REQUEST_BODY');
  }
  assert.equal(createCalls, 0);
});

test('workspace creation authenticates once and returns 201', async () => {
  let authCalls = 0;
  const handlers = createWorkspaceCollectionHandlers({
    authenticate: async () => { authCalls += 1; return authenticated(); },
    listRecent: async () => [],
    createWorkspace: async (_db, userId, input) => ({ id: WORKSPACE_ID, userId, ...input }),
  });
  const response = await handlers.POST(new Request('http://localhost/api/workspaces', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ title: 'Biology', markdown: '# Cells' }),
  }));

  assert.equal(response.status, 201);
  assert.equal(authCalls, 1);
  assert.equal((await response.json()).workspace.title, 'Biology');
});

test('workspace detail maps absent and cross-account records to the same 404', async () => {
  const handlers = createWorkspaceDetailHandlers({
    authenticate: authenticated,
    getWorkspaceById: async () => null,
  });
  const response = await handlers.GET(
    new Request(`http://localhost/api/workspaces/${WORKSPACE_ID}`),
    { params: Promise.resolve({ id: WORKSPACE_ID }) },
  );

  assert.equal(response.status, 404);
  assert.deepEqual(await response.json(), {
    error: { code: 'WORKSPACE_NOT_FOUND', message: 'Workspace not found' },
  });
});

test('note saving rejects incomplete or incorrectly typed payloads without erasing content', async () => {
  let saveCalls = 0;
  const handlers = createSourceDetailHandlers({
    authenticate: authenticated,
    saveSource: async () => { saveCalls += 1; throw new Error('should not run'); },
  });
  const invalidBodies = [
    { expectedVersion: 1, title: 'Title' },
    { expectedVersion: 1, title: 'Title', markdown: 7 },
    { expectedVersion: 1, title: null, markdown: 'Body' },
    { expectedVersion: 1.5, title: 'Title', markdown: 'Body' },
  ];

  for (const body of invalidBodies) {
    const response = await handlers.PATCH(
      new Request(`http://localhost/api/sources/${SOURCE_ID}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(body),
      }),
      { params: Promise.resolve({ id: SOURCE_ID }) },
    );
    assert.equal(response.status, 400);
  }
  assert.equal(saveCalls, 0);
});

test('note saving maps conflicts, not-found records, and database failures safely', async () => {
  const cases = [
    [new WorkspaceServiceError('SOURCE_VERSION_CONFLICT', 'Note conflict', 409), 409, 'SOURCE_VERSION_CONFLICT'],
    [new WorkspaceServiceError('SOURCE_NOT_FOUND', 'Note source not found', 404), 404, 'SOURCE_NOT_FOUND'],
    [new Error('relation private.secret does not exist'), 500, 'INTERNAL_ERROR'],
  ];

  for (const [failure, expectedStatus, expectedCode] of cases) {
    const handlers = createSourceDetailHandlers({
      authenticate: authenticated,
      saveSource: async () => { throw failure; },
    });
    const response = await handlers.PATCH(
      new Request(`http://localhost/api/sources/${SOURCE_ID}`, {
        method: 'PATCH',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ expectedVersion: 1, title: 'Title', markdown: 'Body' }),
      }),
      { params: Promise.resolve({ id: SOURCE_ID }) },
    );
    const payload = await response.json();
    assert.equal(response.status, expectedStatus);
    assert.equal(payload.error.code, expectedCode);
    assert.doesNotMatch(payload.error.message, /relation|private\.secret/i);
  }
});

test('Desk browser client handles listRecentWorkspaces with success and error mapping', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // Success case
    globalThis.fetch = async (url) => {
      assert.match(String(url), /\/api\/workspaces\?limit=5/);
      return {
        ok: true,
        status: 200,
        json: async () => ({
          workspaces: [
            {
              id: 'ws-1',
              title: 'Note 1',
              updatedAt: '2026-10-21T00:00:00Z',
              lastOpenedTab: 'note',
              sourceType: 'note',
            },
          ],
        }),
      };
    };

    const list = await listRecentWorkspaces(5);
    assert.equal(list.length, 1);
    assert.equal(list[0].id, 'ws-1');

    // Error case
    globalThis.fetch = async () => ({
      ok: false,
      status: 401,
      json: async () => ({ error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } }),
    });

    await assert.rejects(
      async () => listRecentWorkspaces(5),
      (err) => err instanceof DeskApiError && err.status === 401 && err.code === 'UNAUTHENTICATED',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Desk browser client handles createNoteWorkspace', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url, options) => {
      assert.equal(String(url), '/api/workspaces');
      assert.equal(options.method, 'POST');
      assert.equal(JSON.parse(options.body).title, 'My Title');
      return {
        ok: true,
        status: 201,
        json: async () => ({
          workspace: {
            id: 'ws-new',
            title: 'My Title',
            updatedAt: '2026-10-21T00:00:00Z',
            lastOpenedTab: 'note',
            sourceType: 'note',
            note: {
              id: 'src-new',
              workspaceId: 'ws-new',
              title: 'My Title',
              markdown: '# Content',
              version: 1,
              updatedAt: '2026-10-21T00:00:00Z',
            },
          },
        }),
      };
    };

    const ws = await createNoteWorkspace({ title: 'My Title', markdown: '# Content' });
    assert.equal(ws.id, 'ws-new');
    assert.equal(ws.note?.markdown, '# Content');
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Desk browser client handles getWorkspace with 404 error mapping', async () => {
  const originalFetch = globalThis.fetch;
  try {
    globalThis.fetch = async (url) => {
      assert.equal(String(url), '/api/workspaces/ws-missing');
      return {
        ok: false,
        status: 404,
        json: async () => ({ error: { code: 'WORKSPACE_NOT_FOUND', message: 'Workspace not found' } }),
      };
    };

    await assert.rejects(
      async () => getWorkspace('ws-missing'),
      (err) => err instanceof DeskApiError && err.status === 404 && err.code === 'WORKSPACE_NOT_FOUND',
    );
  } finally {
    globalThis.fetch = originalFetch;
  }
});

test('Desk browser client handles saveNote with 409 conflict mapping', async () => {
  const originalFetch = globalThis.fetch;
  try {
    // Conflict case
    globalThis.fetch = async (url, options) => {
      assert.equal(String(url), '/api/sources/src-1');
      assert.equal(options.method, 'PATCH');
      return {
        ok: false,
        status: 409,
        json: async () => ({ error: { code: 'SOURCE_VERSION_CONFLICT', message: 'Source conflict' } }),
      };
    };

    await assert.rejects(
      async () => saveNote({
        sourceId: 'src-1',
        expectedVersion: 1,
        title: 'Title',
        markdown: 'Content',
      }),
      (err) => err instanceof DeskApiError && err.status === 409 && err.code === 'SOURCE_VERSION_CONFLICT',
    );

    // Success case
    globalThis.fetch = async (url, options) => {
      assert.equal(options.method, 'PATCH');
      return {
        ok: true,
        status: 200,
        json: async () => ({
          note: {
            id: 'src-1',
            workspaceId: 'ws-1',
            title: 'Updated Title',
            markdown: 'Updated markdown',
            version: 2,
            updatedAt: '2026-10-21T01:00:00Z',
          },
        }),
      };
    };

    const saved = await saveNote({
      sourceId: 'src-1',
      expectedVersion: 1,
      title: 'Updated Title',
      markdown: 'Updated markdown',
    });

    assert.equal(saved.version, 2);
    assert.equal(saved.title, 'Updated Title');
  } finally {
    globalThis.fetch = originalFetch;
  }
});
