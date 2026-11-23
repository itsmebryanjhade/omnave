// Cleanup of transfer files that no signed-in request will ever touch again: a deleted account's files, and expired or
// abandoned transfers of accounts that are not active. Files are removed through the Storage API (deleting storage rows with SQL
// would leave the stored bytes behind), always before the database row that points at them.

const BATCH = 100;

export interface AccountObjectStore {
  listPaths(userId: string): Promise<string[]>;
  remove(paths: string[]): Promise<void>;
}

export interface SweepStore {
  findExpired(now: Date, limit: number): Promise<Array<{ id: string; storagePath: string }>>;
  removeObjects(paths: string[]): Promise<void>;
  deleteRows(ids: string[]): Promise<void>;
}

/** Throws rather than continuing, so account deletion never leaves documents behind unnoticed. Returns how many files were removed. */
export async function removeAccountTransfers(store: AccountObjectStore, userId: string): Promise<number> {
  const paths = await store.listPaths(userId);
  if (paths.some((path) => !path.startsWith(`${userId}/`) || path.includes('..'))) {
    throw new Error('TRANSFER_ACCOUNT_CLEANUP_FAILED: a path was outside the account folder');
  }
  for (let index = 0; index < paths.length; index += BATCH) {
    try { await store.remove(paths.slice(index, index + BATCH)); }
    catch (error) { throw new Error(`TRANSFER_ACCOUNT_CLEANUP_FAILED:${error instanceof Error ? error.message : 'unknown'}`); }
  }
  return paths.length;
}

/** A failed batch keeps its rows (so the next sweep retries) and does not stop the batches after it. */
export async function sweepExpiredTransfers(store: SweepStore, now: Date, limit = 500): Promise<{ removed: number; failed: number }> {
  const rows = await store.findExpired(now, limit);
  let removed = 0;
  let failed = 0;
  for (let index = 0; index < rows.length; index += BATCH) {
    const batch = rows.slice(index, index + BATCH);
    try {
      await store.removeObjects(batch.map((row) => row.storagePath));
      await store.deleteRows(batch.map((row) => row.id));
      removed += batch.length;
    } catch {
      failed += batch.length;
    }
  }
  return { removed, failed };
}
