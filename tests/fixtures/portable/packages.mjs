// Builds study packages for the import tests, including deliberately broken ones. Run it directly to write the hostile
// set to a folder:  node --experimental-strip-types tests/fixtures/portable/packages.mjs <folder>
import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { writeZip } from '../../../features/desk/portable/zip.ts';
import { PACKAGE_FORMAT, sha256Hex } from '../../../features/desk/portable/packageModel.ts';

export const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
export const T = '2026-11-13T10:00:00.000Z';

export const baseRecords = () => ({
  workspaces: [
    { id: id(10), title: 'Biology', updatedAt: T, lastOpenedTab: 'note', sourceType: 'note' },
    { id: id(12), title: 'lecture', updatedAt: T, lastOpenedTab: 'note', sourceType: 'upload' },
    { id: id(15), title: 'Cards', updatedAt: T, lastOpenedTab: 'flashcards', sourceType: null },
    { id: id(16), title: 'Quiz', updatedAt: T, lastOpenedTab: 'quiz', sourceType: null },
  ],
  notes: [
    { id: id(510), workspaceId: id(10), title: 'Biology', markdown: 'body', version: 3, updatedAt: T },
    { id: id(512), workspaceId: id(12), title: 'lecture', markdown: '# Cells', version: 2, updatedAt: T, conversionStatus: 'completed', conversionErrorCode: null, conversionMessage: null, originalFileName: 'lecture.docx' },
  ],
  flashcards: [{ id: id(150), workspaceId: id(15), title: 'Cards', version: 2, cards: [{ id: id(1500), front: 'f', back: 'b' }, { id: id(1501), front: 'f2', back: 'b2' }], updatedAt: T }],
  quizzes: [{ id: id(160), workspaceId: id(16), title: 'Quiz', version: 4, questions: [{ id: id(1600), type: 'short-answer', prompt: 'p', options: [], correctAnswer: 'a', explanation: '', difficulty: 'easy' }], updatedAt: T }],
  summaries: [{ id: id(100), workspaceId: id(10), title: 'Summary', markdown: 'mine', version: 2, updatedAt: T, sourceNoteId: id(510), sourceNoteVersion: 3 }],
  originals: [{ id: id(120), workspaceId: id(12), fileName: 'lecture.docx', fileType: 'application/vnd.docx', size: 4, createdAt: T, path: `originals/${id(120)}` }],
  history: {
    flashcardSessions: [{ id: id(1510), setId: id(150), startedAt: T, completedAt: T }],
    flashcardEvents: [
      { id: id(1520), sessionId: id(1510), setId: id(150), cardId: id(1500), idempotencyKey: id(1530), rating: 'good', frontSnapshot: 'f', backSnapshot: 'b', createdAt: T },
      { id: id(1521), sessionId: id(1510), setId: id(150), cardId: id(1501), idempotencyKey: id(1531), rating: 'easy', frontSnapshot: 'f2', backSnapshot: 'b2', createdAt: T },
    ],
    quizAttempts: [{ id: id(1610), quizId: id(160), quizVersion: 4, answers: { [id(1600)]: 'a' }, selfGrades: { [id(1600)]: true }, result: { correct: 1, total: 1, autoScored: 0, selfScored: 1 }, completedAt: T, idempotencyKey: id(1620) }],
  },
});

export const ORIGINAL_BYTES = new Uint8Array([1, 2, 3, 4]);
const encoder = new TextEncoder();

/**
 * Writes a package from record objects. Options let a test break it: `manifest` overrides manifest fields, `files`
 * replaces or removes (null) files, `raw` adds raw bytes, `badHash` records a wrong checksum for the named file.
 */
export async function makePackage(records = baseRecords(), { history = true, manifest = {}, files = {}, raw = {}, badHash = [] } = {}) {
  const body = { ...(history ? { 'records/history.json': records.history } : {}) };
  const named = {
    'records/workspaces.json': records.workspaces, 'records/notes.json': records.notes, 'records/flashcards.json': records.flashcards,
    'records/quizzes.json': records.quizzes, 'records/summaries.json': records.summaries, 'records/originals.json': records.originals, ...body,
  };
  const entries = new Map();
  for (const [name, value] of Object.entries({ ...named, ...files })) if (value !== null) entries.set(name, typeof value === 'string' ? encoder.encode(value) : encoder.encode(JSON.stringify(value)));
  for (const original of records.originals) entries.set(original.path, ORIGINAL_BYTES);
  for (const [name, bytes] of Object.entries(raw)) entries.set(name, bytes);
  const list = [];
  for (const [name, bytes] of entries) list.push({ name, size: bytes.length, sha256: badHash.includes(name) ? '0'.repeat(64) : await sha256Hex(bytes) });
  const document = {
    format: PACKAGE_FORMAT, schemaVersion: 1, createdAt: '2026-11-14T09:00:00.000Z', originLibraryId: id(1), includesHistory: history,
    counts: { workspaces: records.workspaces.length, records: records.notes.length + records.flashcards.length + records.quizzes.length + records.summaries.length, originals: [...entries.keys()].filter((name) => name.startsWith('originals/')).length },
    entries: list, ...manifest,
  };
  return writeZip([{ name: 'manifest.json', data: encoder.encode(JSON.stringify(document)) }, ...[...entries].map(([name, data]) => ({ name, data, compress: false }))]);
}

export const hostile = {
  'bad-workspace-id': () => { const r = baseRecords(); r.workspaces[0].id = 'not-an-id'; return makePackage(r); },
  'dangling-set': () => { const r = baseRecords(); r.flashcards[0].workspaceId = id(999); return makePackage(r); },
  'wrong-original-hash': () => makePackage(baseRecords(), { badHash: [`originals/${id(120)}`] }),
  'future-schema': () => makePackage(baseRecords(), { manifest: { schemaVersion: 3 } }),
};

if (process.argv[1] === fileURLToPath(import.meta.url) && process.argv[2]) {
  await mkdir(process.argv[2], { recursive: true });
  for (const [name, build] of Object.entries(hostile)) await writeFile(`${process.argv[2]}/${name}.omnave`, new Uint8Array(await (await build()).arrayBuffer()));
}
