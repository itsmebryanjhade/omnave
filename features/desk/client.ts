import type {
  CreateNoteInput,
  NoteSource,
  FlashcardReviewEventRecord,
  FlashcardReviewSessionRecord,
  SaveNoteInput,
  WorkspaceDetail,
  WorkspaceSummary,
} from './types';
import type { FlashcardRating, ManualFlashcard, ManualFlashcardSet } from './flashcards/model';
import type { ManualQuiz, SavedManualQuiz } from './quizzes/model';

export class DeskApiError extends Error {
  readonly status: number;
  readonly code: string;

  constructor(message: string, status: number, code: string) {
    super(message);
    this.name = 'DeskApiError';
    this.status = status;
    this.code = code;
  }
}

export async function listRecentWorkspaces(limit = 8): Promise<WorkspaceSummary[]> {
  const res = await fetch(`/api/workspaces?limit=${encodeURIComponent(limit)}`);
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const code = data?.error?.code ?? 'REQUEST_FAILED';
    const message = data?.error?.message ?? `Request failed with status ${res.status}`;
    throw new DeskApiError(message, res.status, code);
  }
  const data = await res.json();
  return data.workspaces;
}

export async function createNoteWorkspace(input?: CreateNoteInput): Promise<WorkspaceDetail> {
  const res = await fetch('/api/workspaces', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input ?? {}),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const code = data?.error?.code ?? 'REQUEST_FAILED';
    const message = data?.error?.message ?? `Request failed with status ${res.status}`;
    throw new DeskApiError(message, res.status, code);
  }
  const data = await res.json();
  return data.workspace;
}

export async function getWorkspace(workspaceId: string): Promise<WorkspaceDetail> {
  const res = await fetch(`/api/workspaces/${encodeURIComponent(workspaceId)}`);
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const code = data?.error?.code ?? 'REQUEST_FAILED';
    const message = data?.error?.message ?? `Request failed with status ${res.status}`;
    throw new DeskApiError(message, res.status, code);
  }
  const data = await res.json();
  return data.workspace;
}

export async function saveNote(input: SaveNoteInput): Promise<NoteSource> {
  const { sourceId, expectedVersion, title, markdown } = input;
  const res = await fetch(`/api/sources/${encodeURIComponent(sourceId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ expectedVersion, title, markdown }),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => null);
    const code = data?.error?.code ?? 'REQUEST_FAILED';
    const message = data?.error?.message ?? `Request failed with status ${res.status}`;
    throw new DeskApiError(message, res.status, code);
  }
  const data = await res.json();
  return data.note;
}

export interface UploadCreationResult {
  workspace: WorkspaceSummary;
  source: { id: string; workspaceId: string; originalFilePath: string; conversionStatus: string | null };
}

export async function createUploadWorkspace(input: {
  idempotencyKey: string;
  fileName: string;
  fileSize: number;
  fileType: string;
}): Promise<UploadCreationResult> {
  return flashcardRequest<UploadCreationResult>('/api/uploads', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
}

export async function startUploadConversion(sourceId: string): Promise<{ status: string; code?: string }> {
  return flashcardRequest(`/api/uploads/${encodeURIComponent(sourceId)}/convert`, { method: 'POST' });
}

export async function retryUploadConversion(sourceId: string): Promise<{ status: string; code?: string }> {
  return flashcardRequest(`/api/uploads/${encodeURIComponent(sourceId)}/retry`, { method: 'POST' });
}

export async function getManualQuizForWorkspace(workspaceId: string): Promise<SavedManualQuiz | null> {
  const data = await flashcardRequest<{ quiz: SavedManualQuiz | null }>(
    `/api/manual-quizzes?workspaceId=${encodeURIComponent(workspaceId)}`,
  );
  return data.quiz;
}

export async function getManualQuiz(quizId: string): Promise<SavedManualQuiz> {
  const data = await flashcardRequest<{ quiz: SavedManualQuiz }>(`/api/manual-quizzes/${encodeURIComponent(quizId)}`);
  return data.quiz;
}

export async function createManualQuiz(input: ManualQuiz & { workspaceId?: string | null }): Promise<{ workspace: WorkspaceSummary; quiz: SavedManualQuiz }> {
  const data = await flashcardRequest<{ workspace: WorkspaceSummary; quiz: SavedManualQuiz }>('/api/manual-quizzes', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...input, quizId: input.id }),
  });
  return data;
}

export async function saveManualQuiz(quizId: string, input: ManualQuiz & { expectedVersion: number }): Promise<SavedManualQuiz> {
  const data = await flashcardRequest<{ quiz: SavedManualQuiz }>(`/api/manual-quizzes/${encodeURIComponent(quizId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return data.quiz;
}

export async function deleteManualQuiz(quizId: string): Promise<boolean> {
  const data = await flashcardRequest<{ workspaceDeleted: boolean }>(`/api/manual-quizzes/${encodeURIComponent(quizId)}`, { method: 'DELETE' });
  return data.workspaceDeleted;
}

async function flashcardRequest<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, init);
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new DeskApiError(
      data?.error?.message ?? `Request failed with status ${res.status}`,
      res.status,
      data?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return data as T;
}

export async function createManualFlashcardSet(title: string, cards: ManualFlashcard[]) {
  return flashcardRequest<{ workspace: WorkspaceSummary; set: ManualFlashcardSet }>('/api/flashcard-sets', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, cards }),
  });
}

export async function listManualFlashcardSets(workspaceId: string): Promise<Array<{ id: string }>> {
  const data = await flashcardRequest<{ sets: Array<{ id: string }> }>(
    `/api/flashcard-sets?workspaceId=${encodeURIComponent(workspaceId)}`,
  );
  return data.sets;
}

export async function getManualFlashcardSet(setId: string): Promise<ManualFlashcardSet> {
  const data = await flashcardRequest<{ set: ManualFlashcardSet }>(`/api/flashcard-sets/${encodeURIComponent(setId)}`);
  return data.set;
}

export async function saveManualFlashcardSet(
  setId: string,
  input: { expectedVersion: number; title: string; cards: ManualFlashcard[] },
): Promise<ManualFlashcardSet> {
  const data = await flashcardRequest<{ set: ManualFlashcardSet }>(`/api/flashcard-sets/${encodeURIComponent(setId)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  return data.set;
}

export async function startFlashcardReviewSession(setId: string): Promise<FlashcardReviewSessionRecord> {
  const data = await flashcardRequest<{ session: FlashcardReviewSessionRecord }>(
    `/api/flashcard-sets/${encodeURIComponent(setId)}/sessions`, { method: 'POST' },
  );
  return data.session;
}

export async function recordFlashcardReviewEvent(
  sessionId: string,
  input: { cardId: string; rating: FlashcardRating; idempotencyKey: string },
): Promise<FlashcardReviewEventRecord> {
  const data = await flashcardRequest<{ event: FlashcardReviewEventRecord }>(
    `/api/flashcard-review-sessions/${encodeURIComponent(sessionId)}/events`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(input),
    },
  );
  return data.event;
}

export async function completeFlashcardReviewSession(sessionId: string): Promise<FlashcardReviewSessionRecord> {
  const data = await flashcardRequest<{ session: FlashcardReviewSessionRecord }>(
    `/api/flashcard-review-sessions/${encodeURIComponent(sessionId)}/complete`, { method: 'POST' },
  );
  return data.session;
}
