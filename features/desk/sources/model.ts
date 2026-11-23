import { isValidNoteId, LocalNoteError, MAX_MARKDOWN_LENGTH, MAX_TITLE_LENGTH } from '#note-model';
import type { WorkspaceDetail } from '../types';

export interface AttachedSource {
  workspaceId: string;
  noteId: string;
  title: string;
  text: string;
  version: number;
}
export const MAX_ATTACHED_SOURCES = 5;
const invalid = (message: string) => new LocalNoteError('INVALID_SOURCE_ATTACHMENT', message);

export function normalizeAttachedSources(raw: unknown, ownerId: string): AttachedSource[] {
  if (raw === undefined) return [];
  if (!Array.isArray(raw) || raw.length > MAX_ATTACHED_SOURCES) throw invalid('Attach up to five sources to this workspace.');
  const seen = new Set<string>();
  let textLength = 0;
  return raw.map((source: AttachedSource) => {
    if (!source || !isValidNoteId(source.workspaceId) || !isValidNoteId(source.noteId) || source.workspaceId === ownerId
      || seen.has(source.workspaceId) || !Number.isSafeInteger(source.version) || source.version < 1
      || typeof source.title !== 'string' || source.title.length > MAX_TITLE_LENGTH
      || typeof source.text !== 'string' || source.text.length > MAX_MARKDOWN_LENGTH) throw invalid('An attached source is invalid or repeated.');
    seen.add(source.workspaceId);
    textLength += source.text.length;
    if (textLength > MAX_MARKDOWN_LENGTH) throw invalid('These sources contain too much text to attach together. Choose fewer or shorter sources.');
    return { workspaceId: source.workspaceId, noteId: source.noteId, title: source.title, text: source.text, version: source.version };
  });
}

export function attachmentFields(raw: { id: string; attachedSources?: unknown; sourcesVersion?: unknown }) {
  const sources = normalizeAttachedSources(raw.attachedSources, raw.id);
  if (raw.sourcesVersion !== undefined && (!Number.isSafeInteger(raw.sourcesVersion) || (raw.sourcesVersion as number) < 0 || raw.sourcesVersion === Number.MAX_SAFE_INTEGER)) throw invalid('The attachment revision is invalid.');
  return raw.attachedSources === undefined && raw.sourcesVersion === undefined ? {} : { attachedSources: sources, sourcesVersion: (raw.sourcesVersion as number | undefined) ?? 0 };
}

export function isAttachable(workspace: WorkspaceDetail): boolean {
  return Boolean(workspace.note && (workspace.sourceType === 'note' || (workspace.sourceType === 'upload' && workspace.note.conversionStatus === 'completed')));
}

export function updateSourceAttachments(
  workspace: WorkspaceDetail, available: WorkspaceDetail[], ids: string[], expectedVersion: number, now: string, refreshId?: string,
): WorkspaceDetail {
  const version = attachmentFields(workspace).sourcesVersion ?? 0;
  if (version >= Number.MAX_SAFE_INTEGER-1) throw invalid('The attachment revision cannot be incremented safely.');
  if (!Number.isSafeInteger(expectedVersion) || expectedVersion < 0 || version !== expectedVersion) throw new LocalNoteError('SOURCE_VERSION_CONFLICT', 'Sources changed in another tab. Reload the source list before saving.', 409);
  if (!Array.isArray(ids) || ids.some(id => !isValidNoteId(id) || id === workspace.id) || new Set(ids).size !== ids.length || ids.length > MAX_ATTACHED_SOURCES) throw invalid('Choose up to five different Library sources, excluding this workspace.');
  if (refreshId !== undefined && !ids.includes(refreshId)) throw invalid('Choose an attached source to update.');
  const existing = new Map(normalizeAttachedSources(workspace.attachedSources, workspace.id).map(source => [source.workspaceId, source]));
  const sources = ids.map(id => {
    const saved = existing.get(id);
    if (saved && id !== refreshId) return saved;
    const source = available.find(candidate => candidate.id === id);
    if (!source || !isAttachable(source)) throw invalid('A selected source is missing or has not finished converting. Your saved sources are unchanged.');
    const note = source.note!;
    return { workspaceId: source.id, noteId: note.id, title: note.title, text: note.markdown, version: note.version };
  });
  return { ...workspace, attachedSources: normalizeAttachedSources(sources, workspace.id), sourcesVersion: version + 1, updatedAt: now };
}
