import { openDatabase, read, transaction } from '#local-db';
import { applyLocalNoteSave, isValidNoteId, LocalNoteError, normalizeNoteInput } from '#note-model';
import { exportNoteBackup, parseNoteBackup, planRestore, type RestoreOutcome } from '#note-backup';
import { createLocalActivity, createLocalFlashcards, createLocalImports, createLocalLibrary, createLocalPortable, createLocalQuizzes, createLocalSummaries, type LocalActivityStorage, type LocalLibraryStorage, type LocalPortableStorage } from '#local-study';
import type { FlashcardStorage } from './flashcardStorage';
import type { QuizStorage } from './quizStorage';
import type { SummaryStorage } from './summaryStorage';
import type { ImportStorage } from '#import-service';
import { createLocalDrafts, type LocalDraftStorage } from '#local-drafts';
import { createStudyDraftStorage, type StudyDraftStorage } from '#study-draft-storage';
import { createWorkspaceSources, type WorkspaceSourceStorage } from '#workspace-source-storage';
import { attachmentFields } from '#workspace-sources';
import { createLocalRegeneration, type RegenerationStorage } from '#local-regeneration';
import type { CreateNoteInput, NoteSource, SaveNoteInput, WorkspaceDetail, WorkspaceSummary } from '../types';

export interface DeskNoteStore {
  listRecentWorkspaces(limit?: number): Promise<WorkspaceSummary[]>;
  createNoteWorkspace(input?: CreateNoteInput): Promise<WorkspaceDetail>;
  getWorkspace(id: string): Promise<WorkspaceDetail>;
  saveNote(input: SaveNoteInput): Promise<NoteSource>;
  /** Local library only: manual flashcards stored on this device. Hosted mode uses the account API. */
  flashcards?: FlashcardStorage;
  /** Local library only: manual quizzes and attempts stored on this device. */
  quizzes?: QuizStorage;
  /** Local library only: manual summaries stored on this device. */
  summaries?: SummaryStorage;
  /** Local library only: lists everything stored on this device. */
  library?: LocalLibraryStorage;
  /** Local library only: flashcard ratings and quiz attempts recorded on this device. */
  activity?: LocalActivityStorage;
  /** Local library only: imported documents (originals and conversion state). */
  imports?: ImportStorage;
  /** Local library only: exports selected workspaces as a portable study package. */
  portable?: LocalPortableStorage;
  /** Local library only: AI draft batches kept on this device until reviewed. */
  drafts?: LocalDraftStorage;
  generation?: StudyDraftStorage;
  attachments?: WorkspaceSourceStorage;
  regeneration?: RegenerationStorage;
  /** Local library only: what restoring this note would do, without writing. */
  previewRestore?(note: WorkspaceDetail): Promise<RestoreResult>;
  /** Local library only: validates again, then commits the restore atomically. */
  restoreNote?(note: WorkspaceDetail): Promise<RestoreResult>;
}

export interface RestoreResult { workspaceId: string; outcome: RestoreOutcome }

type StoredWorkspace = WorkspaceDetail & { libraryId: string };
const LIBRARY_ID_KEY = 'activeLibraryId';

function toWorkspace(row: StoredWorkspace): WorkspaceDetail {
  return {
    id: row.id, title: row.title, updatedAt: row.updatedAt,
    lastOpenedTab: row.lastOpenedTab, sourceType: row.sourceType, note: row.note,
    ...attachmentFields(row),
  };
}

export async function getOrCreateLocalLibraryId(): Promise<string> {
  return transaction(['metadata', 'workspaces'], 'readwrite', (tx, result, abort) => {
    const metadata = tx.objectStore('metadata');
    read(metadata.get(LIBRARY_ID_KEY), (id: unknown) => {
      if (id !== undefined) {
        if (!isValidNoteId(id)) throw new LocalNoteError('INVALID_LIBRARY_ID', 'The saved local Library identity could not be read.', 503);
        result(id);
        return;
      }
      read(tx.objectStore('workspaces').count(), count => {
        if (count > 0) throw new LocalNoteError('LOCAL_LIBRARY_ID_MISSING', 'The local Library identity is missing. Existing notes have been preserved.', 503);
        const libraryId = crypto.randomUUID();
        metadata.add(libraryId, LIBRARY_ID_KEY);
        result(libraryId);
      }, abort);
    }, abort);
  });
}

