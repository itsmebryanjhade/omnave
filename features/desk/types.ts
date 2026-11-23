export type WorkspaceTab = 'note' | 'summary' | 'flashcards' | 'quiz' | 'tutor';

export type SaveState = 'saved' | 'dirty' | 'saving' | 'offline' | 'conflict' | 'error';

export interface NoteSource {
  id: string;
  workspaceId: string;
  title: string;
  markdown: string;
  version: number;
  updatedAt: string;
  conversionStatus?: 'pending' | 'processing' | 'completed' | 'failed' | null;
  conversionErrorCode?: string | null;
  conversionMessage?: string | null;
  originalFileName?: string | null;
}

export interface WorkspaceSummary {
  id: string;
  title: string;
  updatedAt: string;
  lastOpenedTab: WorkspaceTab;
  sourceType: 'note' | 'upload' | null;
}

export interface WorkspaceDetail extends WorkspaceSummary {
  attachedSources?: import('./sources/model').AttachedSource[];
  sourcesVersion?: number;
  note: NoteSource | null;
  flashcardSet?: import('./flashcards/model').ManualFlashcardSet | null;
  quiz?: import('./quizzes/model').SavedManualQuiz | null;
}

export interface CreateNoteInput {
  title?: string;
  markdown?: string;
}

export interface SaveNoteInput {
  sourceId: string;
  expectedVersion: number;
  title: string;
  markdown: string;
}

export interface FlashcardReviewSessionRecord {
  id: string;
  setId: string;
  startedAt: string;
  completedAt: string | null;
}

export interface FlashcardReviewEventRecord {
  id: string;
  sessionId: string;
  setId: string;
  cardId: string | null;
  idempotencyKey: string;
  rating: import('./flashcards/model').FlashcardRating;
  frontSnapshot: string;
  backSnapshot: string;
  createdAt: string;
}

export interface QuizAttemptRecord {
  id: string;
  quizId: string;
  quizVersion: number;
  answers: Record<string, string>;
  selfGrades: Record<string, boolean>;
  result: import('./quizzes/model').ManualQuizResult;
  completedAt: string;
  idempotencyKey: string;
}

export interface ManualSummary {
  passages?: Array<{text:string;source:import('./generation/artifactSource').ArtifactSource}>;
  source?: import('./generation/artifactSource').ArtifactSource;
  id: string;
  workspaceId: string;
  title: string;
  markdown: string;
  version: number;
  updatedAt: string;
  /** The note this summary was written against, and its revision at that time. Null when the workspace has no note. */
  sourceNoteId: string | null;
  sourceNoteVersion: number | null;
}

/** A stored summary plus whether its linked note has changed since. */
export interface ManualSummaryView extends ManualSummary {
  outOfDate: boolean;
}
