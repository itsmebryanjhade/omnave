import { LocalNoteError } from '#note-model';

// Pure schema and revision rules for the local Library. The IndexedDB layer applies them.

export const DATABASE_VERSION = 5;

export interface IndexSpec { name: string; keyPath: string | string[]; unique?: boolean }
export interface StoreSpec { name: string; since: 1 | 2 | 3 | 4 | 5; keyPath?: string[]; indexes: IndexSpec[] }

const LIBRARY: IndexSpec = { name: 'library', keyPath: 'libraryId' };
const WORKSPACE: IndexSpec = { name: 'workspace', keyPath: ['libraryId', 'workspaceId'] };
const IDEMPOTENCY: IndexSpec = { name: 'idempotency', keyPath: ['libraryId', 'idempotencyKey'], unique: true };
const scoped = (name: string, indexes: IndexSpec[], since: 2 | 3 | 4 | 5 = 2): StoreSpec => ({ name, since, keyPath: ['libraryId', 'id'], indexes: [LIBRARY, ...indexes] });

/** Order matters: v1 stores first, and an older database only ever receives the stores newer than its version. */
export const STORE_SPECS: StoreSpec[] = [
  { name: 'metadata', since: 1, indexes: [] },
  {
    name: 'workspaces', since: 1, keyPath: ['libraryId', 'id'],
    indexes: [LIBRARY, { name: 'source', keyPath: ['libraryId', 'note.id'], unique: true }],
  },
  scoped('flashcardSets', [WORKSPACE]),
  scoped('flashcardSessions', [{ name: 'set', keyPath: ['libraryId', 'setId'] }]),
  scoped('flashcardEvents', [{ name: 'session', keyPath: ['libraryId', 'sessionId'] }, IDEMPOTENCY]),
  scoped('quizzes', [WORKSPACE]),
  scoped('quizAttempts', [{ name: 'quiz', keyPath: ['libraryId', 'quizId'] }, IDEMPOTENCY]),
  scoped('summaries', [WORKSPACE]),
  scoped('originals', [WORKSPACE]),
  scoped('aiDrafts', [{ name: 'job', keyPath: ['libraryId', 'jobId'] }], 3),
  scoped('studyDrafts', [WORKSPACE], 4),
  scoped('regenerationDrafts', [WORKSPACE], 5),
];

/** Stores an upgrade from `oldVersion` must create. Existing stores are never recreated. */
export function storesToCreate(oldVersion: number): StoreSpec[] {
  return STORE_SPECS.filter((spec) => spec.since > oldVersion);
}

/** Same revision rule as notes: compare, bump once, never let changes rewrite identity or revision. */
export function applyVersionedSave<T extends { version: number; updatedAt: string }>(
  current: T,
  expectedVersion: number,
  changes: Partial<T>,
  updatedAt: string,
): T {
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 1) {
    throw new LocalNoteError('INVALID_VERSION', 'Expected version must be a positive safe integer');
  }
  if (!Number.isSafeInteger(current.version) || current.version < 1 || current.version === Number.MAX_SAFE_INTEGER) {
    throw new LocalNoteError('INVALID_VERSION', 'The saved revision cannot be incremented safely.');
  }
  if (current.version !== expectedVersion) {
    throw new LocalNoteError('SOURCE_VERSION_CONFLICT', 'This item has been modified by another edit', 409);
  }
  const { id, version, updatedAt: ignoredUpdatedAt, ...allowed } = changes as Record<string, unknown>;
  void id; void version; void ignoredUpdatedAt;
  return { ...current, ...allowed, version: current.version + 1, updatedAt };
}

/** Retries with a key already recorded are duplicates and must not write again. */
export function claimIdempotencyKey(existing: Iterable<string>, key: unknown): 'new' | 'duplicate' {
  if (typeof key !== 'string' || !key.trim() || key.length > 200) {
    throw new LocalNoteError('INVALID_IDEMPOTENCY_KEY', 'A valid retry key is required.');
  }
  for (const known of existing) if (known === key) return 'duplicate';
  return 'new';
}
