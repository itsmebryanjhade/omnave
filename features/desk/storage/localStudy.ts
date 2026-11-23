import { read, transaction } from '#local-db';
import { buildReviewEvent, completeReviewSession, normalizeFlashcardSet } from '#flashcard-logic';
import { isValidNoteId, LocalNoteError } from '#note-model';
import { buildQuizAttempt, normalizeQuiz } from '#quiz-logic';
import { buildSummary, isSummaryOutOfDate, markSummaryCurrent, normalizeSummaryInput } from '#summary-logic';
import { applyImportOutcome, titleFromFileName, type ImportOutcome } from '#import-logic';
import type { ImportStorage, StoredOriginal } from '#import-service';
import { buildActivity, type ActivityRecord } from '#local-activity';
import { exportPackage, type ExportOptions, type ExportResult, type ExportSource } from '#portable-export';
import type { LocalSnapshot } from '#import-plan';
import type { PortableImportStore } from '#import-package';
import { buildLocalLibraryEntries, type LocalLibraryData, type LocalLibraryEntry } from '#local-library';
import { applyVersionedSave } from '#study-model';
import { normalizeArtifactSource } from '#artifact-source';
import { assertSourceRefsResolve } from '#source-revisions';
import type { ManualFlashcardSet } from '../flashcards/model';
import type { SavedManualQuiz } from '../quizzes/model';
import type { FlashcardReviewEventRecord, FlashcardReviewSessionRecord, ManualSummary, ManualSummaryView, QuizAttemptRecord, WorkspaceDetail, WorkspaceSummary } from '../types';
import type { FlashcardStorage } from './flashcardStorage';
import type { QuizStorage } from './quizStorage';
import type { SummaryStorage } from './summaryStorage';

/** The local Library listing. Hosted mode lists through the account API instead. */
export interface LocalLibraryStorage { load(): Promise<LocalLibraryEntry[]> }

/** Time-ordered study activity on this device. */
export interface LocalActivityStorage { load(): Promise<ActivityRecord[]> }

type Scoped<T> = T & { libraryId: string };
type StoredSet = Scoped<ManualFlashcardSet>;
type StoredWorkspace = Scoped<WorkspaceSummary & { note: null }>;

function strip<T>(row: Scoped<T>): T {
  const { libraryId, ...rest } = row;
  void libraryId;
  return rest as unknown as T;
}

function requireRow<T>(row: T | undefined, code: string, message: string): T {
  if (!row) throw new LocalNoteError(code, message, 404);
  return row;
}

function requireId(id: unknown, code: string) {
  if (!isValidNoteId(id)) throw new LocalNoteError(code, 'Invalid ID');
}

