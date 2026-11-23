import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createManualFlashcardSet,
  saveManualFlashcardSet,
  recordFlashcardReviewEvent,
  completeFlashcardReviewSession,
  FlashcardServiceError,
} from '../features/desk/server/flashcardService.ts';

const USER_ID = '11111111-1111-4111-8111-111111111111';
const SET_ID = '22222222-2222-4222-8222-222222222222';
const WORKSPACE_ID = '33333333-3333-4333-8333-333333333333';
const SESSION_ID = '44444444-4444-4444-8444-444444444444';
const CARD_ID = '55555555-5555-4555-8555-555555555555';
const KEY = '66666666-6666-4666-8666-666666666666';
const cards = [{ id: CARD_ID, front: 'Question', back: 'Answer' }];

test('creating a manual flashcard set normalizes title and returns its source-free flashcards workspace', async () => {
  let call;
  const db = {
    rpc: async (name, args) => {
      call = { name, args };
      return {
        data: {
          workspace: { id: WORKSPACE_ID, title: 'Cell', updated_at: '2026-10-23T00:00:00Z', last_opened_tab: 'flashcards' },
          set: { id: SET_ID, workspace_id: WORKSPACE_ID, title: 'Cell', version: 1, updated_at: '2026-10-23T00:00:00Z' },
          cards: [{ ...cards[0], position: 0 }],
        },
        error: null,
      };
    },
  };

  const result = await createManualFlashcardSet(db, USER_ID, { title: ' Cell ', cards });
  assert.equal(call.name, 'create_manual_flashcard_set');
  assert.equal(call.args.p_title, 'Cell');
  assert.equal(result.workspace.lastOpenedTab, 'flashcards');
  assert.equal(result.workspace.sourceType, null);
  assert.equal(result.set.cards[0].id, CARD_ID);
  assert.equal(result.set.version, 1);
});

test('invalid or incomplete manual cards are rejected before a database call', async () => {
  let rpcCalls = 0;
  await assert.rejects(
    createManualFlashcardSet({ rpc: async () => { rpcCalls += 1; } }, USER_ID, {
      title: 'Cell', cards: [{ ...cards[0], back: '  ' }],
    }),
    (error) => error instanceof FlashcardServiceError && error.status === 400,
  );
  assert.equal(rpcCalls, 0);
});

test('a stale flashcard edit maps to a typed conflict without hiding it as a server error', async () => {
  const db = { rpc: async () => ({ data: null, error: { code: 'P0001', message: 'FLASHCARD_SET_VERSION_CONFLICT' } }) };
  await assert.rejects(
    saveManualFlashcardSet(db, USER_ID, SET_ID, { expectedVersion: 1, title: 'Cell', cards }),
    (error) => error instanceof FlashcardServiceError && error.code === 'FLASHCARD_SET_VERSION_CONFLICT' && error.status === 409,
  );
});

test('review rating writes keep a caller-provided idempotency key and normalize saved event data', async () => {
  let call;
  const db = {
    rpc: async (name, args) => {
      call = { name, args };
      return {
        data: {
          id: '77777777-7777-4777-8777-777777777777', session_id: SESSION_ID, set_id: SET_ID,
          card_id: CARD_ID, idempotency_key: KEY, rating: 'good', created_at: '2026-10-23T00:00:00Z',
          front_snapshot: 'Question', back_snapshot: 'Answer',
        },
        error: null,
      };
    },
  };
  const event = await recordFlashcardReviewEvent(db, USER_ID, SESSION_ID, { cardId: CARD_ID, rating: 'good', idempotencyKey: KEY });
  assert.equal(call.name, 'record_flashcard_review_event');
  assert.equal(call.args.p_idempotency_key, KEY);
  assert.equal(event.rating, 'good');
  assert.equal(event.cardId, CARD_ID);
});

test('known database errors retain their specific public error codes', async () => {
  for (const [message, expectedCode, status] of [
    ['FLASHCARD_NOT_FOUND', 'FLASHCARD_NOT_FOUND', 404],
    ['FLASHCARD_SET_EMPTY', 'FLASHCARD_SET_EMPTY', 400],
    ['INVALID_FLASHCARD_RATING', 'INVALID_FLASHCARD_RATING', 400],
  ]) {
    const db = { rpc: async () => ({ data: null, error: { code: 'P0002', message } }) };
    await assert.rejects(
      recordFlashcardReviewEvent(db, USER_ID, SESSION_ID, { cardId: CARD_ID, rating: 'good', idempotencyKey: KEY }),
      (error) => error instanceof FlashcardServiceError && error.code === expectedCode && error.status === status,
    );
  }
});

test('a review session cannot be reported complete until the database confirms completion', async () => {
  const db = { rpc: async () => ({ data: null, error: { code: 'P0001', message: 'SESSION_INCOMPLETE' } }) };
  await assert.rejects(
    completeFlashcardReviewSession(db, USER_ID, SESSION_ID),
    (error) => error instanceof FlashcardServiceError && error.code === 'SESSION_INCOMPLETE' && error.status === 409,
  );
});
