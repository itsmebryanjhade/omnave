import assert from 'node:assert/strict';
import test from 'node:test';
import {
  MAX_LOCAL_FLASHCARDS, buildReviewEvent, completeReviewSession, normalizeFlashcardSet,
} from '../features/desk/storage/flashcardLogic.ts';
import { applyVersionedSave } from '../features/desk/storage/studyModel.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const card = (n, front = `Front ${n}`, back = `Back ${n}`) => ({ id: id(n), front, back });
const set = { id: id(100), workspaceId: id(101), title: 'Cells', version: 1, cards: [card(1), card(2)], updatedAt: '2026-11-13T00:00:00.000Z' };
const session = { id: id(200), setId: set.id, startedAt: '2026-11-13T00:00:00.000Z', completedAt: null };
const NOW = '2026-11-14T00:00:00.000Z';
const newId = () => id(900);

test('a set is normalized to a trimmed title and clean cards in their order', () => {
  const out = normalizeFlashcardSet('  Cells  ', [{ ...card(2), extra: 'x' }, card(1)]);
  assert.equal(out.title, 'Cells');
  assert.deepEqual(out.cards, [card(2), card(1)]);
  assert.deepEqual(Object.keys(out.cards[0]), ['id', 'front', 'back']);
});

test('invalid sets are rejected with the hosted error code', () => {
  const bad = [
    ['', [card(1)]], ['T'.repeat(121), [card(1)]], ['T', []], ['T', [card(1, ' ')]], ['T', [card(1, 'x'.repeat(4001))]],
    ['T', [card(1), card(1)]], ['T', [{ ...card(1), id: 'nope' }]],
    ['T', Array.from({ length: MAX_LOCAL_FLASHCARDS + 1 }, (_, i) => card(i + 1))],
    ['T', 'not an array'],
  ];
  for (const [title, cards] of bad) assert.throws(() => normalizeFlashcardSet(title, cards), { code: 'INVALID_FLASHCARD_SET', status: 400 });
  assert.equal(normalizeFlashcardSet('T', Array.from({ length: MAX_LOCAL_FLASHCARDS }, (_, i) => card(i + 1))).cards.length, MAX_LOCAL_FLASHCARDS);
});

test('saving a set uses the revision check and a stale save is a conflict', () => {
  const next = applyVersionedSave(set, 1, normalizeFlashcardSet('Cells 2', [card(1)]), NOW);
  assert.equal(next.version, 2);
  assert.equal(next.cards.length, 1);
  assert.throws(() => applyVersionedSave(next, 1, {}, NOW), { code: 'SOURCE_VERSION_CONFLICT', status: 409 });
});

const input = { cardId: id(1), rating: 'good', idempotencyKey: id(300) };

test('a review event snapshots the card text as it was rated', () => {
  const { event, created } = buildReviewEvent({ session, set, input, existing: undefined, newId, now: NOW });
  assert.equal(created, true);
  assert.deepEqual(event, {
    id: id(900), sessionId: session.id, setId: set.id, cardId: id(1), idempotencyKey: id(300),
    rating: 'good', frontSnapshot: 'Front 1', backSnapshot: 'Back 1', createdAt: NOW,
  });
});

test('the same retry key returns the original event and writes nothing; a reused key with other data conflicts', () => {
  const first = buildReviewEvent({ session, set, input, existing: undefined, newId, now: NOW }).event;
  const retry = buildReviewEvent({ session, set, input, existing: first, newId: () => id(901), now: '2027-01-01T00:00:00.000Z' });
  assert.equal(retry.created, false);
  assert.deepEqual(retry.event, first);
  assert.throws(() => buildReviewEvent({ session, set, input: { ...input, rating: 'easy' }, existing: first, newId, now: NOW }), { code: 'IDEMPOTENCY_KEY_REUSED', status: 409 });
  assert.throws(() => buildReviewEvent({ session, set, input: { ...input, cardId: id(2) }, existing: first, newId, now: NOW }), { code: 'IDEMPOTENCY_KEY_REUSED' });
});

test('invalid ratings, keys, unknown cards, and completed sessions are rejected', () => {
  const run = (over, extra = {}) => buildReviewEvent({ session, set, input: { ...input, ...over }, existing: undefined, newId, now: NOW, ...extra });
  assert.throws(() => run({ rating: 'perfect' }), { code: 'INVALID_FLASHCARD_RATING', status: 400 });
  assert.throws(() => run({ idempotencyKey: 'x' }), { code: 'INVALID_IDEMPOTENCY_KEY' });
  assert.throws(() => run({ cardId: id(77) }), { code: 'FLASHCARD_NOT_FOUND', status: 404 });
  assert.throws(() => run({}, { session: { ...session, completedAt: NOW } }), { code: 'FLASHCARD_SESSION_COMPLETED', status: 409 });
});

test('a session completes only when every current card has an event, and completing again changes nothing', () => {
  const ev = (cardId, key) => buildReviewEvent({ session, set, input: { cardId, rating: 'good', idempotencyKey: key }, existing: undefined, newId, now: NOW }).event;
  assert.throws(() => completeReviewSession(session, set, [ev(id(1), id(301))], NOW), { code: 'SESSION_INCOMPLETE', status: 409 });
  const events = [ev(id(1), id(301)), ev(id(1), id(302)), ev(id(2), id(303))]; // a re-rating still counts once
  const done = completeReviewSession(session, set, events, NOW);
  assert.equal(done.completedAt, NOW);
  assert.equal(session.completedAt, null);
  assert.equal(completeReviewSession(done, set, events, '2030-01-01T00:00:00.000Z'), done);
});

test('cards edited after rating keep their original snapshots and do not block completion of cards that still exist', () => {
  const rated = buildReviewEvent({ session, set, input, existing: undefined, newId, now: NOW }).event;
  const edited = { ...set, cards: [card(1, 'Changed front', 'Changed back'), card(2)] };
  assert.equal(rated.frontSnapshot, 'Front 1');
  const second = buildReviewEvent({ session, set: edited, input: { cardId: id(2), rating: 'hard', idempotencyKey: id(304) }, existing: undefined, newId, now: NOW }).event;
  assert.equal(completeReviewSession(session, edited, [rated, second], NOW).completedAt, NOW);
});