/** Manual flashcards, review sessions, and events in the local Library. Every write is one IndexedDB transaction. */
export function createLocalFlashcards(libraryId: string): FlashcardStorage {
  return {
    async createSet(rawTitle, rawCards, rawSource) {
      const { title, cards } = normalizeFlashcardSet(rawTitle, rawCards);
      const now = new Date().toISOString();
      const workspace: WorkspaceSummary = { id: crypto.randomUUID(), title, updatedAt: now, lastOpenedTab: 'flashcards', sourceType: null };
      const source = normalizeArtifactSource(rawSource);
      assertSourceRefsResolve(cards,source);
      const set: ManualFlashcardSet = { id: crypto.randomUUID(), workspaceId: workspace.id, title, version: 1, cards, updatedAt: now, ...(source ? { source } : {}) };
      return transaction(['workspaces', 'flashcardSets'], 'readwrite', (tx, result) => {
        tx.objectStore('workspaces').add({ ...workspace, note: null, libraryId });
        tx.objectStore('flashcardSets').add({ ...set, libraryId });
        result({ workspace, set });
      });
    },

    async listSets(workspaceId) {
      requireId(workspaceId, 'INVALID_WORKSPACE_ID');
      return transaction<Array<{ id: string }>>(['flashcardSets'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('flashcardSets').index('workspace').getAll([libraryId, workspaceId]), (rows: StoredSet[]) => {
          result(rows.map(({ id }) => ({ id })));
        }, abort);
      });
    },

    async getSet(setId) {
      requireId(setId, 'INVALID_SET_ID');
      return transaction<ManualFlashcardSet>(['flashcardSets'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('flashcardSets').get([libraryId, setId]), (row: StoredSet | undefined) => {
          result(strip(requireRow(row, 'FLASHCARD_SET_NOT_FOUND', 'Flashcard set not found.')));
        }, abort);
      });
    },

    async saveSet(setId, input) {
      requireId(setId, 'INVALID_SET_ID');
      const { title, cards } = normalizeFlashcardSet(input?.title, input?.cards);
      return transaction<ManualFlashcardSet>(['workspaces', 'flashcardSets'], 'readwrite', (tx, result, abort) => {
        const sets = tx.objectStore('flashcardSets');
        const workspaces = tx.objectStore('workspaces');
        read(sets.get([libraryId, setId]), (row: StoredSet | undefined) => {
          const current = requireRow(row, 'FLASHCARD_SET_NOT_FOUND', 'Flashcard set not found.');
          const updated = applyVersionedSave(current, input.expectedVersion, { title, cards }, new Date().toISOString());
          assertSourceRefsResolve(cards,current.source);
          sets.put(updated);
          read(workspaces.get([libraryId, current.workspaceId]), (workspace: StoredWorkspace | undefined) => {
            if (workspace) workspaces.put({ ...workspace, title, updatedAt: updated.updatedAt });
            result(strip(updated));
          }, abort);
        }, abort);
      });
    },

    async startSession(setId) {
      requireId(setId, 'INVALID_SET_ID');
      return transaction<FlashcardReviewSessionRecord>(['flashcardSets', 'flashcardSessions'], 'readwrite', (tx, result, abort) => {
        read(tx.objectStore('flashcardSets').get([libraryId, setId]), (row: StoredSet | undefined) => {
          const set = requireRow(row, 'FLASHCARD_SET_NOT_FOUND', 'Flashcard set not found.');
          if (set.cards.length === 0) throw new LocalNoteError('FLASHCARD_SET_EMPTY', 'Add a card before starting review.');
          const session: FlashcardReviewSessionRecord = { id: crypto.randomUUID(), setId, startedAt: new Date().toISOString(), completedAt: null };
          tx.objectStore('flashcardSessions').add({ ...session, libraryId });
          result(session);
        }, abort);
      });
    },

    async recordEvent(sessionId, input) {
      requireId(sessionId, 'INVALID_SESSION_ID');
      requireId(input?.cardId, 'INVALID_CARD_ID');
      return transaction<FlashcardReviewEventRecord>(['flashcardSessions', 'flashcardSets', 'flashcardEvents'], 'readwrite', (tx, result, abort) => {
        const events = tx.objectStore('flashcardEvents');
        read(tx.objectStore('flashcardSessions').get([libraryId, sessionId]), (sessionRow: Scoped<FlashcardReviewSessionRecord> | undefined) => {
          const session = strip(requireRow(sessionRow, 'FLASHCARD_SESSION_NOT_FOUND', 'Flashcard session not found.'));
          read(tx.objectStore('flashcardSets').get([libraryId, session.setId]), (setRow: StoredSet | undefined) => {
            const set = strip(requireRow(setRow, 'FLASHCARD_SET_NOT_FOUND', 'Flashcard set not found.'));
            read(events.index('idempotency').get([libraryId, input.idempotencyKey]), (existing: Scoped<FlashcardReviewEventRecord> | undefined) => {
              const built = buildReviewEvent({
                session, set, input, existing: existing && strip(existing), newId: () => crypto.randomUUID(), now: new Date().toISOString(),
              });
              if (built.created) events.add({ ...built.event, libraryId });
              result(built.event);
            }, abort);
          }, abort);
        }, abort);
      });
    },

    async completeSession(sessionId) {
      requireId(sessionId, 'INVALID_SESSION_ID');
      return transaction<FlashcardReviewSessionRecord>(['flashcardSessions', 'flashcardSets', 'flashcardEvents'], 'readwrite', (tx, result, abort) => {
        const sessions = tx.objectStore('flashcardSessions');
        read(sessions.get([libraryId, sessionId]), (sessionRow: Scoped<FlashcardReviewSessionRecord> | undefined) => {
          const session = strip(requireRow(sessionRow, 'FLASHCARD_SESSION_NOT_FOUND', 'Flashcard session not found.'));
          read(tx.objectStore('flashcardSets').get([libraryId, session.setId]), (setRow: StoredSet | undefined) => {
            const set = strip(requireRow(setRow, 'FLASHCARD_SET_NOT_FOUND', 'Flashcard set not found.'));
            read(tx.objectStore('flashcardEvents').index('session').getAll([libraryId, sessionId]), (rows: Scoped<FlashcardReviewEventRecord>[]) => {
              const done = completeReviewSession(session, set, rows.map(strip), new Date().toISOString());
              if (done !== session) sessions.put({ ...done, libraryId });
              result(done);
            }, abort);
          }, abort);
        }, abort);
      });
    },
  };
}

