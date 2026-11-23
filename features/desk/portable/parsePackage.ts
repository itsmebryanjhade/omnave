import { normalizeFlashcardSet } from '#flashcard-logic';
import { validateNoteRecord, validDate } from '#note-backup';
import { isValidNoteId, LocalNoteError, MAX_TITLE_LENGTH } from '#note-model';
import { openPackage, type PackageManifest, type PortablePackage } from '#package-model';
import { normalizeQuiz } from '#quiz-logic';
import { claimIdempotencyKey } from '#study-model';
import { normalizeSummaryInput } from '#summary-logic';
import { normalizeArtifactSource, normalizePassages } from '#artifact-source';
import { attachmentFields, type AttachedSource } from '#workspace-sources';
import { assertSourceRefsResolve } from '#source-revisions';
import type { ManualFlashcardSet } from '../flashcards/model';
import type { SavedManualQuiz } from '../quizzes/model';
import type { FlashcardReviewEventRecord, FlashcardReviewSessionRecord, ManualSummary, NoteSource, QuizAttemptRecord, WorkspaceSummary, WorkspaceTab } from '../types';

// Turns an opened package into validated records. Everything is untrusted: each record is checked with the rules the
// editors and local stores already use, rebuilt from allowed fields only, and checked against what it points at.
// Nothing is written here; any problem refuses the whole file with a message naming the item.

export interface PackageOriginal { id: string; workspaceId: string; fileName: string; fileType: string; size: number; createdAt: string; bytes: Uint8Array }
export interface PackageWorkspace extends WorkspaceSummary {
  attachedSources?: AttachedSource[];
  sourcesVersion?: number;
  note: NoteSource | null;
  flashcardSets: ManualFlashcardSet[];
  quizzes: SavedManualQuiz[];
  summaries: ManualSummary[];
  originals: PackageOriginal[];
}
export interface PackageHistory { flashcardSessions: FlashcardReviewSessionRecord[]; flashcardEvents: FlashcardReviewEventRecord[]; quizAttempts: QuizAttemptRecord[] }
export interface ValidatedPackage { manifest: PackageManifest; workspaces: PackageWorkspace[]; history: PackageHistory }

type Obj = Record<string, unknown>;
const TABS: WorkspaceTab[] = ['note', 'summary', 'flashcards', 'quiz', 'tutor'];
const RATINGS = ['again', 'hard', 'good', 'easy'];
const MAX_TEXT = 4000;
const MAX_ANSWERS = 500;
const NOTE_EXTRAS: Array<keyof NoteSource> = ['conversionStatus', 'conversionErrorCode', 'conversionMessage', 'originalFileName'];

const bad = (why: string) => new LocalNoteError('PACKAGE_INVALID', `This file is not a valid Omnave package: ${why}.`);
const isObj = (value: unknown): value is Obj => typeof value === 'object' && value !== null && !Array.isArray(value);
const quoted = (value: unknown) => JSON.stringify(String(value).slice(0, 40));
const isVersion = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 1 && value < Number.MAX_SAFE_INTEGER;
const isCount = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const text = (value: unknown, max = MAX_TEXT): value is string => typeof value === 'string' && value.length <= max;

/** Runs a check from the shared rules and names the item in whatever it rejects. */
function within<T>(label: string, check: () => T): T {
  try { return check(); }
  catch (error) {
    if (error instanceof LocalNoteError && error.code === 'PACKAGE_INVALID') throw error;
    throw bad(`${label}: ${(error instanceof Error ? error.message : 'it is malformed').replace(/\.$/, '')}`);
  }
}

async function readList(pkg: PortablePackage, name: string, required = true): Promise<Obj[] | null> {
  if (!pkg.names().includes(name)) {
    if (required) throw bad(`"${name}" is missing`);
    return null;
  }
  let data: unknown;
  try { data = JSON.parse(new TextDecoder().decode(await pkg.readVerified(name))); }
  catch (error) {
    if (error instanceof LocalNoteError) throw error;
    throw bad(`"${name}" cannot be read`);
  }
  if (!Array.isArray(data) || data.some((item) => !isObj(item))) throw bad(`"${name}" must be a list of records`);
  return data as Obj[];
}

function unique(seen: Set<string>, value: unknown, what: string) {
  const key = String(value).toLowerCase();
  if (seen.has(key)) throw bad(`${what} appears more than once`);
  seen.add(key);
}

