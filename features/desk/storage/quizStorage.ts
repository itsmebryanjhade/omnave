import { createManualQuiz, getManualQuiz, getManualQuizForWorkspace, saveManualQuiz } from '../client';
import type { ManualQuiz, SavedManualQuiz } from '../quizzes/model';
import type { QuizAttemptRecord, WorkspaceSummary } from '../types';

/** Where manual quizzes are stored. The hosted account API and the local Library implement the same calls. */
export interface QuizStorage {
  kind: 'hosted' | 'local';
  createQuiz(input: ManualQuiz & { workspaceId?: string | null }): Promise<{ workspace: WorkspaceSummary; quiz: SavedManualQuiz }>;
  getQuizForWorkspace(workspaceId: string): Promise<SavedManualQuiz | null>;
  getQuiz(quizId: string): Promise<SavedManualQuiz>;
  saveQuiz(quizId: string, input: ManualQuiz & { expectedVersion: number }): Promise<SavedManualQuiz>;
  /** Local only: finished attempts are saved on this device. The hosted quiz result stays temporary. */
  recordAttempt?(input: {
    quizId: string;
    answers: Record<string, string>;
    selfGrades: Record<string, boolean>;
    idempotencyKey: string;
  }): Promise<QuizAttemptRecord>;
  countAttempts?(quizId: string): Promise<number>;
}

export const hostedQuizStorage: QuizStorage = {
  kind: 'hosted',
  createQuiz: createManualQuiz,
  getQuizForWorkspace: getManualQuizForWorkspace,
  getQuiz: getManualQuiz,
  saveQuiz: saveManualQuiz,
};