type StoredQuiz = Scoped<SavedManualQuiz>;
type StoredAnyWorkspace = Scoped<WorkspaceSummary & { note: unknown }>;

/** Manual quizzes and finished attempts in the local Library. Every write is one IndexedDB transaction. */
export function createLocalQuizzes(libraryId: string): QuizStorage {
  return {
    kind: 'local',

    async createQuiz(input) {
      const normalized = normalizeQuiz(input);
      assertSourceRefsResolve(normalized.questions,undefined);
      const quizId = isValidNoteId(normalized.id) ? normalized.id : crypto.randomUUID();
      const attachTo = input.workspaceId ?? null;
      if (attachTo) requireId(attachTo, 'INVALID_WORKSPACE_ID');
      const now = new Date().toISOString();
      return transaction(['workspaces', 'quizzes'], 'readwrite', (tx, result, abort) => {
        const workspaces = tx.objectStore('workspaces');
        const quizzes = tx.objectStore('quizzes');
        const save = (workspace: WorkspaceSummary) => {
          const quiz: SavedManualQuiz = { ...normalized, id: quizId, workspaceId: workspace.id, version: 1, updatedAt: now };
          quizzes.add({ ...quiz, libraryId });
          result({ workspace, quiz });
        };
        if (!attachTo) {
          const workspace: WorkspaceSummary = { id: crypto.randomUUID(), title: normalized.title, updatedAt: now, lastOpenedTab: 'quiz', sourceType: null };
          workspaces.add({ ...workspace, note: null, libraryId });
          save(workspace);
          return;
        }
        read(workspaces.get([libraryId, attachTo]), (row: StoredAnyWorkspace | undefined) => {
          const found = requireRow(row, 'MANUAL_QUIZ_WORKSPACE_NOT_FOUND', 'Workspace not found.');
          read(quizzes.index('workspace').count([libraryId, attachTo]), (count) => {
            if (count > 0) throw new LocalNoteError('MANUAL_QUIZ_ALREADY_EXISTS', 'This workspace already has a practice quiz.', 409);
            save({ id: found.id, title: found.title, updatedAt: found.updatedAt, lastOpenedTab: found.lastOpenedTab, sourceType: found.sourceType });
          }, abort);
        }, abort);
      });
    },

    async getQuizForWorkspace(workspaceId) {
      requireId(workspaceId, 'INVALID_WORKSPACE_ID');
      return transaction<SavedManualQuiz | null>(['quizzes'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('quizzes').index('workspace').getAll([libraryId, workspaceId]), (rows: StoredQuiz[]) => {
          result(rows[0] ? strip(rows[0]) : null);
        }, abort);
      });
    },

    async getQuiz(quizId) {
      requireId(quizId, 'INVALID_QUIZ_ID');
      return transaction<SavedManualQuiz>(['quizzes'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('quizzes').get([libraryId, quizId]), (row: StoredQuiz | undefined) => {
          result(strip(requireRow(row, 'MANUAL_QUIZ_NOT_FOUND', 'Quiz not found.')));
        }, abort);
      });
    },

    async saveQuiz(quizId, input) {
      requireId(quizId, 'INVALID_QUIZ_ID');
      const { title, questions } = normalizeQuiz({ ...input, id: quizId });
      return transaction<SavedManualQuiz>(['workspaces', 'quizzes'], 'readwrite', (tx, result, abort) => {
        const quizzes = tx.objectStore('quizzes');
        const workspaces = tx.objectStore('workspaces');
        read(quizzes.get([libraryId, quizId]), (row: StoredQuiz | undefined) => {
          const current = requireRow(row, 'MANUAL_QUIZ_NOT_FOUND', 'Quiz not found.');
          const updated = applyVersionedSave(current, input.expectedVersion, { title, questions }, new Date().toISOString());
          assertSourceRefsResolve(questions,current.source);
          quizzes.put(updated);
          read(workspaces.get([libraryId, current.workspaceId]), (workspace: StoredAnyWorkspace | undefined) => {
            // A quiz-only workspace is named after its quiz; a note keeps its own title.
            if (workspace && !workspace.note) workspaces.put({ ...workspace, title, updatedAt: updated.updatedAt });
            result(strip(updated));
          }, abort);
        }, abort);
      });
    },

    async recordAttempt(input) {
      requireId(input?.quizId, 'INVALID_QUIZ_ID');
      return transaction<QuizAttemptRecord>(['quizzes', 'quizAttempts'], 'readwrite', (tx, result, abort) => {
        const attempts = tx.objectStore('quizAttempts');
        read(tx.objectStore('quizzes').get([libraryId, input.quizId]), (row: StoredQuiz | undefined) => {
          const quiz = strip(requireRow(row, 'MANUAL_QUIZ_NOT_FOUND', 'Quiz not found.'));
          read(attempts.index('idempotency').get([libraryId, input.idempotencyKey]), (existing: Scoped<QuizAttemptRecord> | undefined) => {
            const built = buildQuizAttempt({ quiz, input, existing: existing && strip(existing), newId: () => crypto.randomUUID(), now: new Date().toISOString() });
            if (built.created) attempts.add({ ...built.attempt, libraryId });
            result(built.attempt);
          }, abort);
        }, abort);
      });
    },

    async countAttempts(quizId) {
      requireId(quizId, 'INVALID_QUIZ_ID');
      return transaction<number>(['quizAttempts'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('quizAttempts').index('quiz').count([libraryId, quizId]), result, abort);
      });
    },
  };
}

