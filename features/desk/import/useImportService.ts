'use client';

import { createImportService, type ImportStorage } from './importService';
import { LocalConverter } from './localConverter';
import type { DeskNoteStore } from '../storage/localNotes';

export type ImportService = ReturnType<typeof createImportService>;

// One service per local store for the whole session, so an import keeps running when the learner leaves the screen
// that started it. The converter (and its worker) is created only when the first document needs it.
const services = new WeakMap<ImportStorage, ImportService>();
let converter: LocalConverter | null = null;

export function getImportService(store: ImportStorage): ImportService {
  let service = services.get(store);
  if (!service) {
    service = createImportService({
      store,
      converter: {
        convert: (bytes, format) => (converter ??= new LocalConverter()).convert(bytes, format),
        cancel: () => converter?.cancel(),
      },
    });
    services.set(store, service);
  }
  return service;
}

/** The import service for the local Library, or null where imports are not available (hosted mode). */
export function useImportService(notes: DeskNoteStore): ImportService | null {
  return notes.imports ? getImportService(notes.imports) : null;
}
