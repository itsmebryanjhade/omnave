import { isValidNoteId, LocalNoteError, MAX_MARKDOWN_LENGTH, MAX_TITLE_LENGTH } from '#note-model';
import { attachmentFields, normalizeAttachedSources } from '#workspace-sources';
import type { NoteSource, WorkspaceDetail } from '../types';

export const MAX_BACKUP_BYTES = 5 * 1024 * 1024;
const FORMAT = 'omnave-note';
const COPY_SUFFIX = ' (restored copy)';

const fail = (code: string, message: string) => new LocalNoteError(code, message);

function manualNote(workspace: WorkspaceDetail) {
  const note = workspace?.note;
  if (workspace?.sourceType !== 'note' || !note) {
    throw fail('BACKUP_UNSUPPORTED', 'Only manual notes can be backed up. Documents, cards, and quizzes are not included.');
  }
  return { workspace, note };
}

/** Writes only the allowed manual-note fields, never other records or internal state. */
export function exportNoteBackup(source: WorkspaceDetail): string {
  const { workspace, note } = manualNote(source);
  return JSON.stringify({
    format: FORMAT,
    schemaVersion: 1,
    workspace: {
      id: workspace.id, title: workspace.title, updatedAt: workspace.updatedAt, lastOpenedTab: 'note', sourceType: 'note',
      ...attachmentFields(workspace),
      note: { id: note.id, workspaceId: note.workspaceId, title: note.title, markdown: note.markdown, version: note.version, updatedAt: note.updatedAt },
    },
  });
}

export function validDate(value: unknown): value is string {
  return typeof value === 'string' && !Number.isNaN(Date.parse(value));
}

/** The rules every stored note must meet, shared by note backups and study packages. Returns only the allowed fields. */
export function validateNoteRecord(
  w: Record<string, unknown>, n: Record<string, unknown>, invalid: (why: string) => Error, extra: Array<keyof NoteSource> = [],
): NoteSource {
  if (!isValidNoteId(w.id) || !isValidNoteId(n.id) || n.workspaceId !== w.id) throw invalid('its IDs do not match');
  if (typeof n.version !== 'number' || !Number.isSafeInteger(n.version) || n.version < 1 || n.version === Number.MAX_SAFE_INTEGER) throw invalid('its revision is not valid');
  if (typeof w.title !== 'string' || typeof n.title !== 'string' || w.title.length > MAX_TITLE_LENGTH || n.title.length > MAX_TITLE_LENGTH) throw invalid('the title is missing or too long');
  if (typeof n.markdown !== 'string' || n.markdown.length > MAX_MARKDOWN_LENGTH) throw invalid('the note text is missing or too long');
  if (!validDate(w.updatedAt) || !validDate(n.updatedAt)) throw invalid('its dates are not valid');
  const note: NoteSource = { id: n.id, workspaceId: w.id, title: n.title, markdown: n.markdown, version: n.version, updatedAt: n.updatedAt };
  for (const key of extra) if (n[key] !== undefined) (note as unknown as Record<string, unknown>)[key] = n[key];
  return note;
}

/** Validates untrusted text and returns a fresh object holding only the allowed fields. */
export function parseNoteBackup(text: string): WorkspaceDetail {
  if (typeof text !== 'string') throw fail('BACKUP_CORRUPT', 'The backup could not be read.');
  if (text.length > MAX_BACKUP_BYTES || new TextEncoder().encode(text).length > MAX_BACKUP_BYTES) {
    throw fail('BACKUP_TOO_LARGE', 'This backup is larger than 5 MiB, so it was not opened.');
  }
  let data: unknown;
  try { data = JSON.parse(text); } catch { throw fail('BACKUP_CORRUPT', 'The backup could not be read. It may be damaged.'); }
  const root = data as { format?: unknown; schemaVersion?: unknown; workspace?: Record<string, unknown> };
  if (!root || typeof root !== 'object' || root.format !== FORMAT || root.schemaVersion !== 1 || !root.workspace || typeof root.workspace !== 'object') {
    throw fail('BACKUP_UNSUPPORTED', 'This is not an Omnave note backup, or it is from a newer version.');
  }
  const w = root.workspace;
  const n = w.note as Record<string, unknown> | null | undefined;
  const invalid = (why: string) => fail('BACKUP_INVALID', `The backup is not valid: ${why}.`);
  if (w.sourceType !== 'note' || !n || typeof n !== 'object') throw invalid('it does not contain a manual note');
  const note = validateNoteRecord(w, n, invalid);
  return { id: note.workspaceId, title: w.title as string, updatedAt: w.updatedAt as string, lastOpenedTab: 'note', sourceType: 'note', note, ...attachmentFields({id:note.workspaceId,attachedSources:w.attachedSources,sourcesVersion:w.sourcesVersion}) };
}

export type RestoreOutcome = 'created' | 'unchanged' | 'conflict-copy';

const same = (a: WorkspaceDetail, b: WorkspaceDetail) =>
  a.title === b.title && a.updatedAt === b.updatedAt && a.note?.id === b.note?.id && a.note?.title === b.note?.title &&
  a.note?.markdown === b.note?.markdown && a.note?.version === b.note?.version && a.note?.updatedAt === b.note?.updatedAt &&
  JSON.stringify(normalizeAttachedSources(a.attachedSources,a.id)) === JSON.stringify(normalizeAttachedSources(b.attachedSources,b.id));

/** Decides a restore from what the library already holds; the store applies it atomically. */
export function planRestore(args: {
  incoming: WorkspaceDetail;
  byWorkspaceId: WorkspaceDetail | undefined;
  bySourceId: WorkspaceDetail | undefined;
  newId: () => string;
  now: string;
}): { outcome: RestoreOutcome; workspaceId: string; workspace?: WorkspaceDetail } {
  const { incoming, byWorkspaceId, bySourceId, newId, now } = args;
  if (!byWorkspaceId && !bySourceId) return { outcome: 'created', workspaceId: incoming.id, workspace: incoming };
  if (byWorkspaceId && same(byWorkspaceId, incoming) && bySourceId?.id === byWorkspaceId.id) {
    return { outcome: 'unchanged', workspaceId: byWorkspaceId.id };
  }
  const id = newId();
  const title = incoming.title.slice(0, MAX_TITLE_LENGTH - COPY_SUFFIX.length) + COPY_SUFFIX;
  return {
    outcome: 'conflict-copy',
    workspaceId: id,
    workspace: {
      id, title, updatedAt: now, lastOpenedTab: 'note', sourceType: 'note',
      ...attachmentFields(incoming),
      note: { id: newId(), workspaceId: id, title, markdown: incoming.note!.markdown, version: 1, updatedAt: now },
    },
  };
}

export function backupFileName(workspace: Pick<WorkspaceDetail, 'title'>): string {
  const slug = workspace.title.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40);
  return slug ? `omnave-note-${slug}.json` : 'omnave-note.json';
}
