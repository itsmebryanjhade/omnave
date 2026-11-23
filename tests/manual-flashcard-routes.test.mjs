import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createFlashcardCollectionHandlers,
  createFlashcardDetailHandlers,
  createFlashcardSessionHandlers,
  createFlashcardEventHandlers,
  createFlashcardCompletionHandlers,
} from '../features/desk/server/flashcardRouteHandlers.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const SET_ID = '22222222-2222-4222-8222-222222222222';
const CARD_ID = '33333333-3333-4333-8333-333333333333';
const SESSION_ID = '44444444-4444-4444-8444-444444444444';
const KEY = '55555555-5555-4555-8555-555555555555';
const validSet = { title: 'Cell', cards: [{ id: CARD_ID, front: 'Question', back: 'Answer' }] };

function authenticationError() {
  const error = new Error('Authentication required');
  error.name = 'AuthenticationError';
  return error;
}

function context(id) {
  return { params: Promise.resolve({ id }) };
}

test('flashcard routes reject unauthenticated requests without calling services', async () => {
  let calls = 0;
  const authenticate = async () => { throw authenticationError(); };
  const collection = createFlashcardCollectionHandlers({ authenticate, listSets: async () => { calls += 1; }, createSet: async () => { calls += 1; } });
  const detail = createFlashcardDetailHandlers({ authenticate, getSet: async () => { calls += 1; }, saveSet: async () => { calls += 1; }, deleteSet: async () => { calls += 1; } });
  const session = createFlashcardSessionHandlers({ authenticate, startSession: async () => { calls += 1; } });
  const event = createFlashcardEventHandlers({ authenticate, recordEvent: async () => { calls += 1; } });
  const completion = createFlashcardCompletionHandlers({ authenticate, completeSession: async () => { calls += 1; } });

  const responses = await Promise.all([
    collection.POST(new Request('http://localhost/api/flashcard-sets', { method: 'POST', body: JSON.stringify(validSet) })),
    detail.GET(new Request(`http://localhost/api/flashcard-sets/${SET_ID}`), context(SET_ID)),
    session.POST(new Request(`http://localhost/api/flashcard-sets/${SET_ID}/sessions`, { method: 'POST' }), context(SET_ID)),
    event.POST(new Request(`http://localhost/api/flashcard-review-sessions/${SESSION_ID}/events`, { method: 'POST', body: '{}' }), context(SESSION_ID)),
    completion.POST(new Request(`http://localhost/api/flashcard-review-sessions/${SESSION_ID}/complete`, { method: 'POST' }), context(SESSION_ID)),
  ]);
  assert.ok(responses.every((response) => response.status === 401));
  assert.equal(calls, 0);
});

test('flashcard creation validates request shape and returns the service result', async () => {
  let calls = 0;
  const handlers = createFlashcardCollectionHandlers({
    authenticate: async () => ({ supabase: {}, user: { id: USER_ID } }),
    listSets: async () => [],
    createSet: async (_db, _userId, input) => { calls += 1; return { workspace: { id: SET_ID }, set: input }; },
  });
  const invalid = await handlers.POST(new Request('http://localhost/api/flashcard-sets', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ title: 'Cell', cards: [{ front: 'Question', back: 'Answer' }] }),
  }));
  assert.equal(invalid.status, 400);
  assert.equal(calls, 0);

  const response = await handlers.POST(new Request('http://localhost/api/flashcard-sets', {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(validSet),
  }));
  assert.equal(response.status, 201);
  assert.equal(calls, 1);
  assert.equal((await response.json()).workspace.id, SET_ID);
});

test('set updates reject stale input shape and return typed concurrency conflicts', async () => {
  const handlers = createFlashcardDetailHandlers({
    authenticate: async () => ({ supabase: {}, user: { id: USER_ID } }),
    getSet: async () => null,
    saveSet: async () => { const error = new Error('conflict'); error.name = 'FlashcardServiceError'; error.code = 'FLASHCARD_SET_VERSION_CONFLICT'; error.status = 409; throw error; },
    deleteSet: async () => false,
  });
  const invalid = await handlers.PATCH(new Request(`http://localhost/api/flashcard-sets/${SET_ID}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...validSet, expectedVersion: 0 }),
  }), context(SET_ID));
  assert.equal(invalid.status, 400);

  const response = await handlers.PATCH(new Request(`http://localhost/api/flashcard-sets/${SET_ID}`, {
    method: 'PATCH', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ...validSet, expectedVersion: 1 }),
  }), context(SET_ID));
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error.code, 'FLASHCARD_SET_VERSION_CONFLICT');
});

test('review event route rejects invalid ratings and forwards valid idempotency data', async () => {
  let captured;
  const handlers = createFlashcardEventHandlers({
    authenticate: async () => ({ supabase: {}, user: { id: USER_ID } }),
    recordEvent: async (_db, _userId, sessionId, input) => { captured = { sessionId, input }; return { id: KEY, rating: input.rating }; },
  });
  const invalid = await handlers.POST(new Request(`http://localhost/api/flashcard-review-sessions/${SESSION_ID}/events`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cardId: CARD_ID, rating: 'super', idempotencyKey: KEY }),
  }), context(SESSION_ID));
  assert.equal(invalid.status, 400);
  assert.equal(captured, undefined);

  const response = await handlers.POST(new Request(`http://localhost/api/flashcard-review-sessions/${SESSION_ID}/events`, {
    method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ cardId: CARD_ID, rating: 'good', idempotencyKey: KEY }),
  }), context(SESSION_ID));
  assert.equal(response.status, 200);
  assert.equal(captured.sessionId, SESSION_ID);
  assert.equal(captured.input.idempotencyKey, KEY);
});
