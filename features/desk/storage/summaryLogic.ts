import { LocalNoteError, MAX_MARKDOWN_LENGTH, MAX_TITLE_LENGTH } from '#note-model';
import type { ManualSummary } from '../types';

// Pure rules for manual summaries. A summary is the learner's own Markdown linked to a workspace and, when the
// workspace has a note, to the note revision it was written against. Nothing here generates or rewrites text.

const invalid = (message: string) => new LocalNoteError('INVALID_SUMMARY', message);

export function normalizeSummaryInput(input: unknown): { title: string; markdown: string } {
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw invalid('Provide a summary title and text.');
  const { title, markdown } = input as { title?: unknown; markdown?: unknown };
  if (title !== undefined && typeof title !== 'string') throw invalid('The summary title must be text.');
  if (markdown !== undefined && typeof markdown !== 'string') throw invalid('The summary text must be text.');
  const cleanTitle = title?.trim() || 'Summary';
  const text = markdown ?? '';
  if (cleanTitle.length > MAX_TITLE_LENGTH) throw invalid(`Title exceeds maximum allowed length of ${MAX_TITLE_LENGTH} characters`);
  if (text.length > MAX_MARKDOWN_LENGTH) throw invalid(`Summary exceeds maximum allowed size of ${MAX_MARKDOWN_LENGTH} characters`);
  return { title: cleanTitle, markdown: text };
}

export function buildSummary(args: {
  workspaceId: string;
  input: unknown;
  note: { id: string; version: number } | null;
  newId: () => string;
  now: string;
}): ManualSummary {
  const { title, markdown } = normalizeSummaryInput(args.input);
  return {
    id: args.newId(), workspaceId: args.workspaceId, title, markdown, version: 1, updatedAt: args.now,
    sourceNoteId: args.note?.id ?? null, sourceNoteVersion: args.note?.version ?? null,
  };
}

/** Out of date only when the linked note has moved past the revision the summary was written against. */
export function isSummaryOutOfDate(summary: ManualSummary, currentNoteVersion: number | null): boolean {
  return summary.sourceNoteVersion !== null && currentNoteVersion !== null && currentNoteVersion > summary.sourceNoteVersion;
}

/** "Keep as is": the learner confirms the summary still stands. Text, revision and timestamps are untouched. */
export function markSummaryCurrent(summary: ManualSummary, currentNoteVersion: number | null): ManualSummary {
  if (summary.sourceNoteVersion === null || currentNoteVersion === null) return summary;
  return { ...summary, sourceNoteVersion: currentNoteVersion };
}
