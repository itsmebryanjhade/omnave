import type { ManualSummary, ManualSummaryView, SaveNoteInput } from '../types';

/** Manual summaries stored on this device. Hosted mode has none, so the Summary tab stays unavailable there. */
export interface SummaryStorage {
  getForWorkspace(workspaceId: string): Promise<ManualSummaryView | null>;
  create(workspaceId: string, input?: { title?: string; markdown?: string }): Promise<ManualSummaryView>;
  /** Shaped like a note save so the existing editor and autosave can drive it; `sourceId` is the summary ID. */
  save(input: SaveNoteInput): Promise<ManualSummary>;
  /** The learner confirms the summary still stands after its note changed. */
  keepAsIs(summaryId: string): Promise<ManualSummaryView>;
  remove(summaryId: string): Promise<void>;
}