type StoredSummary = Scoped<ManualSummary>;

function noteInfo(workspace: { note?: { id: string; version: number } | null } | undefined) {
  return workspace?.note ? { id: workspace.note.id, version: workspace.note.version } : null;
}

/** Manual summaries in the local Library. Every write is one IndexedDB transaction. */
export function createLocalSummaries(libraryId: string): SummaryStorage {
  const view = (summary: ManualSummary, noteVersion: number | null): ManualSummaryView => (
    { ...summary, outOfDate: isSummaryOutOfDate(summary, noteVersion) }
  );
  return {
    async getForWorkspace(workspaceId) {
      requireId(workspaceId, 'INVALID_WORKSPACE_ID');
      return transaction<ManualSummaryView | null>(['summaries', 'workspaces'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('summaries').index('workspace').getAll([libraryId, workspaceId]), (rows: StoredSummary[]) => {
          if (!rows[0]) { result(null); return; }
          const summary = strip(rows[0]);
          read(tx.objectStore('workspaces').get([libraryId, workspaceId]), (workspace: StoredAnyWorkspace | undefined) => {
            result(view(summary, noteInfo(workspace as { note?: { id: string; version: number } | null } | undefined)?.version ?? null));
          }, abort);
        }, abort);
      });
    },

    async create(workspaceId, input = {}) {
      requireId(workspaceId, 'INVALID_WORKSPACE_ID');
      return transaction<ManualSummaryView>(['summaries', 'workspaces'], 'readwrite', (tx, result, abort) => {
        const summaries = tx.objectStore('summaries');
        read(tx.objectStore('workspaces').get([libraryId, workspaceId]), (workspace: StoredAnyWorkspace | undefined) => {
          const found = requireRow(workspace, 'WORKSPACE_NOT_FOUND', 'Workspace not found.');
          read(summaries.index('workspace').count([libraryId, workspaceId]), (count) => {
            if (count > 0) throw new LocalNoteError('SUMMARY_ALREADY_EXISTS', 'This workspace already has a summary.', 409);
            const note = noteInfo(found as { note?: { id: string; version: number } | null });
            const summary = buildSummary({ workspaceId, input, note, newId: () => crypto.randomUUID(), now: new Date().toISOString() });
            summaries.add({ ...summary, libraryId });
            result(view(summary, note?.version ?? null));
          }, abort);
        }, abort);
      });
    },

    async save(input) {
      requireId(input?.sourceId, 'INVALID_SUMMARY_ID');
      const { title, markdown } = normalizeSummaryInput({ title: input.title, markdown: input.markdown });
      return transaction<ManualSummary>(['summaries'], 'readwrite', (tx, result, abort) => {
        const summaries = tx.objectStore('summaries');
        read(summaries.get([libraryId, input.sourceId]), (row: StoredSummary | undefined) => {
          const current = requireRow(row, 'SUMMARY_NOT_FOUND', 'Summary not found.');
          const updated = applyVersionedSave(current, input.expectedVersion, { title, markdown }, new Date().toISOString());
          summaries.put(updated);
          result(strip(updated));
        }, abort);
      });
    },

    async keepAsIs(summaryId) {
      requireId(summaryId, 'INVALID_SUMMARY_ID');
      return transaction<ManualSummaryView>(['summaries', 'workspaces'], 'readwrite', (tx, result, abort) => {
        const summaries = tx.objectStore('summaries');
        read(summaries.get([libraryId, summaryId]), (row: StoredSummary | undefined) => {
          const current = requireRow(row, 'SUMMARY_NOT_FOUND', 'Summary not found.');
          read(tx.objectStore('workspaces').get([libraryId, current.workspaceId]), (workspace: StoredAnyWorkspace | undefined) => {
            const noteVersion = noteInfo(workspace as { note?: { id: string; version: number } | null } | undefined)?.version ?? null;
            const kept = markSummaryCurrent(strip(current), noteVersion);
            summaries.put({ ...kept, libraryId });
            result(view(kept, noteVersion));
          }, abort);
        }, abort);
      });
    },

    async remove(summaryId) {
      requireId(summaryId, 'INVALID_SUMMARY_ID');
      return transaction<void>(['summaries'], 'readwrite', (tx, result) => {
        tx.objectStore('summaries').delete([libraryId, summaryId]);
        result(undefined);
      });
    },
  };
}