function restore(libraryId: string, input: WorkspaceDetail, write: boolean) {
  const incoming = parseNoteBackup(exportNoteBackup(input)); // same limits as importing a file
  return transaction<RestoreResult>(['workspaces'], write ? 'readwrite' : 'readonly', (tx, result, abort) => {
    const workspaces = tx.objectStore('workspaces');
    read(workspaces.get([libraryId, incoming.id]), (byWorkspace: StoredWorkspace | undefined) => {
      read(workspaces.index('source').get([libraryId, incoming.note!.id]), (bySource: StoredWorkspace | undefined) => {
        const plan = planRestore({
          incoming,
          byWorkspaceId: byWorkspace && toWorkspace(byWorkspace),
          bySourceId: bySource && toWorkspace(bySource),
          newId: () => crypto.randomUUID(),
          now: new Date().toISOString(),
        });
        if (write && plan.workspace) workspaces.add({ ...plan.workspace, libraryId });
        result({ workspaceId: plan.workspaceId, outcome: plan.outcome });
      }, abort);
    }, abort);
  });
}

export async function openLocalNotes(libraryId: string): Promise<DeskNoteStore> {
  if (!isValidNoteId(libraryId)) throw new LocalNoteError('INVALID_LIBRARY_ID', 'Invalid local Library ID');
  const database = await openDatabase();
  database.close();

  return {
    flashcards: createLocalFlashcards(libraryId),
    quizzes: createLocalQuizzes(libraryId),
    summaries: createLocalSummaries(libraryId),
    library: createLocalLibrary(libraryId),
    activity: createLocalActivity(libraryId),
    imports: createLocalImports(libraryId),
    portable: createLocalPortable(libraryId),
    drafts: createLocalDrafts(libraryId),
    generation: createStudyDraftStorage(libraryId),
    attachments: createWorkspaceSources(libraryId),
    regeneration: createLocalRegeneration(libraryId),
    async listRecentWorkspaces(limit = 8) {
      const count = Number.isFinite(limit) ? Math.min(50, Math.max(1, Math.trunc(limit))) : 8;
      return transaction<WorkspaceSummary[]>(['workspaces'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('workspaces').index('library').getAll(libraryId), (rows: StoredWorkspace[]) => {
          result(rows.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt) || a.id.localeCompare(b.id))
            .slice(0, count).map(({ id, title, updatedAt, lastOpenedTab, sourceType }) => ({ id, title, updatedAt, lastOpenedTab, sourceType })));
        }, abort);
      });
    },
    async createNoteWorkspace(input = {}) {
      const { title, markdown } = normalizeNoteInput(input);
      const id = crypto.randomUUID();
      const updatedAt = new Date().toISOString();
      const workspace: WorkspaceDetail = {
        id, title, updatedAt, lastOpenedTab: 'note', sourceType: 'note',
        note: { id: crypto.randomUUID(), workspaceId: id, title, markdown, version: 1, updatedAt },
      };
      return transaction<WorkspaceDetail>(['workspaces'], 'readwrite', (tx, result) => {
        tx.objectStore('workspaces').add({ ...workspace, libraryId });
        result(workspace);
      });
    },
    async getWorkspace(id) {
      if (!isValidNoteId(id)) throw new LocalNoteError('INVALID_WORKSPACE_ID', 'Invalid workspace ID');
      return transaction<WorkspaceDetail>(['workspaces'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('workspaces').get([libraryId, id]), (row: StoredWorkspace | undefined) => {
          if (!row) throw new LocalNoteError('WORKSPACE_NOT_FOUND', 'Local note workspace not found', 404);
          result(toWorkspace(row));
        }, abort);
      });
    },
    async previewRestore(note) {
      const { workspaceId, outcome } = await restore(libraryId, note, false);
      return { workspaceId, outcome };
    },
    async restoreNote(note) {
      const { workspaceId, outcome } = await restore(libraryId, note, true);
      return { workspaceId, outcome };
    },
    async saveNote(input) {
      if (!input || !isValidNoteId(input.sourceId)) throw new LocalNoteError('INVALID_SOURCE_ID', 'Invalid source ID');
      return transaction<NoteSource>(['workspaces'], 'readwrite', (tx, result, abort) => {
        const workspaces = tx.objectStore('workspaces');
        read(workspaces.index('source').get([libraryId, input.sourceId]), (row: StoredWorkspace | undefined) => {
          if (!row) throw new LocalNoteError('SOURCE_NOT_FOUND', 'Local note source not found', 404);
          const updated = applyLocalNoteSave(toWorkspace(row), input, new Date().toISOString());
          workspaces.put({ ...updated, libraryId });
          result(updated.note!);
        }, abort);
      });
    },
  };
}
