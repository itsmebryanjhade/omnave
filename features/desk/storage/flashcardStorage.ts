import {
  completeFlashcardReviewSession, createManualFlashcardSet, getManualFlashcardSet, listManualFlashcardSets,
  recordFlashcardReviewEvent, saveManualFlashcardSet, startFlashcardReviewSession,
} from '../client';
import type { FlashcardRating, ManualFlashcard, ManualFlashcardSet } from '../flashcards/model';
import type { ArtifactSource } from '../generation/artifactSource';
import type { FlashcardReviewEventRecord, FlashcardReviewSessionRecord, WorkspaceSummary } from '../types';

/** Where manual flashcards are stored. The hosted account API and the local Library implement the same calls. */
export interface FlashcardStorage {
  createSet(title: string, cards: ManualFlashcard[], source?: ArtifactSource): Promise<{ workspace: WorkspaceSummary; set: ManualFlashcardSet }>;
  listSets(workspaceId: string): Promise<Array<{ id: string }>>;
  getSet(setId: string): Promise<ManualFlashcardSet>;
  saveSet(setId: string, input: { expectedVersion: number; title: string; cards: ManualFlashcard[] }): Promise<ManualFlashcardSet>;
  startSession(setId: string): Promise<FlashcardReviewSessionRecord>;
  recordEvent(
    sessionId: string,
    input: { cardId: string; rating: FlashcardRating; idempotencyKey: string },
  ): Promise<FlashcardReviewEventRecord>;
  completeSession(sessionId: string): Promise<FlashcardReviewSessionRecord>;
}

export const hostedFlashcardStorage: FlashcardStorage = {
  createSet: createManualFlashcardSet,
  listSets: listManualFlashcardSets,
  getSet: getManualFlashcardSet,
  saveSet: saveManualFlashcardSet,
  startSession: startFlashcardReviewSession,
  recordEvent: recordFlashcardReviewEvent,
  completeSession: completeFlashcardReviewSession,
};