export async function parsePackage(source: Blob | PortablePackage): Promise<ValidatedPackage> {
  const pkg = 'readVerified' in source ? source : await openPackage(source);
  const { manifest } = pkg;
  const [rawWorkspaces, rawNotes, rawSets, rawQuizzes, rawSummaries, rawOriginals] = await Promise.all(
    ['workspaces', 'notes', 'flashcards', 'quizzes', 'summaries', 'originals'].map((file) => readList(pkg, `records/${file}.json`)),
  ) as Obj[][];
  const rawHistory = await readHistory(pkg, manifest);

  const workspaces = new Map<string, PackageWorkspace>();
  const seenIds = new Set<string>();
  for (const raw of rawWorkspaces) {
    const label = `the item ${quoted(raw.title)}`;
    if (!isValidNoteId(raw.id)) throw bad('a workspace has an ID that is not valid');
    unique(seenIds, raw.id, `the workspace ${quoted(raw.title)}`);
    if (typeof raw.title !== 'string' || raw.title.length > MAX_TITLE_LENGTH) throw bad(`${label} has a title that is missing or too long`);
    if (!validDate(raw.updatedAt)) throw bad(`${label} has a date that is not valid`);
    if (!TABS.includes(raw.lastOpenedTab as WorkspaceTab)) throw bad(`${label} has a tab that is not valid`);
    if (raw.sourceType !== 'note' && raw.sourceType !== 'upload' && raw.sourceType !== null) throw bad(`${label} has a source type that is not valid`);
    const attachments=within(label,()=>attachmentFields({id:raw.id as string,attachedSources:raw.attachedSources,sourcesVersion:raw.sourcesVersion}));
    workspaces.set(raw.id, { id: raw.id, title: raw.title, updatedAt: raw.updatedAt, lastOpenedTab: raw.lastOpenedTab as WorkspaceTab, sourceType: raw.sourceType, note: null, flashcardSets: [], quizzes: [], summaries: [], originals: [], ...attachments });
  }
  const owner = (raw: Obj, what: string) => {
    const workspace = workspaces.get(raw.workspaceId as string);
    if (!workspace) throw bad(`${what} belongs to a workspace that is not in the package`);
    return workspace;
  };

  for (const raw of rawNotes) {
    const what = `the note ${quoted(raw.title)}`;
    const workspace = owner(raw, what);
    if (workspace.note) throw bad(`${what} is a second note for one workspace`);
    if (workspace.sourceType === null) throw bad(`${what} belongs to a workspace that is not a note or a document`);
    const note = within(what, () => validateNoteRecord({ id: workspace.id, title: workspace.title, updatedAt: workspace.updatedAt }, raw, (why) => new Error(why), workspace.sourceType === 'upload' ? NOTE_EXTRAS : []));
    if (workspace.sourceType === 'upload') {
      if (note.conversionStatus !== 'completed') throw bad(`the document ${quoted(workspace.title)} is not finished converting`);
      for (const key of ['conversionErrorCode', 'conversionMessage', 'originalFileName'] as const) {
        if (note[key] != null && !text(note[key], 1000)) throw bad(`the document ${quoted(workspace.title)} has a ${key} that is not valid`);
      }
    }
    workspace.note = note;
  }
  for (const workspace of workspaces.values()) {
    if (workspace.sourceType !== null && !workspace.note) throw bad(`the item ${quoted(workspace.title)} is marked as a note or document but has no note`);
  }

  const seenSets = new Set<string>();
  for (const raw of rawSets) {
    const what = `the flashcard set ${quoted(raw.title)}`;
    const workspace = owner(raw, what);
    unique(seenSets, raw.id, what);
    const set = within(what, () => {
      if (!isValidNoteId(raw.id) || !isVersion(raw.version) || !validDate(raw.updatedAt)) throw new Error('its ID, revision or date is not valid');
      return normalizeFlashcardSet(raw.title, raw.cards);
    });
    const source = within(what, () => normalizeArtifactSource(raw.source));
    within(what,()=>assertSourceRefsResolve(set.cards,source));
    workspace.flashcardSets.push({ id: raw.id as string, workspaceId: workspace.id, title: set.title, version: raw.version as number, cards: set.cards, updatedAt: raw.updatedAt as string, ...(source ? { source } : {}) });
  }

  const seenQuizzes = new Set<string>();
  for (const raw of rawQuizzes) {
    const what = `the quiz ${quoted(raw.title)}`;
    const workspace = owner(raw, what);
    unique(seenQuizzes, raw.id, what);
    const quiz = within(what, () => {
      if (!isValidNoteId(raw.id) || !isVersion(raw.version) || !validDate(raw.updatedAt)) throw new Error('its ID, revision or date is not valid');
      return normalizeQuiz({ id: raw.id, title: raw.title, questions: raw.questions });
    });
    const source = within(what, () => normalizeArtifactSource(raw.source));
    within(what,()=>assertSourceRefsResolve(quiz.questions,source));
    workspace.quizzes.push({ ...quiz, workspaceId: workspace.id, version: raw.version as number, updatedAt: raw.updatedAt as string, ...(source ? { source } : {}) });
  }

  const seenSummaries = new Set<string>();
  for (const raw of rawSummaries) {
    const what = `the summary ${quoted(raw.title)}`;
    const workspace = owner(raw, what);
    unique(seenSummaries, raw.id, what);
    const summary = within(what, () => {
      if (!isValidNoteId(raw.id) || !isVersion(raw.version) || !validDate(raw.updatedAt)) throw new Error('its ID, revision or date is not valid');
      if (typeof raw.title !== 'string') throw new Error('the summary title must be text');
      if (raw.sourceNoteId !== null && raw.sourceNoteId !== workspace.note?.id) throw new Error('it points at a note that is not in its workspace');
      if (raw.sourceNoteVersion !== null && !isVersion(raw.sourceNoteVersion)) throw new Error('its note revision is not valid');
      if ((raw.sourceNoteId === null) !== (raw.sourceNoteVersion === null)) throw new Error('its note link is incomplete');
      return normalizeSummaryInput({ title: raw.title, markdown: raw.markdown });
    });
    const source = within(what, () => normalizeArtifactSource(raw.source));
    const passages=within(what,()=>normalizePassages(raw.passages));
    workspace.summaries.push({ id: raw.id as string, workspaceId: workspace.id, ...summary, version: raw.version as number, updatedAt: raw.updatedAt as string, sourceNoteId: raw.sourceNoteId as string | null, sourceNoteVersion: raw.sourceNoteVersion as number | null, ...(source ? { source } : {}), ...(passages?{passages}:{}) });
  }

  const described = new Set<string>();
  const seenOriginals = new Set<string>();
  for (const raw of rawOriginals) {
    const what = `the original ${quoted(raw.fileName)}`;
    const workspace = owner(raw, what);
    unique(seenOriginals, raw.id, what);
    within(what, () => {
      if (!isValidNoteId(raw.id) || !isCount(raw.size) || !validDate(raw.createdAt)) throw new Error('its ID, size or date is not valid');
      if (typeof raw.fileName !== 'string' || !raw.fileName || raw.fileName.length > 255 || !text(raw.fileType, 255)) throw new Error('its file name or type is not valid');
      if (raw.path !== `originals/${raw.id}`) throw new Error('it has an unexpected file path');
    });
    const path = raw.path as string;
    if (!pkg.names().includes(path)) throw bad(`${what} is listed but its file is missing`);
    const bytes = await pkg.readVerified(path);
    if (bytes.length !== raw.size) throw bad(`${what} is not the size its record says`);
    described.add(path);
    workspace.originals.push({ id: raw.id as string, workspaceId: workspace.id, fileName: raw.fileName as string, fileType: raw.fileType as string, size: raw.size as number, createdAt: raw.createdAt as string, bytes });
  }
  for (const name of pkg.names()) if (name.startsWith('originals/') && !described.has(name)) throw bad(`"${name}" is not described by the package's records`);

  const history = rawHistory ? parseHistory(rawHistory, workspaces) : { flashcardSessions: [], flashcardEvents: [], quizAttempts: [] };

  const all = [...workspaces.values()];
  const records = all.reduce((sum, w) => sum + (w.note ? 1 : 0) + w.flashcardSets.length + w.quizzes.length + w.summaries.length, 0);
  if (manifest.counts.workspaces !== all.length || manifest.counts.records !== records || manifest.counts.originals !== rawOriginals.length) throw bad('its item counts do not match its contents');
  return { manifest, workspaces: all, history };
}

