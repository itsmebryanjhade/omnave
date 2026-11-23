import type { ArtifactSource } from '../generation/artifactSource';

export interface ManualFlashcard {
  source?: ArtifactSource;
  sourceRefs?: import('../generation/sourceRevisions').SourceRevisionRef[];
  id: string;
  front: string;
  back: string;
}

export interface ManualFlashcardSet {
  source?: ArtifactSource;
  id: string;
  workspaceId: string;
  title: string;
  version: number;
  cards: ManualFlashcard[];
  updatedAt: string;
}

export type FlashcardRating = 'again' | 'hard' | 'good' | 'easy';

export interface FlashcardReviewEvent {
  cardId: string;
  rating: FlashcardRating;
}

export interface FlashcardReviewSession {
  id: string;
  setId: string;
  startedAt: string;
  completedAt: string | null;
  events: FlashcardReviewEvent[];
}

export interface FlashcardReviewState {
  index: number;
  isFlipped: boolean;
  events: FlashcardReviewEvent[];
}

export type FlashcardReviewStatus = 'empty' | 'active' | 'complete';

export function validateFlashcardSet(title: string, cards: ManualFlashcard[]): string | null {
  if (!title.trim()) return 'Add a title for this set.';
  if (title.trim().length > 120) return 'Keep the set title under 120 characters.';
  if (cards.length === 0) return 'Add at least one card before saving.';
  if (cards.some(({ front, back }) => !front.trim() || !back.trim())) {
    return 'Finish both sides of every card before saving.';
  }
  if (cards.some(({ front, back }) => front.length > 4000 || back.length > 4000)) {
    return 'Keep each side under 4,000 characters.';
  }
  return null;
}

export function moveFlashcardCard(
  cards: ManualFlashcard[],
  fromIndex: number,
  toIndex: number,
): ManualFlashcard[] {
  if (
    fromIndex < 0 || fromIndex >= cards.length ||
    toIndex < 0 || toIndex >= cards.length ||
    fromIndex === toIndex
  ) return cards;

  const next = [...cards];
  const [card] = next.splice(fromIndex, 1);
  next.splice(toIndex, 0, card);
  return next;
}

export function createFlashcardReviewState(): FlashcardReviewState {
  return { index: 0, isFlipped: false, events: [] };
}

export function getFlashcardReviewProgress(
  state: FlashcardReviewState,
  cards: ManualFlashcard[],
) {
  const reviewedIds = new Set(state.events.map(({ cardId }) => cardId));
  const reviewed = cards.reduce((count, { id }) => count + Number(reviewedIds.has(id)), 0);
  return { reviewed, total: cards.length, complete: cards.length > 0 && reviewed === cards.length };
}

export function getFlashcardReviewStatus(
  state: FlashcardReviewState,
  cards: ManualFlashcard[],
): FlashcardReviewStatus {
  if (cards.length === 0) return 'empty';
  return getFlashcardReviewProgress(state, cards).complete ? 'complete' : 'active';
}

export function flipFlashcardReview(
  state: FlashcardReviewState,
  cardCount: number,
): FlashcardReviewState {
  if (cardCount < 1) return state;
  return { ...state, isFlipped: !state.isFlipped };
}

export function navigateFlashcardReview(
  state: FlashcardReviewState,
  direction: -1 | 1,
  cardCount: number,
): FlashcardReviewState {
  if (cardCount < 1) return state;
  const index = Math.max(0, Math.min(cardCount - 1, state.index + direction));
  return index === state.index ? state : { ...state, index, isFlipped: false };
}

export function rateFlashcardReview(
  state: FlashcardReviewState,
  cards: ManualFlashcard[],
  rating: FlashcardRating,
): FlashcardReviewState {
  const card = cards[state.index];
  if (!card || !state.isFlipped) return state;

  const events = [
    ...state.events.filter(({ cardId }) => cardId !== card.id),
    { cardId: card.id, rating },
  ];
  const reviewedIds = new Set(events.map(({ cardId }) => cardId));
  const nextOffset = Array.from({ length: cards.length }, (_, offset) => (state.index + offset + 1) % cards.length)
    .find((index) => !reviewedIds.has(cards[index].id));

  return {
    index: nextOffset ?? state.index,
    isFlipped: false,
    events,
  };
}
