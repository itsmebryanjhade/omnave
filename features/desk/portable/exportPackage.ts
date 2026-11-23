import { LocalNoteError } from '#note-model';
import { attachmentFields } from '#workspace-sources';
import { PACKAGE_COUNT_LIMITS, createPackage, type PackageManifest } from '#package-model';
import type { ZipInput } from '#portable-zip';

// Builds a study package from rows already read from the local Library. Pure: it never touches storage. The caller reads
// all rows in one transaction, so an export never mixes two revisions of an item, and every record is rebuilt from an
// allowed list of fields so nothing internal (library IDs, unknown fields) can travel in the file.

type Row = Record<string, unknown> & { id: string };

export interface ExportSource {
  libraryId: string;
  workspaces: Array<Row & { note?: Record<string, unknown> | null; sourceType: 'note' | 'upload' | null }>;
  flashcardSets: Row[];
  flashcardSessions: Row[];
  flashcardEvents: Row[];
  quizzes: Row[];
  quizAttempts: Row[];
  summaries: Row[];
  originals: Array<Row & { blob: Blob }>;
}

export interface ExportOptions { includeHistory: boolean; createdAt?: string }
export interface SkippedItem { workspaceId: string; title: string; reason: 'still-converting' | 'needs-attention' }
export interface ExportResult {
  blob: Blob;
  fileName: string;
  counts: PackageManifest['counts'];
  skipped: SkippedItem[];
  missing: string[];
}

const fail = (code: string, message: string) => new LocalNoteError(code, message);
const encoder = new TextEncoder();
const json = (value: unknown) => encoder.encode(JSON.stringify(value));
const pick = <T extends Record<string, unknown>>(row: T, keys: string[]) => Object.fromEntries(keys.map((key) => [key, row[key]])) as Record<string, unknown>;
const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);
const byWhenThenId = (key: string) => (a: Record<string, unknown>, b: Record<string, unknown>) => String(a[key]).localeCompare(String(b[key])) || String(a.id).localeCompare(String(b.id));

const NOTE_FIELDS = ['id', 'workspaceId', 'title', 'markdown', 'version', 'updatedAt'];
const IMPORT_FIELDS = ['conversionStatus', 'conversionErrorCode', 'conversionMessage', 'originalFileName'];
const CARD_FIELDS = ['id', 'front', 'back', 'sourceRefs', 'source'];
const QUESTION_FIELDS = ['id', 'type', 'prompt', 'options', 'correctAnswer', 'explanation', 'difficulty', 'sourceRefs', 'source'];

