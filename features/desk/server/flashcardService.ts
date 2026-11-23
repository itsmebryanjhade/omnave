import type { FlashcardReviewEventRecord, FlashcardReviewSessionRecord, WorkspaceSummary } from '../types';
import type { FlashcardRating, ManualFlashcard, ManualFlashcardSet } from '../flashcards/model';
import { validateFlashcardSet } from '#flashcard-model';
import type { WorkspaceDbClient } from './workspaceService';

export const MAX_MANUAL_FLASHCARDS = 500;
const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const RATINGS: readonly FlashcardRating[] = ['again', 'hard', 'good', 'easy'];

export class FlashcardServiceError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'FlashcardServiceError';
    this.code = code;
    this.status = status;
  }
}

export interface ManualFlashcardSetSummary {
  id: string;
  workspaceId: string;
  title: string;
  version: number;
  updatedAt: string;
}

export interface CreateManualFlashcardSetResult {
  workspace: WorkspaceSummary;
  set: ManualFlashcardSet;
}

export interface ReviewRatingInput {
  cardId: string;
  rating: FlashcardRating;
  idempotencyKey: string;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function validId(id: string): boolean {
  return UUID_REGEX.test(id);
}

function requireUser(userId: string): void {
  if (!validId(userId)) throw new FlashcardServiceError('INVALID_USER_ID', 'Invalid user ID');
}

function requireId(id: string, field: string): void {
  if (!validId(id)) throw new FlashcardServiceError(`INVALID_${field.toUpperCase()}`, `Invalid ${field}`);
}

function validateSetInput(title: string, cards: ManualFlashcard[]): { title: string; cards: ManualFlashcard[] } {
  const message = validateFlashcardSet(title, cards);
  if (message) throw new FlashcardServiceError('INVALID_FLASHCARD_SET', message);
  if (cards.length > MAX_MANUAL_FLASHCARDS) {
    throw new FlashcardServiceError('INVALID_FLASHCARD_SET', `A set can contain up to ${MAX_MANUAL_FLASHCARDS} cards.`);
  }
  if (cards.some(({ id }) => !validId(id)) || new Set(cards.map(({ id }) => id)).size !== cards.length) {
    throw new FlashcardServiceError('INVALID_FLASHCARD_SET', 'Each card needs a unique valid ID.');
  }
  return { title: title.trim(), cards };
}

function databaseError(error: unknown, fallback = 'DATABASE_ERROR'): FlashcardServiceError {
  const raw = isRecord(error) ? error : {};
  const message = typeof raw.message === 'string' ? raw.message : '';
  const code = typeof raw.code === 'string' ? raw.code : '';

  if (message.includes('FLASHCARD_SET_VERSION_CONFLICT')) {
    return new FlashcardServiceError('FLASHCARD_SET_VERSION_CONFLICT', 'This set changed elsewhere. Reload it before saving.', 409);
  }
  if (message.includes('IDEMPOTENCY_KEY_REUSED')) {
    return new FlashcardServiceError('IDEMPOTENCY_KEY_REUSED', 'This review action conflicts with an earlier request.', 409);
  }
  if (message.includes('SESSION_INCOMPLETE')) {
    return new FlashcardServiceError('SESSION_INCOMPLETE', 'Rate every card before completing this review.', 409);
  }
  if (message.includes('FLASHCARD_SESSION_COMPLETED')) {
    return new FlashcardServiceError('FLASHCARD_SESSION_COMPLETED', 'This review session is already complete.', 409);
  }
  if (message.includes('FLASHCARD_NOT_FOUND')) {
    return new FlashcardServiceError('FLASHCARD_NOT_FOUND', 'Flashcard not found.', 404);
  }
  if (message.includes('FLASHCARD_SET_EMPTY')) {
    return new FlashcardServiceError('FLASHCARD_SET_EMPTY', 'Add a card before starting review.', 400);
  }
  if (message.includes('INVALID_FLASHCARD_RATING')) {
    return new FlashcardServiceError('INVALID_FLASHCARD_RATING', 'Choose a valid rating.', 400);
  }
  if (message.includes('FLASHCARD_SET_NOT_FOUND') || message.includes('FLASHCARD_SESSION_NOT_FOUND') || code === 'P0002') {
    const session = message.includes('SESSION');
    return new FlashcardServiceError(session ? 'FLASHCARD_SESSION_NOT_FOUND' : 'FLASHCARD_SET_NOT_FOUND', 'Flashcard item not found.', 404);
  }
  if (code === '22023' || message.includes('INVALID_') || message.includes('FLASHCARD_ID_CONFLICT')) {
    return new FlashcardServiceError('INVALID_FLASHCARD_SET', 'The flashcard data is invalid.', 400);
  }
  return new FlashcardServiceError(fallback, 'Unable to save flashcard data.', 500);
}

function cardRows(value: unknown): ManualFlashcard[] {
  if (!Array.isArray(value)) throw databaseError(null);
  return value.map((row) => {
    if (!isRecord(row) || typeof row.id !== 'string' || typeof row.front !== 'string' || typeof row.back !== 'string') {
      throw databaseError(null);
    }
    return { id: row.id, front: row.front, back: row.back };
  });
}

function setFromRows(set: unknown, cards: unknown): ManualFlashcardSet {
  if (!isRecord(set) || typeof set.id !== 'string' || typeof set.workspace_id !== 'string' ||
      typeof set.title !== 'string' || typeof set.updated_at !== 'string') throw databaseError(null);
  const version = Number(set.version);
  if (!Number.isSafeInteger(version) || version < 1) throw databaseError(null);
  return {
    id: set.id,
    workspaceId: set.workspace_id,
    title: set.title,
    version,
    cards: cardRows(cards),
    updatedAt: set.updated_at,
  };
}

function sessionFromRow(value: unknown): FlashcardReviewSessionRecord {
  if (!isRecord(value) || typeof value.id !== 'string' || typeof value.set_id !== 'string' || typeof value.started_at !== 'string' ||
      (value.completed_at !== null && typeof value.completed_at !== 'string')) throw databaseError(null);
  return { id: value.id, setId: value.set_id, startedAt: value.started_at, completedAt: value.completed_at };
}

export async function createManualFlashcardSet(
  db: WorkspaceDbClient,
  userId: string,
  input: { title: string; cards: ManualFlashcard[] },
): Promise<CreateManualFlashcardSetResult> {
  requireUser(userId);
  const normalized = validateSetInput(input.title, input.cards);
  const { data, error } = await db.rpc('create_manual_flashcard_set', {
    p_title: normalized.title,
    p_cards: normalized.cards.map(({ id, front, back }) => ({ id, front, back })),
  });
  if (error) throw databaseError(error);
  if (!isRecord(data) || !isRecord(data.workspace)) throw databaseError(null);
  const workspace = data.workspace;
  const set = setFromRows(data.set, data.cards);
  if (typeof workspace.id !== 'string' || typeof workspace.updated_at !== 'string' ||
      typeof workspace.last_opened_tab !== 'string') throw databaseError(null);
  return {
    workspace: {
      id: workspace.id,
      title: set.title,
      updatedAt: workspace.updated_at,
      lastOpenedTab: 'flashcards',
      sourceType: null,
    },
    set,
  };
}

export async function listManualFlashcardSets(
  db: WorkspaceDbClient,
  userId: string,
  workspaceId: string,
): Promise<ManualFlashcardSetSummary[]> {
  requireUser(userId);
  requireId(workspaceId, 'workspace_id');
  const { data, error } = await db.from('manual_flashcard_sets')
    .select('id, workspace_id, title, version, updated_at')
    .eq('user_id', userId).eq('workspace_id', workspaceId)
    .order('updated_at', { ascending: false });
  if (error) throw databaseError(error);
  return (data ?? []).map((row) => ({
    id: row.id,
    workspaceId: row.workspace_id,
    title: row.title,
    version: row.version,
    updatedAt: row.updated_at,
  }));
}

export async function getManualFlashcardSet(
  db: WorkspaceDbClient,
  userId: string,
  setId: string,
): Promise<ManualFlashcardSet | null> {
  requireUser(userId);
  requireId(setId, 'set_id');
  const { data: set, error: setError } = await db.from('manual_flashcard_sets')
    .select('id, workspace_id, title, version, updated_at')
    .eq('user_id', userId).eq('id', setId).maybeSingle();
  if (setError) throw databaseError(setError);
  if (!set) return null;
  const { data: cards, error: cardsError } = await db.from('manual_flashcards')
    .select('id, front, back, position')
    .eq('user_id', userId).eq('set_id', setId).order('position', { ascending: true });
  if (cardsError) throw databaseError(cardsError);
  return setFromRows(set, cards);
}

export async function saveManualFlashcardSet(
  db: WorkspaceDbClient,
  userId: string,
  setId: string,
  input: { expectedVersion: number; title: string; cards: ManualFlashcard[] },
): Promise<ManualFlashcardSet> {
  requireUser(userId);
  requireId(setId, 'set_id');
  if (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1) {
    throw new FlashcardServiceError('INVALID_VERSION', 'Expected version must be a positive integer.');
  }
  const normalized = validateSetInput(input.title, input.cards);
  const { data, error } = await db.rpc('save_manual_flashcard_set', {
    p_set_id: setId,
    p_expected_version: input.expectedVersion,
    p_title: normalized.title,
    p_cards: normalized.cards.map(({ id, front, back }) => ({ id, front, back })),
  });
  if (error) throw databaseError(error);
  if (!isRecord(data)) throw databaseError(null);
  return setFromRows(data.set, data.cards);
}

export async function deleteManualFlashcardSet(db: WorkspaceDbClient, userId: string, setId: string): Promise<boolean> {
  requireUser(userId);
  requireId(setId, 'set_id');
  const { data, error } = await db.rpc('delete_manual_flashcard_set', { p_set_id: setId });
  if (error) throw databaseError(error);
  if (!isRecord(data) || typeof data.workspaceDeleted !== 'boolean') throw databaseError(null);
  return data.workspaceDeleted;
}

export async function startFlashcardReviewSession(
  db: WorkspaceDbClient,
  userId: string,
  setId: string,
): Promise<FlashcardReviewSessionRecord> {
  requireUser(userId);
  requireId(setId, 'set_id');
  const { data, error } = await db.rpc('start_flashcard_review_session', { p_set_id: setId });
  if (error) throw databaseError(error);
  return sessionFromRow(data);
}

export async function recordFlashcardReviewEvent(
  db: WorkspaceDbClient,
  userId: string,
  sessionId: string,
  input: ReviewRatingInput,
): Promise<FlashcardReviewEventRecord> {
  requireUser(userId);
  requireId(sessionId, 'session_id');
  requireId(input.cardId, 'card_id');
  requireId(input.idempotencyKey, 'idempotency_key');
  if (!RATINGS.includes(input.rating)) throw new FlashcardServiceError('INVALID_FLASHCARD_RATING', 'Choose a valid rating.');
  const { data, error } = await db.rpc('record_flashcard_review_event', {
    p_session_id: sessionId,
    p_card_id: input.cardId,
    p_rating: input.rating,
    p_idempotency_key: input.idempotencyKey,
  });
  if (error) throw databaseError(error);
  if (!isRecord(data) || typeof data.id !== 'string' || typeof data.session_id !== 'string' ||
      typeof data.set_id !== 'string' || typeof data.idempotency_key !== 'string' || typeof data.rating !== 'string' ||
      typeof data.front_snapshot !== 'string' || typeof data.back_snapshot !== 'string' || typeof data.created_at !== 'string') {
    throw databaseError(null);
  }
  return {
    id: data.id,
    sessionId: data.session_id,
    setId: data.set_id,
    cardId: typeof data.card_id === 'string' ? data.card_id : null,
    idempotencyKey: data.idempotency_key,
    rating: data.rating as FlashcardRating,
    frontSnapshot: data.front_snapshot,
    backSnapshot: data.back_snapshot,
    createdAt: data.created_at,
  };
}

export async function completeFlashcardReviewSession(
  db: WorkspaceDbClient,
  userId: string,
  sessionId: string,
): Promise<FlashcardReviewSessionRecord> {
  requireUser(userId);
  requireId(sessionId, 'session_id');
  const { data, error } = await db.rpc('complete_flashcard_review_session', { p_session_id: sessionId });
  if (error) throw databaseError(error);
  return sessionFromRow(data);
}
