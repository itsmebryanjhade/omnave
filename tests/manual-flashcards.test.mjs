import assert from 'node:assert/strict';
import test from 'node:test';
import {
  createFlashcardReviewState,
  getFlashcardReviewProgress,
  getFlashcardReviewStatus,
  moveFlashcardCard,
  navigateFlashcardReview,
  flipFlashcardReview,
  rateFlashcardReview,
  validateFlashcardSet,
} from '../features/desk/flashcards/model.ts';

const cards = [
  { id: 'card-1', front: 'What is glycolysis?', back: 'The first stage of cellular respiration.' },
  { id: 'card-2', front: 'Where does the Krebs cycle occur?', back: 'In the mitochondrial matrix.' },
];

test('manual flashcard sets require a title, at least one card, and both sides', () => {
  assert.equal(validateFlashcardSet('', cards), 'Add a title for this set.');
  assert.equal(validateFlashcardSet('Cell biology', []), 'Add at least one card before saving.');
  assert.equal(
    validateFlashcardSet('Cell biology', [{ ...cards[0], back: '  ' }]),
    'Finish both sides of every card before saving.',
  );
  assert.equal(validateFlashcardSet(' Cell biology ', cards), null);
  assert.equal(validateFlashcardSet('x'.repeat(121), cards), 'Keep the set title under 120 characters.');
  assert.equal(
    validateFlashcardSet('Cell biology', [{ ...cards[0], front: 'x'.repeat(4001) }]),
    'Keep each side under 4,000 characters.',
  );
});

test('moving a card changes only its position and ignores invalid positions', () => {
  assert.deepEqual(moveFlashcardCard(cards, 0, 1), [cards[1], cards[0]]);
  assert.deepEqual(moveFlashcardCard(cards, -1, 1), cards);
  assert.deepEqual(moveFlashcardCard(cards, 0, 2), cards);
});

test('review is empty until cards exist and cannot reveal or rate an empty set', () => {
  const state = createFlashcardReviewState();
  assert.equal(getFlashcardReviewStatus(state, []), 'empty');
  assert.deepEqual(flipFlashcardReview(state, 0), state);
  assert.deepEqual(rateFlashcardReview(state, [], 'good'), state);
});

test('review reveals, records each rating once, advances to the next unrated card, and completes truthfully', () => {
  let state = createFlashcardReviewState();
  assert.equal(getFlashcardReviewStatus(state, cards), 'active');
  assert.deepEqual(rateFlashcardReview(state, cards, 'good'), state, 'rating a hidden answer is ignored');

  state = flipFlashcardReview(state, cards.length);
  assert.equal(state.isFlipped, true);
  state = rateFlashcardReview(state, cards, 'hard');
  assert.equal(state.index, 1);
  assert.equal(state.isFlipped, false);
  assert.deepEqual(state.events, [{ cardId: 'card-1', rating: 'hard' }]);
  assert.deepEqual(getFlashcardReviewProgress(state, cards), { reviewed: 1, total: 2, complete: false });

  state = flipFlashcardReview(state, cards.length);
  state = rateFlashcardReview(state, cards, 'easy');
  assert.equal(state.index, 1);
  assert.equal(getFlashcardReviewStatus(state, cards), 'complete');
  assert.deepEqual(getFlashcardReviewProgress(state, cards), { reviewed: 2, total: 2, complete: true });
});

test('review navigation stays in bounds and revising a rating does not inflate completion', () => {
  let state = createFlashcardReviewState();
  state = navigateFlashcardReview(state, -1, cards.length);
  assert.equal(state.index, 0);
  state = flipFlashcardReview(state, cards.length);
  state = rateFlashcardReview(state, cards, 'again');
  state = navigateFlashcardReview(state, -1, cards.length);
  state = flipFlashcardReview(state, cards.length);
  state = rateFlashcardReview(state, cards, 'good');
  assert.deepEqual(getFlashcardReviewProgress(state, cards), { reviewed: 1, total: 2, complete: false });
  assert.deepEqual(state.events, [{ cardId: 'card-1', rating: 'good' }]);
});
