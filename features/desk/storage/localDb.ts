import { LocalNoteError } from '#note-model';
import { DATABASE_VERSION, storesToCreate } from '#study-model';
import { notifyWorkspaceChange } from '#workspace-events';

// Shared IndexedDB plumbing for the authoritative local Library. Kept separate from the disposable cache
// (`lib/offlineStorage.ts`). A failed open or upgrade never resets or clears existing data.

export const DATABASE_NAME = 'omnave-local-library';

export function storageError(error: unknown): LocalNoteError {
  if (error instanceof LocalNoteError) return error;
  if (error instanceof DOMException && error.name === 'QuotaExceededError') {
    return new LocalNoteError('LOCAL_STORAGE_QUOTA_EXCEEDED', 'Device storage is full. Your earlier saved work is unchanged; free some space and try again.', 507);
  }
  if (error instanceof DOMException && error.name === 'ConstraintError') {
    return new LocalNoteError('LOCAL_CONFLICT', 'Something with the same ID or retry key is already stored.', 409);
  }
  return new LocalNoteError('LOCAL_STORAGE_UNAVAILABLE', 'Local storage is unavailable. Keep your unsaved text and try again.', 503);
}

export function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(storageError(undefined));
      return;
    }
    let request: IDBOpenDBRequest;
    try { request = indexedDB.open(DATABASE_NAME, DATABASE_VERSION); }
    catch (error) { reject(storageError(error)); return; }
    let settled = false;
    let upgradeError: unknown;
    request.onupgradeneeded = (event) => {
      try {
        // Only stores newer than the existing version are created; v1 note data is never touched.
        for (const spec of storesToCreate(event.oldVersion)) {
          const store = spec.keyPath
            ? request.result.createObjectStore(spec.name, { keyPath: spec.keyPath })
            : request.result.createObjectStore(spec.name);
          for (const index of spec.indexes) store.createIndex(index.name, index.keyPath, index.unique ? { unique: true } : undefined);
        }
      } catch (error) {
        upgradeError = error;
        request.transaction?.abort();
      }
    };
    request.onblocked = () => {
      settled = true;
      reject(new LocalNoteError('LOCAL_STORAGE_BLOCKED', 'Close older Omnave tabs, then retry opening your local Library.', 503));
    };
    request.onerror = () => { settled = true; reject(storageError(upgradeError ?? request.error)); };
    request.onsuccess = () => {
      const database = request.result;
      database.onversionchange = () => database.close();
      if (settled) database.close();
      else { settled = true; resolve(database); }
    };
  });
}

export async function transaction<T>(
  stores: string[],
  mode: IDBTransactionMode,
  action: (tx: IDBTransaction, result: (value: T) => void, abort: (error: unknown) => void) => void,
): Promise<T> {
  const database = await openDatabase();
  try {
    return await new Promise<T>((resolve, reject) => {
      let tx: IDBTransaction;
      try { tx = database.transaction(stores, mode); }
      catch (error) { reject(storageError(error)); return; }
      let value: T;
      let failure: unknown;
      const abort = (error: unknown) => {
        failure = error;
        try { tx.abort(); }
        catch { reject(storageError(error)); }
      };
      // Request success is not a committed save; acknowledge only the whole transaction.
      tx.oncomplete = () => {if(mode==='readwrite'&&stores.includes('workspaces'))notifyWorkspaceChange();resolve(value);};
      tx.onabort = () => reject(storageError(failure ?? tx.error));
      try { action(tx, result => { value = result; }, abort); }
      catch (error) { abort(error); }
    });
  } finally { database.close(); }
}

export function read<T>(request: IDBRequest<T>, action: (value: T) => void, abort: (error: unknown) => void) {
  request.onsuccess = () => {
    try { action(request.result); }
    catch (error) { abort(error); }
  };
}
