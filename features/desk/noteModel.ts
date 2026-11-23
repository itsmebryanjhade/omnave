import type { CreateNoteInput, SaveNoteInput, WorkspaceDetail } from './types';

export const MAX_TITLE_LENGTH = 255;
export const MAX_MARKDOWN_LENGTH = 500_000;

export class LocalNoteError extends Error {
  readonly code: string;
  readonly status: number;

  constructor(code: string, message: string, status = 400) {
    super(message);
    this.name = 'LocalNoteError';
    this.code = code;
    this.status = status;
  }
}

export function isValidNoteId(value: unknown): value is string {
  return typeof value === 'string' && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

export function normalizeNoteInput(input: CreateNoteInput = {}): Required<CreateNoteInput> {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new LocalNoteError('INVALID_NOTE_INPUT', 'Provide a note title and Markdown text.');
  }
  if (input.title !== undefined && typeof input.title !== 'string') {
    throw new LocalNoteError('INVALID_TITLE', 'The note title must be text.');
  }
  if (input.markdown !== undefined && typeof input.markdown !== 'string') {
    throw new LocalNoteError('INVALID_MARKDOWN', 'The note content must be text.');
  }
  const title = input.title?.trim() || 'Untitled note';
  const markdown = input.markdown ?? '';
  if (title.length > MAX_TITLE_LENGTH) {
    throw new LocalNoteError('TITLE_TOO_LONG', `Title exceeds maximum allowed length of ${MAX_TITLE_LENGTH} characters`);
  }
  if (markdown.length > MAX_MARKDOWN_LENGTH) {
    throw new LocalNoteError('MARKDOWN_TOO_LARGE', `Markdown exceeds maximum allowed size of ${MAX_MARKDOWN_LENGTH} characters`);
  }
  return { title, markdown };
}

export function applyLocalNoteSave(
  workspace: WorkspaceDetail,
  input: SaveNoteInput,
  updatedAt: string,
): WorkspaceDetail {
  if (!input || typeof input !== 'object' || Array.isArray(input)) {
    throw new LocalNoteError('INVALID_NOTE_INPUT', 'Provide a note to save.');
  }
  if (!isValidNoteId(input.sourceId)) {
    throw new LocalNoteError('INVALID_SOURCE_ID', 'Invalid source ID');
  }
  if (!Number.isSafeInteger(input.expectedVersion) || input.expectedVersion < 1) {
    throw new LocalNoteError('INVALID_VERSION', 'Expected version must be a positive safe integer');
  }
  const note = workspace?.note;
  // A converted document is edited like a note; one still converting (or failed) has no text to edit yet.
  const editable = workspace?.sourceType === 'note' || (workspace?.sourceType === 'upload' && note?.conversionStatus === 'completed');
  if (!editable || !note || note.id !== input.sourceId || note.workspaceId !== workspace.id) {
    throw new LocalNoteError('SOURCE_NOT_FOUND', 'Note source not found', 404);
  }
  if (!Number.isSafeInteger(note.version) || note.version < 1 || note.version === Number.MAX_SAFE_INTEGER) {
    throw new LocalNoteError('INVALID_VERSION', 'The saved note revision cannot be incremented safely.');
  }
  if (note.version !== input.expectedVersion) {
    throw new LocalNoteError('SOURCE_VERSION_CONFLICT', 'Note has been modified by another edit', 409);
  }
  const { title, markdown } = normalizeNoteInput(input);
  return {
    ...workspace,
    title,
    updatedAt,
    note: { ...note, title, markdown, version: note.version + 1, updatedAt },
  };
}
