import assert from 'node:assert/strict';
import test from 'node:test';
import { createLibraryCollectionHandlers } from '../features/library/server/libraryRouteHandlers.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';

test('Library collection authenticates and returns the current user’s items', async () => {
  const handlers = createLibraryCollectionHandlers({
    authenticate: async () => ({ supabase: {}, user: { id: USER_ID } }),
    listItems: async (_db, userId, query) => [{ id: userId, title: query }],
  });
  const response = await handlers.GET(new Request('http://localhost/api/library?q=cell'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { items: [{ id: USER_ID, title: 'cell' }] });
});

test('Library collection returns 401 without calling the service', async () => {
  let calls = 0;
  const error = Object.assign(new Error('Authentication required'), { name: 'AuthenticationError' });
  const handlers = createLibraryCollectionHandlers({
    authenticate: async () => { throw error; },
    listItems: async () => { calls += 1; return []; },
  });
  const response = await handlers.GET(new Request('http://localhost/api/library'));
  assert.equal(response.status, 401);
  assert.equal(calls, 0);
});

test('Library collection rejects oversized search text before querying', async () => {
  let calls = 0;
  const handlers = createLibraryCollectionHandlers({
    authenticate: async () => ({ supabase: {}, user: { id: USER_ID } }),
    listItems: async () => { calls += 1; return []; },
  });
  const response = await handlers.GET(new Request(`http://localhost/api/library?q=${'x'.repeat(201)}`));
  assert.equal(response.status, 400);
  assert.equal((await response.json()).error.code, 'INVALID_SEARCH_QUERY');
  assert.equal(calls, 0);
});