/** Everything the local Library page lists, read in one transaction so counts and titles agree. */
export function createLocalLibrary(libraryId: string): LocalLibraryStorage {
  return {
    async load() {
      return transaction<LocalLibraryEntry[]>(['workspaces', 'flashcardSets', 'quizzes'], 'readonly', (tx, result, abort) => {
        const data: Partial<LocalLibraryData> = {};
        const done = () => {
          if (data.workspaces && data.flashcardSets && data.quizzes) result(buildLocalLibraryEntries(data as LocalLibraryData));
        };
        read(tx.objectStore('workspaces').index('library').getAll(libraryId), (rows: LocalLibraryData['workspaces']) => { data.workspaces = rows; done(); }, abort);
        read(tx.objectStore('flashcardSets').index('library').getAll(libraryId), (rows: LocalLibraryData['flashcardSets']) => { data.flashcardSets = rows; done(); }, abort);
        read(tx.objectStore('quizzes').index('library').getAll(libraryId), (rows: LocalLibraryData['quizzes']) => { data.quizzes = rows; done(); }, abort);
      });
    },
  };
}

/** Study activity (flashcard ratings and finished quiz attempts) for Progress to read later. No UI uses it yet. */
export function createLocalActivity(libraryId: string): LocalActivityStorage {
  return {
    async load() {
      return transaction<ActivityRecord[]>(['flashcardEvents', 'quizAttempts'], 'readonly', (tx, result, abort) => {
        const data: { events?: FlashcardReviewEventRecord[]; attempts?: QuizAttemptRecord[] } = {};
        const done = () => { if (data.events && data.attempts) result(buildActivity({ events: data.events, attempts: data.attempts })); };
        read(tx.objectStore('flashcardEvents').index('library').getAll(libraryId), (rows: FlashcardReviewEventRecord[]) => { data.events = rows; done(); }, abort);
        read(tx.objectStore('quizAttempts').index('library').getAll(libraryId), (rows: QuizAttemptRecord[]) => { data.attempts = rows; done(); }, abort);
      });
    },
  };
}

