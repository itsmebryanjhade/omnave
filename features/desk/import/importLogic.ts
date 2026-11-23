import { LocalNoteError, MAX_MARKDOWN_LENGTH, MAX_TITLE_LENGTH } from '#note-model';
import type { WorkspaceDetail } from '../types';

// Pure rules for importing a document into the local Library: what is accepted, what the workspace is called, and how a
// conversion outcome changes the stored note. Nothing here touches storage or the converter.

export const MAX_LOCAL_IMPORT_BYTES = 10 * 1024 * 1024;
/** Qualified in the O3.7 spike (PDF, DOCX, PPTX) plus text read natively. Other formats stay in Cloud Library. */
export const LOCAL_IMPORT_EXTENSIONS: ReadonlySet<string> = new Set(['pdf', 'docx', 'pptx', 'md', 'txt']);
const NATIVE_EXTENSIONS = new Set(['md', 'txt']);

const refuse = (code: string, message: string) => new LocalNoteError(code, message);

export function fileExtension(fileName: string): string {
  return fileName.includes('.') ? fileName.split('.').pop()!.toLowerCase() : '';
}

export function validateLocalImport(input: { fileName: string; size: number }): { extension: string; native: boolean } {
  const { fileName, size } = input;
  if (!fileName.trim() || fileName.length > 255 || /[\\/]/.test(fileName)) throw refuse('INVALID_FILE_NAME', 'The file name is not valid.');
  const extension = fileExtension(fileName);
  if (!LOCAL_IMPORT_EXTENSIONS.has(extension)) {
    throw refuse('UNSUPPORTED_FILE_TYPE', 'Choose a PDF, Word (.docx) or PowerPoint (.pptx) file, or a Markdown or text file. Other formats can be converted in Cloud Library.');
  }
  if (!Number.isSafeInteger(size) || size < 1) throw refuse('FILE_EMPTY', 'This file is empty.');
  if (size > MAX_LOCAL_IMPORT_BYTES) throw refuse('FILE_TOO_LARGE', 'Choose a file smaller than 10 MiB. Larger files are not supported on this device yet.');
  return { extension, native: NATIVE_EXTENSIONS.has(extension) };
}

export function titleFromFileName(fileName: string): string {
  const title = fileName.replace(/\.[^.]*$/, '').trim().slice(0, MAX_TITLE_LENGTH);
  return title || 'Imported document';
}

export type ImportOutcome =
  | { kind: 'processing' }
  | { kind: 'completed'; markdown: string }
  | { kind: 'failed'; code: string; message: string };

/** A finished document is never changed by a conversion result, so a late or repeated result cannot overwrite edits. */
export function applyImportOutcome(workspace: WorkspaceDetail, outcome: ImportOutcome, now: string): WorkspaceDetail {
  const note = workspace.note;
  if (workspace.sourceType !== 'upload' || !note) throw refuse('NOT_AN_IMPORT', 'This workspace is not an imported document.');
  if (note.conversionStatus === 'completed') throw new LocalNoteError('IMPORT_ALREADY_COMPLETE', 'This document was already converted.', 409);
  const base = { ...note, updatedAt: now };
  if (outcome.kind === 'processing') {
    return { ...workspace, updatedAt: now, note: { ...base, conversionStatus: 'processing', conversionErrorCode: null, conversionMessage: null } };
  }
  if (outcome.kind === 'failed') {
    return { ...workspace, updatedAt: now, note: { ...base, conversionStatus: 'failed', conversionErrorCode: outcome.code, conversionMessage: outcome.message } };
  }
  if (outcome.markdown.length > MAX_MARKDOWN_LENGTH) throw refuse('MARKDOWN_TOO_LARGE', `Markdown exceeds maximum allowed size of ${MAX_MARKDOWN_LENGTH} characters`);
  return {
    ...workspace, updatedAt: now,
    note: { ...base, markdown: outcome.markdown, version: note.version + 1, conversionStatus: 'completed', conversionErrorCode: null, conversionMessage: null },
  };
}
