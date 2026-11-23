import { MAX_TITLE_LENGTH } from '#note-model';
import { artifactSources, type ArtifactSource } from '#artifact-source';
import type { PackageHistory, PackageWorkspace, ValidatedPackage } from '#parse-package';

// Decides what an import would do, from what the Library already holds. Pure: it reads nothing and writes nothing, so
// the preview can show the outcome before the learner confirms. The same rule as restoring a note backup applies to
// every item: new things are created, identical things are left alone, and anything that differs from what the
// learner already has is kept as a clearly labelled copy instead of replacing it.

type Row = Record<string, unknown> & { id: string };

/** What the Library holds now. The caller reads it in one transaction; original files need metadata only. */
export interface LocalSnapshot {
  workspaces: Array<Row & { note?: Row | null }>;
  flashcardSets: Row[];
  quizzes: Row[];
  summaries: Row[];
  originals: Row[];
  flashcardSessions: Row[];
  flashcardEvents: Row[];
  quizAttempts: Row[];
}

export type ImportOutcome = 'created' | 'unchanged' | 'conflict-copy';
export interface PlannedWorkspace {
  outcome: ImportOutcome;
  /** The workspace's ID inside the package. */
  sourceId: string;
  /** The ID it has, or will have, in the Library. */
  workspaceId: string;
  /** What to write for `created` and `conflict-copy`; for `unchanged` it is the package's copy and nothing is written. */
  workspace: PackageWorkspace;
}
export interface ImportSummary {
  created: number;
  unchanged: number;
  copies: number;
  /** Notes, sets, quizzes and summaries that would be written. */
  records: number;
  originals: number;
  originalBytes: number;
  historyRecords: number;
  text: string;
}
export interface ImportPlan { workspaces: PlannedWorkspace[]; history: PackageHistory; summary: ImportSummary }

const COPY_SUFFIX = ' (imported copy)';

const pick = (row: Record<string, unknown> | null | undefined, keys: string[]) => (row ? Object.fromEntries(keys.map((key) => [key, row[key] ?? null])) : null);
const byId = (a: { id: string }, b: { id: string }) => a.id.localeCompare(b.id);

/** One comparable form for a workspace and everything under it, from either side. `lastOpenedTab` is view state, not content. */
function fingerprint(workspace: Row, note: Row | null | undefined, parts: { sets: Row[]; quizzes: Row[]; summaries: Row[]; originals: Row[] }): string {
  return JSON.stringify([
    pick(workspace, ['id', 'title', 'updatedAt', 'sourceType', 'attachedSources']),
    pick(note, ['id', 'title', 'markdown', 'version', 'updatedAt', 'conversionStatus', 'originalFileName']),
    [...parts.sets].sort(byId).map((set) => [pick(set, ['id', 'title', 'version', 'updatedAt', 'source']), (set.cards as Row[]).map((card) => pick(card, ['id', 'front', 'back', 'sourceRefs', 'source']))]),
    [...parts.quizzes].sort(byId).map((quiz) => [pick(quiz, ['id', 'title', 'version', 'updatedAt', 'source']), (quiz.questions as Row[]).map((q) => pick(q, ['id', 'type', 'prompt', 'options', 'correctAnswer', 'explanation', 'difficulty', 'sourceRefs', 'source']))]),
    [...parts.summaries].sort(byId).map((summary) => pick(summary, ['id', 'title', 'markdown', 'version', 'updatedAt', 'sourceNoteId', 'sourceNoteVersion', 'source', 'passages'])),
    [...parts.originals].sort(byId).map((original) => pick(original, ['id', 'fileName', 'fileType', 'size', 'createdAt'])),
  ]);
}

const labelled = (title: string) => title.slice(0, MAX_TITLE_LENGTH - COPY_SUFFIX.length) + COPY_SUFFIX;

/** The same content under fresh IDs, with every internal reference following the new IDs. */
function copyOf(source: PackageWorkspace, newId: () => string, now: string): PackageWorkspace {
  const id = newId();
  const noteId = source.note ? newId() : null;
  return {
    id, title: labelled(source.title), updatedAt: now, lastOpenedTab: source.lastOpenedTab, sourceType: source.sourceType,
    ...(source.attachedSources?{attachedSources:source.attachedSources.map(attachment=>({...attachment})),sourcesVersion:source.sourcesVersion??0}:{}),
    note: source.note && noteId ? { ...source.note, id: noteId, workspaceId: id, title: labelled(source.note.title), updatedAt: now } : null,
    flashcardSets: source.flashcardSets.map((set) => ({ ...set, id: newId(), workspaceId: id, updatedAt: now })),
    quizzes: source.quizzes.map((quiz) => ({ ...quiz, id: newId(), workspaceId: id, updatedAt: now })),
    summaries: source.summaries.map((summary) => ({ ...summary, id: newId(), workspaceId: id, updatedAt: now, sourceNoteId: summary.sourceNoteId === null ? null : noteId })),
    originals: source.originals.map((original) => ({ ...original, id: newId(), workspaceId: id })),
  };
}