// Every screen opens its own local store, but a running import must be seen by all of them, so the import store (and the
// service keyed on it) is shared per library for the whole session.
const importStores = new Map<string, ImportStorage>();

/** Imported documents: the immutable original plus the workspace whose note holds the converted Markdown. */
export function createLocalImports(libraryId: string): ImportStorage {
  const shared = importStores.get(libraryId);
  if (shared) return shared;
  const created = buildLocalImports(libraryId);
  importStores.set(libraryId, created);
  return created;
}

function buildLocalImports(libraryId: string): ImportStorage {
  const update = (workspaceId: string, outcome: ImportOutcome) => transaction<void>(['workspaces'], 'readwrite', (tx, result, abort) => {
    const workspaces = tx.objectStore('workspaces');
    read(workspaces.get([libraryId, workspaceId]), (row: StoredAnyWorkspace | undefined) => {
      const current = requireRow(row, 'WORKSPACE_NOT_FOUND', 'Workspace not found.');
      const updated = applyImportOutcome(strip(current as never) as unknown as WorkspaceDetail, outcome, new Date().toISOString());
      workspaces.put({ ...updated, libraryId });
      result(undefined);
    }, abort);
  });

  return {
    async createImport({ importKey, fileName, size, fileType, blob }) {
      requireId(importKey, 'INVALID_IMPORT_KEY');
      const now = new Date().toISOString();
      return transaction<WorkspaceDetail>(['workspaces', 'originals'], 'readwrite', (tx, result, abort) => {
        const workspaces = tx.objectStore('workspaces');
        read(tx.objectStore('originals').get([libraryId, importKey]), (existing: { workspaceId: string } | undefined) => {
          if (existing) {
            // The same selection was submitted again: hand back what the first submission created.
            read(workspaces.get([libraryId, existing.workspaceId]), (row: StoredAnyWorkspace | undefined) => {
              result(strip(requireRow(row, 'WORKSPACE_NOT_FOUND', 'Workspace not found.') as never) as unknown as WorkspaceDetail);
            }, abort);
            return;
          }
          const workspaceId = crypto.randomUUID();
          const title = titleFromFileName(fileName);
          const workspace: WorkspaceDetail = {
            id: workspaceId, title, updatedAt: now, lastOpenedTab: 'note', sourceType: 'upload',
            note: {
              id: crypto.randomUUID(), workspaceId, title, markdown: '', version: 1, updatedAt: now,
              conversionStatus: 'pending', conversionErrorCode: null, conversionMessage: null, originalFileName: fileName,
            },
          };
          tx.objectStore('originals').add({ libraryId, id: importKey, workspaceId, fileName, fileType, size, blob, createdAt: now });
          workspaces.add({ ...workspace, libraryId });
          result(workspace);
        }, abort);
      });
    },
    markProcessing: (workspaceId) => update(workspaceId, { kind: 'processing' }),
    complete: (workspaceId, markdown) => update(workspaceId, { kind: 'completed', markdown }),
    fail: (workspaceId, failure) => update(workspaceId, { kind: 'failed', ...failure }),
    async getOriginal(workspaceId) {
      requireId(workspaceId, 'INVALID_WORKSPACE_ID');
      return transaction<StoredOriginal | null>(['originals'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('originals').index('workspace').getAll([libraryId, workspaceId]), (rows: Array<StoredOriginal & { libraryId: string }>) => {
          const row = rows[0];
          result(row ? { fileName: row.fileName, fileType: row.fileType, size: row.size, blob: row.blob } : null);
        }, abort);
      });
    },
  };
}

