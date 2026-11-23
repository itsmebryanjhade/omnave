import { validateFlashcardSet } from '#flashcard-model';
import { isValidNoteId, LocalNoteError } from '#note-model';
import { normalizeSourceRefs } from '#source-revisions';
import { normalizeArtifactSource } from '#artifact-source';
import type { FlashcardRating, ManualFlashcard, ManualFlashcardSet } from '../flashcards/model';
import type { FlashcardReviewEventRecord, FlashcardReviewSessionRecord } from '../types';

// Pure rules for local flashcards. They mirror the hosted service so both storages accept and reject the same input.

export const MAX_LOCAL_FLASHCARDS = 500;
const RATINGS: FlashcardRating[] = ['again', 'hard', 'good', 'easy'];

const reject = (code: string, message: string, status = 400) => new LocalNoteError(code, message, status);

export function normalizeFlashcardSet(title: unknown, cards: unknown): { title: string; cards: ManualFlashcard[] } {
  if (typeof title !== 'string' || !Array.isArray(cards)) throw reject('INVALID_FLASHCARD_SET', 'Provide a set title and cards.');
  const typed = cards as ManualFlashcard[];
  const message = validateFlashcardSet(title, typed);
  if (message) throw reject('INVALID_FLASHCARD_SET', message);
  if (typed.length > MAX_LOCAL_FLASHCARDS) throw reject('INVALID_FLASHCARD_SET', `A set can contain up to ${MAX_LOCAL_FLASHCARDS} cards.`);
  if (typed.some(({ id }) => !isValidNoteId(id)) || new Set(typed.map(({ id }) => id)).size !== typed.length) {
    throw reject('INVALID_FLASHCARD_SET', 'Each card needs a unique valid ID.');
  }
  return { title: title.trim(), cards: typed.map(({ id, front, back, sourceRefs, source }) => ({ id, front, back, ...(sourceRefs!==undefined?{sourceRefs:normalizeSourceRefs(sourceRefs)}:{}), ...(source?{source:normalizeArtifactSource(source)}:{}) })) };
}

interface ReviewInput { cardId: string; rating: FlashcardRating; idempotencyKey: string }

export function buildReviewEvent(args: {
  session: FlashcardReviewSessionRecord;
  set: ManualFlashcardSet;
  input: ReviewInput;
  existing: FlashcardReviewEventRecord | undefined;
  newId: () => string;
  now: string;
}): { event: FlashcardReviewEventRecord; created: boolean } {
  const { session, set, input, existing, newId, now } = args;
  if (!isValidNoteId(input.idempotencyKey)) throw reject('INVALID_IDEMPOTENCY_KEY', 'A valid retry key is required.');
  if (existing) {
    if (existing.sessionId === session.id && existing.cardId === input.cardId && existing.rating === input.rating) {
      return { event: existing, created: false };
    }
    throw reject('IDEMPOTENCY_KEY_REUSED', 'This review action conflicts with an earlier request.', 409);
  }
  if (!RATINGS.includes(input.rating)) throw reject('INVALID_FLASHCARD_RATING', 'Choose a valid rating.');
  if (session.completedAt) throw reject('FLASHCARD_SESSION_COMPLETED', 'This review session is already complete.', 409);
  const card = set.cards.find(({ id }) => id === input.cardId);
  if (!card) throw reject('FLASHCARD_NOT_FOUND', 'Flashcard not found.', 404);
  return {
    created: true,
    event: {
      id: newId(), sessionId: session.id, setId: set.id, cardId: card.id, idempotencyKey: input.idempotencyKey,
      rating: input.rating, frontSnapshot: card.front, backSnapshot: card.back, createdAt: now,
    },
  };
}

export function completeReviewSession(
  session: FlashcardReviewSessionRecord,
  set: ManualFlashcardSet,
  events: FlashcardReviewEventRecord[],
  now: string,
): FlashcardReviewSessionRecord {
  if (session.completedAt) return session;
  const rated = new Set(events.filter((event) => event.sessionId === session.id).map(({ cardId }) => cardId));
  if (!set.cards.every(({ id }) => rated.has(id))) throw reject('SESSION_INCOMPLETE', 'Rate every card before completing this review.', 409);
  return { ...session, completedAt: now };
}