async function readHistory(pkg: PortablePackage, manifest: PackageManifest): Promise<Obj | null> {
  const present = pkg.names().includes('records/history.json');
  if (manifest.includesHistory !== present) throw bad(manifest.includesHistory ? 'it says it includes study history but has none' : 'it has study history but does not say so');
  if (!present) return null;
  let data: unknown;
  try { data = JSON.parse(new TextDecoder().decode(await pkg.readVerified('records/history.json'))); }
  catch (error) {
    if (error instanceof LocalNoteError) throw error;
    throw bad('"records/history.json" cannot be read');
  }
  if (!isObj(data)) throw bad('"records/history.json" must be an object');
  return data;
}

function list(history: Obj, key: string): Obj[] {
  const value = history[key];
  if (!Array.isArray(value) || value.some((item) => !isObj(item))) throw bad(`the study history is missing its "${key}" list`);
  return value as Obj[];
}

function parseHistory(raw: Obj, workspaces: Map<string, PackageWorkspace>): PackageHistory {
  const sets = new Set<string>();
  const quizzes = new Set<string>();
  for (const workspace of workspaces.values()) {
    for (const set of workspace.flashcardSets) sets.add(set.id);
    for (const quiz of workspace.quizzes) quizzes.add(quiz.id);
  }
  const keys = new Set<string>();
  const key = (value: unknown, what: string) => {
    within(what, () => claimIdempotencyKey([], value));
    unique(keys, value, 'a retry key');
  };

  const sessions = new Map<string, FlashcardReviewSessionRecord>();
  const sessionIds = new Set<string>();
  for (const row of list(raw, 'flashcardSessions')) {
    if (!isValidNoteId(row.id) || !sets.has(row.setId as string) || !validDate(row.startedAt) || (row.completedAt !== null && !validDate(row.completedAt))) {
      throw bad('a review session is not valid or points at a set that is not in the package');
    }
    unique(sessionIds, row.id, 'a review session');
    sessions.set(row.id, { id: row.id, setId: row.setId as string, startedAt: row.startedAt, completedAt: row.completedAt as string | null });
  }

  const flashcardEvents: FlashcardReviewEventRecord[] = [];
  const eventIds = new Set<string>();
  for (const row of list(raw, 'flashcardEvents')) {
    const session = sessions.get(row.sessionId as string);
    if (!session) throw bad('a review event points at a session that is not in the package');
    if (!isValidNoteId(row.id) || row.setId !== session.setId || (row.cardId !== null && !isValidNoteId(row.cardId))) throw bad('a review event has an ID or set that is not valid');
    if (!RATINGS.includes(row.rating as string)) throw bad('a review event has a rating that is not valid');
    if (!text(row.frontSnapshot) || !text(row.backSnapshot)) throw bad(`a review event's card text is not text or is over ${MAX_TEXT.toLocaleString('en-US')} characters`);
    if (!validDate(row.createdAt)) throw bad('a review event has a date that is not valid');
    unique(eventIds, row.id, 'a review event');
    key(row.idempotencyKey, 'a review event');
    flashcardEvents.push({ id: row.id, sessionId: session.id, setId: session.setId, cardId: row.cardId as string | null, idempotencyKey: row.idempotencyKey as string, rating: row.rating as FlashcardReviewEventRecord['rating'], frontSnapshot: row.frontSnapshot, backSnapshot: row.backSnapshot, createdAt: row.createdAt });
  }

  const quizAttempts: QuizAttemptRecord[] = [];
  const attemptIds = new Set<string>();
  for (const row of list(raw, 'quizAttempts')) {
    if (!isValidNoteId(row.id) || !quizzes.has(row.quizId as string)) throw bad('a quiz attempt is not valid or points at a quiz that is not in the package');
    const result = row.result;
    if (!isVersion(row.quizVersion) || !validDate(row.completedAt) || !isObj(result) || !(['correct', 'total', 'autoScored', 'selfScored'] as const).every((field) => isCount(result[field]))) {
      throw bad('a quiz attempt has a revision, date or result that is not valid');
    }
    const answers = row.answers;
    const grades = row.selfGrades;
    if (!isObj(answers) || !isObj(grades) || Object.keys(answers).length > MAX_ANSWERS || Object.keys(grades).length > MAX_ANSWERS
      || Object.values(answers).some((value) => !text(value)) || Object.values(grades).some((value) => typeof value !== 'boolean')) {
      throw bad('a quiz attempt has answers that are not valid');
    }
    unique(attemptIds, row.id, 'a quiz attempt');
    key(row.idempotencyKey, 'a quiz attempt');
    quizAttempts.push({
      id: row.id, quizId: row.quizId as string, quizVersion: row.quizVersion, answers: Object.fromEntries(Object.entries(answers) as [string, string][]), selfGrades: Object.fromEntries(Object.entries(grades) as [string, boolean][]),
      result: { correct: result.correct as number, total: result.total as number, autoScored: result.autoScored as number, selfScored: result.selfScored as number }, completedAt: row.completedAt, idempotencyKey: row.idempotencyKey as string,
    });
  }
  return { flashcardSessions: [...sessions.values()], flashcardEvents, quizAttempts };
}
