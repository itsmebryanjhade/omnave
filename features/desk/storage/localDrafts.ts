import { groupDraftJobs, normalizeDraftBatch, type DraftBatchInput, type DraftCardRecord, type DraftJob, type StoredDraftBatch } from '#draft-batch';
import { read, transaction } from '#local-db';
import { isValidNoteId, LocalNoteError } from '#note-model';

// AI draft batches on this device: kept until the learner accepts or discards them. Local only: nothing here talks to
// the network, and drafts are never part of a study package or the Library listing.

export interface LocalDraftStorage {
  /** Stores a batch the first time it arrives; a repeat (a retry) changes nothing, so the learner's edits are never overwritten. */
  receiveBatch(input: DraftBatchInput): Promise<boolean>;
  saveEdits(jobId: string, batchIndex: number, cards: DraftCardRecord[]): Promise<void>;
  listJobs(): Promise<DraftJob[]>;
  discardJob(jobId: string): Promise<void>;
}

type Stored = StoredDraftBatch & { libraryId: string };

export function createLocalDrafts(libraryId: string): LocalDraftStorage {
  return {
    receiveBatch(input) {
      const batch = normalizeDraftBatch(input, new Date().toISOString());
      return transaction<boolean>(['aiDrafts'], 'readwrite', (tx, result, abort) => {
        const store = tx.objectStore('aiDrafts');
        read(store.get([libraryId, batch.id]), (existing: Stored | undefined) => {
          if (existing) { result(false); return; }
          store.add({ ...batch, libraryId });
          result(true);
        }, abort);
      });
    },
    saveEdits(jobId, batchIndex, cards) {
      return transaction<void>(['aiDrafts'], 'readwrite', (tx, result, abort) => {
        const store = tx.objectStore('aiDrafts');
        read(store.get([libraryId, `${jobId}:${batchIndex}`]), (existing: Stored | undefined) => {
          if (!existing) throw new LocalNoteError('DRAFT_NOT_FOUND', 'These drafts are no longer on this device.', 404);
          const { libraryId: _scope, createdAt, id: _id, ...rest } = existing;
          void _scope; void _id;
          const next = normalizeDraftBatch({ ...rest, cards }, createdAt);
          store.put({ ...next, libraryId });
          result(undefined);
        }, abort);
      });
    },
    listJobs() {
      return transaction<DraftJob[]>(['aiDrafts'], 'readonly', (tx, result, abort) => {
        read(tx.objectStore('aiDrafts').index('library').getAll(libraryId), (rows: Stored[]) => {
          result(groupDraftJobs(rows.map(({ libraryId: _scope, ...batch }) => (void _scope, batch))));
        }, abort);
      });
    },
    discardJob(jobId) {
      if (!isValidNoteId(jobId)) return Promise.reject(new LocalNoteError('INVALID_DRAFT_BATCH', 'The draft ID is not valid.'));
      return transaction<void>(['aiDrafts'], 'readwrite', (tx, result, abort) => {
        const store = tx.objectStore('aiDrafts');
        read(store.index('job').getAllKeys([libraryId, jobId]), (keys: IDBValidKey[]) => {
          for (const key of keys) store.delete(key);
          result(undefined);
        }, abort);
      });
    },
  };
}
