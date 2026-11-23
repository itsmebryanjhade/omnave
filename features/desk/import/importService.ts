import { classifyConversionError, cancelledFailure, importErrorCode, tooLongFailure, type ImportFailure } from '#import-errors';
import { fileExtension, validateLocalImport } from '#import-logic';
import { LocalNoteError, MAX_MARKDOWN_LENGTH } from '#note-model';
import type { WorkspaceDetail } from '../types';

// Runs imports in the background, one at a time. It outlives the screen that started an import, so leaving the
// workspace does not stop it. The original is stored before conversion starts and is never modified afterwards.

export interface StoredOriginal { fileName: string; fileType: string; size: number; blob: Blob }

export interface ImportStorage {
  /** Idempotent by `importKey`: a repeat returns the workspace the first call created. */
  createImport(input: { importKey: string; fileName: string; size: number; fileType: string; blob: Blob }): Promise<WorkspaceDetail>;
  /** Also the guard for retry: it refuses a document that already completed. */
  markProcessing(workspaceId: string): Promise<void>;
  complete(workspaceId: string, markdown: string): Promise<void>;
  fail(workspaceId: string, failure: { code: string; message: string }): Promise<void>;
  getOriginal(workspaceId: string): Promise<StoredOriginal | null>;
}

export interface ImportConverter {
  convert(bytes: ArrayBuffer, format?: string): Promise<{ markdown: string }>;
  cancel(): void;
}

export type ImportFile = Blob & { name: string };

const isAbort = (error: unknown) => !!error && typeof error === 'object' && (error as { name?: string }).name === 'AbortError';

export function createImportService(deps: { store: ImportStorage; converter: ImportConverter }) {
  const { store, converter } = deps;
  const active = new Set<string>();
  const cancelled = new Set<string>();
  const listeners = new Set<(workspaceId: string) => void>();
  let current: string | null = null;
  let chain: Promise<void> = Promise.resolve();

  const emit = (workspaceId: string) => listeners.forEach((listener) => listener(workspaceId));

  async function recordFailure(workspaceId: string, failure: ImportFailure) {
    try {
      await store.fail(workspaceId, { code: importErrorCode(failure.status), message: failure.message });
    } catch {
      // A finished document refuses the failure; any other storage error leaves the document retryable.
    }
  }

  async function run(workspaceId: string) {
    current = workspaceId;
    let fileName = '';
    try {
      if (cancelled.has(workspaceId)) return await recordFailure(workspaceId, cancelledFailure());
      const original = await store.getOriginal(workspaceId);
      if (!original) throw new LocalNoteError('ORIGINAL_NOT_FOUND', 'The original file could not be found.', 404);
      fileName = original.fileName;
      await store.markProcessing(workspaceId);
      emit(workspaceId);
      const bytes = await original.blob.arrayBuffer();
      if (cancelled.has(workspaceId)) return await recordFailure(workspaceId, cancelledFailure());
      const native = ['md', 'txt'].includes(fileExtension(fileName));
      const markdown = native
        ? new TextDecoder('utf-8').decode(bytes).replace(/^\uFEFF/, '')
        : (await converter.convert(bytes)).markdown;
      if (markdown.length > MAX_MARKDOWN_LENGTH) return await recordFailure(workspaceId, tooLongFailure(markdown.length));
      await store.complete(workspaceId, markdown);
    } catch (error) {
      await recordFailure(workspaceId, cancelled.has(workspaceId) || isAbort(error) ? cancelledFailure() : classifyConversionError(error, fileName));
    } finally {
      current = null;
      active.delete(workspaceId);
      cancelled.delete(workspaceId);
      emit(workspaceId);
    }
  }

  function enqueue(workspaceId: string) {
    active.add(workspaceId);
    chain = chain.then(() => run(workspaceId));
  }

  return {
    /** Validates, stores the original, creates the workspace, and returns at once; conversion continues in the background. */
    async start(file: ImportFile, options: { importKey?: string } = {}): Promise<{ workspaceId: string }> {
      validateLocalImport({ fileName: file.name, size: file.size });
      const workspace = await store.createImport({
        importKey: options.importKey ?? crypto.randomUUID(), fileName: file.name, size: file.size, fileType: file.type, blob: file,
      });
      if (!active.has(workspace.id) && workspace.note?.conversionStatus === 'pending') enqueue(workspace.id);
      return { workspaceId: workspace.id };
    },

    /** Converts again from the stored original. Refused for a document that already completed. */
    async retry(workspaceId: string): Promise<void> {
      if (active.has(workspaceId)) return;
      await store.markProcessing(workspaceId);
      enqueue(workspaceId);
    },

    cancel(workspaceId: string) {
      if (!active.has(workspaceId)) return;
      cancelled.add(workspaceId);
      if (current === workspaceId) converter.cancel();
    },

    /** True while an import is converting or waiting its turn in this session. */
    isRunning: (workspaceId: string) => active.has(workspaceId),

    async whenIdle() {
      do { await chain; } while (active.size > 0);
    },

    subscribe(listener: (workspaceId: string) => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
  };
}

