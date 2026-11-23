import { isValidNoteId, LocalNoteError, MAX_TITLE_LENGTH } from '#note-model';
import { normalizeArtifactSource, type ArtifactSource } from '#artifact-source';
import { normalizeSourceRefs, assertSourceRefsResolve, type SourceRevisionRef } from '#source-revisions';

// Pure rules for AI draft batches kept on the device until the learner reviews them. A batch is one server response
// (up to 10 cards) for one generation job; it is saved as it arrives so a closed app loses nothing.

export const MAX_DRAFT_BATCH_INDEX = 4;
export const MAX_DRAFT_CARDS_PER_BATCH = 10;
const MAX_SIDE = 4000;

export interface DraftCardRecord { id: string; front: string; back: string; sourceRefs?:SourceRevisionRef[] }
export interface DraftBatchInput { jobId: string; batchIndex: number; workspaceId: string; noteTitle: string; cards: DraftCardRecord[]; source?: ArtifactSource }
export interface StoredDraftBatch extends DraftBatchInput { id: string; createdAt: string }
export interface DraftJob { jobId: string; workspaceId: string; noteTitle: string; createdAt: string; batches: number; cards: Array<DraftCardRecord & { batchIndex: number }>; source?: ArtifactSource }

const invalid = (why: string) => new LocalNoteError('INVALID_DRAFT_BATCH', `The draft batch is not valid: ${why}.`);

/** Returns a fresh object holding only the allowed fields; throws if anything is out of bounds. */
export function normalizeDraftBatch(input: DraftBatchInput, createdAt: string): StoredDraftBatch {
  const { jobId, batchIndex, workspaceId, noteTitle, cards } = input ?? ({} as DraftBatchInput);
  if (!isValidNoteId(jobId) || !isValidNoteId(workspaceId)) throw invalid('an ID is not valid');
  if (!Number.isInteger(batchIndex) || batchIndex < 0 || batchIndex > MAX_DRAFT_BATCH_INDEX) throw invalid('the batch number is not valid');
  if (typeof noteTitle !== 'string' || noteTitle.length > MAX_TITLE_LENGTH) throw invalid('the note title is missing or too long');
  if (!Array.isArray(cards) || cards.length < 1 || cards.length > MAX_DRAFT_CARDS_PER_BATCH) throw invalid('a batch holds 1 to 10 cards');
  const seen = new Set<string>();
  const clean = cards.map((card) => {
    if (!card || typeof card !== 'object' || !isValidNoteId(card.id) || seen.has(card.id.toLowerCase())) throw invalid('a card ID is not valid or repeated');
    seen.add(card.id.toLowerCase());
    if (typeof card.front !== 'string' || typeof card.back !== 'string' || !card.front.trim() || !card.back.trim() || card.front.length > MAX_SIDE || card.back.length > MAX_SIDE) {
      throw invalid('a card side is empty or longer than 4,000 characters');
    }
    return { id: card.id, front: card.front, back: card.back, ...(card.sourceRefs!==undefined?{sourceRefs:normalizeSourceRefs(card.sourceRefs)}:{}) };
  });
  const source = normalizeArtifactSource(input.source);
  assertSourceRefsResolve(clean,source);
  return { id: `${jobId}:${batchIndex}`, jobId, batchIndex, workspaceId, noteTitle, cards: clean, createdAt, ...(source ? { source } : {}) };
}

/** One entry per job, newest first, each with its cards in batch order. */
export function groupDraftJobs(batches: StoredDraftBatch[]): DraftJob[] {
  const jobs = new Map<string, StoredDraftBatch[]>();
  for (const batch of batches) jobs.set(batch.jobId, [...(jobs.get(batch.jobId) ?? []), batch]);
  return [...jobs.values()].map((group) => {
    const ordered = [...group].sort((a, b) => a.batchIndex - b.batchIndex);
    return {
      jobId: ordered[0].jobId, workspaceId: ordered[0].workspaceId, noteTitle: ordered[0].noteTitle,
      createdAt: ordered.map((batch) => batch.createdAt).sort()[0], batches: ordered.length,
      ...(ordered[0].source ? { source: ordered[0].source } : {}),
      cards: ordered.flatMap((batch) => batch.cards.map((card) => ({ ...card, batchIndex: batch.batchIndex }))),
    };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}