export async function exportPackage(source: ExportSource, selectedIds: string[], options: ExportOptions): Promise<ExportResult> {
  const selected = [...new Set(selectedIds)];
  if (selected.length > PACKAGE_COUNT_LIMITS.maxWorkspaces) {
    throw fail('PACKAGE_LIMIT', `Select up to ${PACKAGE_COUNT_LIMITS.maxWorkspaces} items at a time, then export again for the rest.`);
  }
  const found = new Map(source.workspaces.filter((workspace) => selected.includes(workspace.id)).map((workspace) => [workspace.id, workspace]));
  const missing = selected.filter((workspaceId) => !found.has(workspaceId));

  const skipped: SkippedItem[] = [];
  const exported = [...found.values()].filter((workspace) => {
    if (workspace.sourceType !== 'upload') return true;
    const status = workspace.note?.conversionStatus;
    if (status === 'completed') return true;
    skipped.push({ workspaceId: workspace.id, title: String(workspace.title), reason: status === 'pending' || status === 'processing' ? 'still-converting' : 'needs-attention' });
    return false;
  }).sort(byId);
  if (exported.length === 0) throw fail('EXPORT_EMPTY', 'Nothing to export: choose at least one item that is ready.');

  const ids = new Set(exported.map((workspace) => workspace.id));
  const inSelection = (row: Row) => ids.has(String(row.workspaceId));
  const sets = source.flashcardSets.filter(inSelection).sort(byId);
  const quizzes = source.quizzes.filter(inSelection).sort(byId);
  const summaries = source.summaries.filter(inSelection).sort(byId);
  const originals = source.originals.filter(inSelection).sort(byId);
  if (originals.length > PACKAGE_COUNT_LIMITS.maxOriginals) {
    throw fail('PACKAGE_LIMIT', `A package can hold up to ${PACKAGE_COUNT_LIMITS.maxOriginals} original documents; select fewer items.`);
  }

  const notes = exported.filter((workspace) => workspace.note).map((workspace) => {
    const note = workspace.note as Record<string, unknown>;
    return workspace.sourceType === 'upload' ? pick(note, [...NOTE_FIELDS, ...IMPORT_FIELDS]) : pick(note, NOTE_FIELDS);
  });
  const files: ZipInput[] = [
    { name: 'records/workspaces.json', data: json(exported.map((workspace) => ({...pick(workspace, ['id', 'title', 'updatedAt', 'lastOpenedTab', 'sourceType']),...attachmentFields({id:workspace.id,attachedSources:workspace.attachedSources,sourcesVersion:workspace.sourcesVersion})}))) },
    { name: 'records/notes.json', data: json(notes) },
    { name: 'records/flashcards.json', data: json(sets.map((set) => ({ ...pick(set, ['id', 'workspaceId', 'title', 'version', 'source']), cards: (set.cards as Row[]).map((card) => pick(card, CARD_FIELDS)), updatedAt: set.updatedAt }))) },
    { name: 'records/quizzes.json', data: json(quizzes.map((quiz) => ({ ...pick(quiz, ['id', 'workspaceId', 'title', 'version', 'source']), questions: (quiz.questions as Row[]).map((question) => pick(question, QUESTION_FIELDS)), updatedAt: quiz.updatedAt }))) },
    { name: 'records/summaries.json', data: json(summaries.map((summary) => pick(summary, ['id', 'workspaceId', 'title', 'markdown', 'version', 'updatedAt', 'sourceNoteId', 'sourceNoteVersion', 'source', 'passages']))) },
    { name: 'records/originals.json', data: json(originals.map((original) => ({ ...pick(original, ['id', 'workspaceId', 'fileName', 'fileType', 'size', 'createdAt']), path: `originals/${original.id}` }))) },
  ];

  if (options.includeHistory) {
    const setIds = new Set(sets.map((set) => set.id));
    const quizIds = new Set(quizzes.map((quiz) => quiz.id));
    files.push({
      name: 'records/history.json',
      data: json({
        flashcardSessions: source.flashcardSessions.filter((row) => setIds.has(String(row.setId))).sort(byWhenThenId('startedAt')).map((row) => pick(row, ['id', 'setId', 'startedAt', 'completedAt'])),
        flashcardEvents: source.flashcardEvents.filter((row) => setIds.has(String(row.setId))).sort(byWhenThenId('createdAt')).map((row) => pick(row, ['id', 'sessionId', 'setId', 'cardId', 'idempotencyKey', 'rating', 'frontSnapshot', 'backSnapshot', 'createdAt'])),
        quizAttempts: source.quizAttempts.filter((row) => quizIds.has(String(row.quizId))).sort(byWhenThenId('completedAt')).map((row) => pick(row, ['id', 'quizId', 'quizVersion', 'answers', 'selfGrades', 'result', 'completedAt', 'idempotencyKey'])),
      }),
    });
  }
  // Originals are already-compressed documents: stored as they are.
  for (const original of originals) files.push({ name: `originals/${original.id}`, data: original.blob, compress: false });

  const counts = { workspaces: exported.length, records: notes.length + sets.length + quizzes.length + summaries.length, originals: originals.length };
  const createdAt = options.createdAt ?? new Date().toISOString();
  const blob = await createPackage({ originLibraryId: source.libraryId, includesHistory: options.includeHistory, counts, createdAt, files });
  return { blob, fileName: `omnave-${createdAt.slice(0, 10)}.omnave`, counts, skipped, missing };
}