/** Export of selected workspaces as a study package. All rows are read in one transaction, so a package never mixes revisions. */
export interface LocalPortableStorage extends PortableImportStore {
  exportWorkspaces(workspaceIds: string[], options: ExportOptions): Promise<ExportResult>;
}

export function createLocalPortable(libraryId: string): LocalPortableStorage {
  const stores = ['workspaces', 'flashcardSets', 'flashcardSessions', 'flashcardEvents', 'quizzes', 'quizAttempts', 'summaries', 'originals'] as const;
  const readSource = () => transaction<ExportSource>([...stores], 'readonly', (tx, result, abort) => {
    const rows: Partial<Record<(typeof stores)[number], unknown[]>> = {};
    for (const name of stores) {
      read(tx.objectStore(name).index('library').getAll(libraryId), (found: unknown[]) => {
        rows[name] = found;
        if (stores.every((store) => rows[store])) {
          result({ libraryId, ...rows } as unknown as ExportSource);
        }
      }, abort);
    }
  });
  return {
    async exportWorkspaces(workspaceIds, options) {
      return exportPackage(await readSource(), workspaceIds, options);
    },
    async snapshot() {
      const { libraryId: _library, ...rows } = await readSource();
      void _library;
      return rows as unknown as LocalSnapshot;
    },
    // `add`, never `put`: a taken ID or retry key aborts the whole transaction (LOCAL_CONFLICT) instead of overwriting.
    write({ workspace, history }) {
      return transaction<void>([...stores], 'readwrite', (tx, result) => {
        const add = (name: (typeof stores)[number], row: object) => tx.objectStore(name).add({ ...row, libraryId });
        if (workspace) {
          const { flashcardSets, quizzes, summaries, originals, ...row } = workspace;
          add('workspaces', row);
          flashcardSets.forEach((set) => add('flashcardSets', set));
          quizzes.forEach((quiz) => add('quizzes', quiz));
          summaries.forEach((summary) => add('summaries', summary));
          originals.forEach(({ bytes, ...meta }) => add('originals', { ...meta, blob: new Blob([bytes as BlobPart], { type: meta.fileType }) }));
        }
        history.flashcardSessions.forEach((row) => add('flashcardSessions', row));
        history.flashcardEvents.forEach((row) => add('flashcardEvents', row));
        history.quizAttempts.forEach((row) => add('quizAttempts', row));
        result(undefined);
      });
    },
  };
}
