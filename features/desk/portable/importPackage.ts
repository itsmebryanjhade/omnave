import { LocalNoteError } from '#note-model';
import { planImport, type ImportPlan, type LocalSnapshot, type PlannedWorkspace } from '#import-plan';
import type { PackageHistory, PackageWorkspace, ValidatedPackage } from '#parse-package';

// Stores a confirmed import plan one workspace at a time. Each workspace is a single all-or-nothing write, so a failure
// or cancel leaves every earlier workspace complete and the failing one absent. Nothing here reads files or the DOM.

export interface ImportBatch { workspace: PackageWorkspace | null; history: PackageHistory }

export interface PortableImportStore {
  /** What the Library holds now (original files need metadata only). */
  snapshot(): Promise<LocalSnapshot>;
  /** One transaction. Throws `LOCAL_CONFLICT`, writing nothing, if an ID or retry key is already taken. */
  write(batch: ImportBatch): Promise<void>;
}

export interface ImportProgress { done: number; total: number; title: string }
export interface ImportOptions { newId: () => string; now: string; onProgress?: (progress: ImportProgress) => void; signal?: AbortSignal }
export interface ImportResult {
  imported: number;
  copies: number;
  unchanged: number;
  historyRecords: number;
  failed: { title: string; error: LocalNoteError } | null;
  cancelled: boolean;
  /** Titles of the workspaces that were not stored because the import stopped. */
  notStored: string[];
}

const historyFor = (history: PackageHistory, workspace: PackageWorkspace): PackageHistory => {
  const sets = new Set(workspace.flashcardSets.map((set) => set.id));
  const quizzes = new Set(workspace.quizzes.map((quiz) => quiz.id));
  return {
    flashcardSessions: history.flashcardSessions.filter((row) => sets.has(row.setId)),
    flashcardEvents: history.flashcardEvents.filter((row) => sets.has(row.setId)),
    quizAttempts: history.quizAttempts.filter((row) => quizzes.has(row.quizId)),
  };
};
const countHistory = (history: PackageHistory) => history.flashcardSessions.length + history.flashcardEvents.length + history.quizAttempts.length;

/** `plan` is the one the learner confirmed; `incoming` is only used to re-plan a workspace whose IDs were taken meanwhile. */
export async function importPackage(incoming: ValidatedPackage, plan: ImportPlan, store: PortableImportStore, options: ImportOptions): Promise<ImportResult> {
  const result: ImportResult = { imported: 0, copies: 0, unchanged: 0, historyRecords: 0, failed: null, cancelled: false, notStored: [] };
  const total = plan.workspaces.length;

  const commit = async (planned: PlannedWorkspace, history: PackageHistory) => {
    const workspace = planned.outcome === 'unchanged' ? null : planned.workspace;
    if (workspace || countHistory(history)) await store.write({ workspace, history });
    result.historyRecords += countHistory(history);
    if (planned.outcome === 'created') result.imported += 1;
    else if (planned.outcome === 'conflict-copy') result.copies += 1;
    else result.unchanged += 1;
  };

  for (let index = 0; index < total; index += 1) {
    const planned = plan.workspaces[index];
    options.onProgress?.({ done: index, total, title: planned.workspace.title });
    if (options.signal?.aborted) {
      result.cancelled = true;
      result.notStored = plan.workspaces.slice(index).map((item) => item.workspace.title);
      return result;
    }
    try {
      try { await commit(planned, historyFor(plan.history, planned.workspace)); }
      catch (error) {
        if (!(error instanceof LocalNoteError) || error.code !== 'LOCAL_CONFLICT') throw error;
        // Something with these IDs appeared since the preview (another tab): decide again from what is there now.
        const source = incoming.workspaces.find((workspace) => workspace.id === planned.sourceId) as PackageWorkspace;
        const again = planImport(await store.snapshot(), { ...incoming, workspaces: [source] }, options.newId, options.now);
        await commit(again.workspaces[0], historyFor(again.history, again.workspaces[0].workspace));
      }
    } catch (error) {
      result.failed = { title: planned.workspace.title, error: error instanceof LocalNoteError ? error : new LocalNoteError('IMPORT_FAILED', 'This item could not be stored.') };
      result.notStored = plan.workspaces.slice(index + 1).map((item) => item.workspace.title);
      return result;
    }
  }
  options.onProgress?.({ done: total, total, title: '' });
  return result;
}
