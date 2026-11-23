import { checkQuota, isExpired, isStalePending, isVisibleToOwner, TransferError, validateTransferInput, type TransferInput, type TransferRecord } from '#transfer-rules';

// Account transfer of one study package. The service holds the rules; a store (Supabase in production, a fake in tests)
// does the reads and writes for one signed-in account, so another account's rows are simply not reachable.

export interface TransferRow extends TransferRecord, TransferInput {
  storagePath: string;
  completedAt: string | null;
}

export interface TransferStore {
  listOwn(): Promise<TransferRow[]>;
  getOwn(id: string): Promise<TransferRow | null>;
  insert(input: TransferInput): Promise<TransferRow>;
  markReady(id: string): Promise<TransferRow>;
  deleteRow(id: string): Promise<void>;
  removeObject(path: string): Promise<void>;
  signUpload(path: string): Promise<{ path: string; token: string; signedUrl: string }>;
  signDownload(path: string, seconds: number): Promise<string>;
}

const notFound = () => new TransferError('TRANSFER_NOT_FOUND', 'Transfer not found.', 404);

export const toPublic = (row: TransferRow) => ({
  id: row.id, fileName: row.fileName, sizeBytes: row.sizeBytes, sha256: row.sha256, schemaVersion: row.schemaVersion,
  workspaceCount: row.workspaceCount, recordCount: row.recordCount, originalCount: row.originalCount,
  includesHistory: row.includesHistory, status: row.status, createdAt: row.createdAt, expiresAt: row.expiresAt,
});

/**
 * Removes the owner's expired and abandoned transfers, object first and row second, so a failure never leaves a row
 * pointing at nothing or a file nobody can see. A failure here must not block the request that triggered it; the next call retries.
 */
async function sweep(store: TransferStore, rows: TransferRow[], now: Date): Promise<TransferRow[]> {
  const kept: TransferRow[] = [];
  for (const row of rows) {
    if (!isExpired(row, now) && !isStalePending(row, now)) { kept.push(row); continue; }
    try {
      await store.removeObject(row.storagePath);
      await store.deleteRow(row.id);
    } catch { /* retried on the next list or send */ }
  }
  return kept;
}

export async function createTransfer(store: TransferStore, raw: unknown, now: Date) {
  const input = validateTransferInput(raw);
  const active = await sweep(store, await store.listOwn(), now);
  checkQuota(active, input.sizeBytes);
  const row = await store.insert(input);
  try {
    return { transfer: toPublic(row), upload: await store.signUpload(row.storagePath) };
  } catch (error) {
    await store.deleteRow(row.id).catch(() => undefined);
    throw error;
  }
}

export async function completeTransfer(store: TransferStore, id: string, now: Date) {
  const row = await store.getOwn(id);
  if (!row || isExpired(row, now)) throw notFound();
  if (row.status === 'ready') return toPublic(row);
  return toPublic(await store.markReady(id));
}

export async function listTransfers(store: TransferStore, now: Date) {
  const rows = await sweep(store, await store.listOwn(), now);
  return rows.filter((row) => isVisibleToOwner(row, now)).map(toPublic);
}

export async function downloadTransfer(store: TransferStore, id: string, now: Date, seconds: number) {
  const row = await store.getOwn(id);
  if (!row || !isVisibleToOwner(row, now)) throw notFound();
  return { url: await store.signDownload(row.storagePath, seconds), sha256: row.sha256, sizeBytes: row.sizeBytes, fileName: row.fileName };
}

export async function deleteTransfer(store: TransferStore, id: string) {
  const row = await store.getOwn(id);
  if (!row) throw notFound();
  try {
    await store.removeObject(row.storagePath);
    await store.deleteRow(row.id);
  } catch {
    throw new TransferError('TRANSFER_DELETE_FAILED', 'The transfer could not be deleted completely. Try again.', 502);
  }
}