function planHistory(local: LocalSnapshot, incoming: PackageHistory, sets: Set<string>, quizzes: Set<string>, newId: () => string): PackageHistory {
  const localSessions = new Map(local.flashcardSessions.map((row) => [row.id, row.setId]));
  const eventKeys = new Set(local.flashcardEvents.map((row) => row.idempotencyKey));
  const eventIds = new Set(local.flashcardEvents.map((row) => row.id));
  const attemptKeys = new Set(local.quizAttempts.map((row) => row.idempotencyKey));
  const attemptIds = new Set(local.quizAttempts.map((row) => row.id));

  const renamed = new Map<string, string>();
  const flashcardSessions: PackageHistory['flashcardSessions'] = [];
  for (const session of incoming.flashcardSessions.filter((row) => sets.has(row.setId))) {
    const known = localSessions.get(session.id);
    if (known === session.setId) continue;
    if (known === undefined) { flashcardSessions.push(session); continue; }
    const id = newId();
    renamed.set(session.id, id);
    flashcardSessions.push({ ...session, id });
  }
  const flashcardEvents = incoming.flashcardEvents.filter((row) => sets.has(row.setId) && !eventKeys.has(row.idempotencyKey)).map((event) => ({
    ...event, id: eventIds.has(event.id) ? newId() : event.id, sessionId: renamed.get(event.sessionId) ?? event.sessionId,
  }));
  const quizAttempts = incoming.quizAttempts.filter((row) => quizzes.has(row.quizId) && !attemptKeys.has(row.idempotencyKey)).map((attempt) => (
    attemptIds.has(attempt.id) ? { ...attempt, id: newId() } : attempt
  ));
  return { flashcardSessions, flashcardEvents, quizAttempts };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

function describe(s: Omit<ImportSummary, 'text'>): string {
  if (s.created + s.copies + s.historyRecords === 0) return 'Nothing to import: everything in this file is already in your Library.';
  const parts = [
    s.created && `${plural(s.created, 'new item')}`,
    s.copies && `${plural(s.copies, 'item')} kept as a copy because it differs from yours`,
    s.unchanged && `${s.unchanged} already in your Library`,
  ].filter(Boolean);
  const extra = s.historyRecords ? ` ${plural(s.historyRecords, 'study record')} will be added.` : '';
  return `${parts.join(', ')}.${extra}`;
}

/**
 * `newId` supplies fresh IDs and `now` the time stamped on copies; given the same inputs the plan is the same.
 * shortcut: originals are compared by their recorded name, type, size and date, not byte for byte, because the local
 * side is read without its files; upgrade if two different files could ever share an ID, size and date.
 */
export function planImport(local: LocalSnapshot, incoming: ValidatedPackage, newId: () => string, now: string): ImportPlan {
  const localWorkspaces = new Map(local.workspaces.map((workspace) => [workspace.id, workspace]));
  const taken = {
    notes: new Set(local.workspaces.flatMap((workspace) => (workspace.note ? [workspace.note.id] : []))),
    sets: new Set(local.flashcardSets.map((row) => row.id)), quizzes: new Set(local.quizzes.map((row) => row.id)),
    summaries: new Set(local.summaries.map((row) => row.id)), originals: new Set(local.originals.map((row) => row.id)),
  };
  const of = (rows: Row[], workspaceId: string) => rows.filter((row) => row.workspaceId === workspaceId);

  const workspaces = incoming.workspaces.map((workspace): PlannedWorkspace => {
    const here = localWorkspaces.get(workspace.id);
    const sourceId = workspace.id;
    if (here) {
      const same = fingerprint(here, here.note, { sets: of(local.flashcardSets, here.id), quizzes: of(local.quizzes, here.id), summaries: of(local.summaries, here.id), originals: of(local.originals, here.id) })
        === fingerprint(workspace as unknown as Row, workspace.note as unknown as Row | null, { sets: workspace.flashcardSets as unknown as Row[], quizzes: workspace.quizzes as unknown as Row[], summaries: workspace.summaries as unknown as Row[], originals: workspace.originals as unknown as Row[] });
      if (same) return { outcome: 'unchanged', sourceId, workspaceId: sourceId, workspace };
    } else {
      const clash = (workspace.note && taken.notes.has(workspace.note.id)) || workspace.flashcardSets.some((row) => taken.sets.has(row.id))
        || workspace.quizzes.some((row) => taken.quizzes.has(row.id)) || workspace.summaries.some((row) => taken.summaries.has(row.id))
        || workspace.originals.some((row) => taken.originals.has(row.id));
      if (!clash) return { outcome: 'created', sourceId, workspaceId: sourceId, workspace };
    }
    const copy = copyOf(workspace, newId, now);
    return { outcome: 'conflict-copy', sourceId, workspaceId: copy.id, workspace: copy };
  });

  const importedSources = new Map(workspaces.map(item=>[item.sourceId,item]));
  const sourceNoteIds = new Map(incoming.workspaces.map(workspace=>[workspace.id,workspace.note?.id]));
  const remapSource = <T extends {workspaceId:string;noteId:string}>(source:T):T => {
    const target=importedSources.get(source.workspaceId);
    return target?.outcome==='conflict-copy'&&target.workspace.note&&sourceNoteIds.get(source.workspaceId)===source.noteId ? {...source,workspaceId:target.workspaceId,noteId:target.workspace.note.id} : {...source};
  };
  const remapProvenance = (source:ArtifactSource):ArtifactSource => {
    const [primary,...additionalSources]=artifactSources(source).map(remapSource);
    return {...primary,...(additionalSources.length?{additionalSources}:{})};
  };
  const remapItem=<T extends {source?:ArtifactSource;sourceRefs?:Array<{workspaceId:string;noteId:string;version:number}>}>(item:T):T=>({...item,...(item.source?{source:remapProvenance(item.source)}:{}),...(item.sourceRefs?{sourceRefs:item.sourceRefs.map(remapSource)}:{})});
  for (const item of workspaces) {
    if (item.outcome==='unchanged') continue;
    const workspace=item.workspace;
    item.workspace = {...workspace,
      ...(workspace.attachedSources?{attachedSources:workspace.attachedSources.map(remapSource)}:{}),
      flashcardSets:workspace.flashcardSets.map(set=>({...set,...(set.source?{source:remapProvenance(set.source)}:{}),cards:set.cards.map(remapItem)})),
      quizzes:workspace.quizzes.map(quiz=>({...quiz,...(quiz.source?{source:remapProvenance(quiz.source)}:{}),questions:quiz.questions.map(remapItem)})),
      summaries:workspace.summaries.map(summary=>({...summary,...(summary.source?{source:remapProvenance(summary.source)}:{}),...(summary.passages?{passages:summary.passages.map(p=>({...p,source:remapProvenance(p.source)}))}:{})})),
    };
  }

  // History follows only workspaces that keep their own IDs; a copy starts with a clean record.
  const kept = workspaces.filter((planned) => planned.outcome !== 'conflict-copy').map((planned) => planned.workspace);
  const history = planHistory(local, incoming.history, new Set(kept.flatMap((w) => w.flashcardSets.map((set) => set.id))), new Set(kept.flatMap((w) => w.quizzes.map((quiz) => quiz.id))), newId);

  const written = workspaces.filter((planned) => planned.outcome !== 'unchanged').map((planned) => planned.workspace);
  const counts = {
    created: workspaces.filter((planned) => planned.outcome === 'created').length,
    unchanged: workspaces.filter((planned) => planned.outcome === 'unchanged').length,
    copies: workspaces.filter((planned) => planned.outcome === 'conflict-copy').length,
    records: written.reduce((sum, w) => sum + (w.note ? 1 : 0) + w.flashcardSets.length + w.quizzes.length + w.summaries.length, 0),
    originals: written.reduce((sum, w) => sum + w.originals.length, 0),
    originalBytes: written.reduce((sum, w) => sum + w.originals.reduce((bytes, original) => bytes + original.size, 0), 0),
    historyRecords: history.flashcardSessions.length + history.flashcardEvents.length + history.quizAttempts.length,
  };
  return { workspaces, history, summary: { ...counts, text: describe(counts) } };
}
