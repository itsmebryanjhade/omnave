import assert from 'node:assert/strict';
import test from 'node:test';
import {
  LOCAL_IMPORT_EXTENSIONS, MAX_LOCAL_IMPORT_BYTES, applyImportOutcome, titleFromFileName, validateLocalImport,
} from '../features/desk/import/importLogic.ts';
import { NON_RETRYABLE_IMPORT_CODES, classifyConversionError, tooLongFailure } from '../features/desk/import/importErrors.ts';
import { createImportService } from '../features/desk/import/importService.ts';
import { createLocalImports } from '../features/desk/storage/localStudy.ts';
import { MAX_MARKDOWN_LENGTH, applyLocalNoteSave } from '../features/desk/noteModel.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NOW = '2026-11-14T00:00:00.000Z';

test('only the qualified types, sizes and names are accepted, each refusal with specific guidance', () => {
  assert.deepEqual([...LOCAL_IMPORT_EXTENSIONS].sort(), ['docx', 'md', 'pdf', 'pptx', 'txt']);
  assert.deepEqual(validateLocalImport({ fileName: 'Lecture.PDF', size: 10 }), { extension: 'pdf', native: false });
  assert.deepEqual(validateLocalImport({ fileName: 'notes.md', size: 10 }), { extension: 'md', native: true });
  assert.equal(validateLocalImport({ fileName: 'a.txt', size: MAX_LOCAL_IMPORT_BYTES }).native, true);
  const refuse = (input, code) => assert.throws(() => validateLocalImport(input), { code }, JSON.stringify(input));
  refuse({ fileName: 'a.docx', size: 0 }, 'FILE_EMPTY');
  refuse({ fileName: 'a.docx', size: MAX_LOCAL_IMPORT_BYTES + 1 }, 'FILE_TOO_LARGE');
  refuse({ fileName: 'a.xlsx', size: 10 }, 'UNSUPPORTED_FILE_TYPE');
  refuse({ fileName: 'noextension', size: 10 }, 'UNSUPPORTED_FILE_TYPE');
  refuse({ fileName: '', size: 10 }, 'INVALID_FILE_NAME');
  refuse({ fileName: 'a/b.pdf', size: 10 }, 'INVALID_FILE_NAME');
  refuse({ fileName: 'x'.repeat(256) + '.pdf', size: 10 }, 'INVALID_FILE_NAME');
  refuse({ fileName: 'a.docx', size: 1.5 }, 'FILE_EMPTY');
  assert.throws(() => validateLocalImport({ fileName: 'a.docx', size: MAX_LOCAL_IMPORT_BYTES + 1 }), /10 MiB/);
  assert.throws(() => validateLocalImport({ fileName: 'a.xlsx', size: 1 }), /PDF, Word and PowerPoint|Markdown/);
});

test('the note title comes from the file name', () => {
  assert.equal(titleFromFileName('Week 1 - Cells.docx'), 'Week 1 - Cells');
  assert.equal(titleFromFileName('archive.v2.final.pdf'), 'archive.v2.final');
  assert.equal(titleFromFileName('.pdf'), 'Imported document');
  assert.equal(titleFromFileName('x'.repeat(300) + '.md').length, 255);
});

const upload = (over = {}) => ({
  id: id(1), title: 'Lecture', updatedAt: '2026-11-13T00:00:00.000Z', lastOpenedTab: 'note', sourceType: 'upload',
  note: { id: id(2), workspaceId: id(1), title: 'Lecture', markdown: '', version: 1, updatedAt: '2026-11-13T00:00:00.000Z', conversionStatus: 'pending', conversionErrorCode: null, conversionMessage: null, originalFileName: 'lecture.docx', ...over },
});

test('conversion outcomes move the note through processing, completed and failed', () => {
  const processing = applyImportOutcome(upload(), { kind: 'processing' }, NOW);
  assert.equal(processing.note.conversionStatus, 'processing');
  const done = applyImportOutcome(processing, { kind: 'completed', markdown: '# Cells' }, NOW);
  assert.deepEqual([done.note.conversionStatus, done.note.markdown, done.note.version, done.note.conversionErrorCode], ['completed', '# Cells', 2, null]);
  assert.equal(done.updatedAt, NOW);
  const failed = applyImportOutcome(upload({ conversionStatus: 'processing' }), { kind: 'failed', code: 'needs_ocr', message: 'scanned' }, NOW);
  assert.deepEqual([failed.note.conversionStatus, failed.note.conversionErrorCode, failed.note.conversionMessage, failed.note.markdown], ['failed', 'needs_ocr', 'scanned', '']);
  assert.equal(upload().note.conversionStatus, 'pending', 'inputs are not mutated');
});

test('a late conversion result can never overwrite a completed or edited document', () => {
  const edited = upload({ conversionStatus: 'completed', markdown: 'my edits', version: 5 });
  assert.throws(() => applyImportOutcome(edited, { kind: 'completed', markdown: 'late' }, NOW), { code: 'IMPORT_ALREADY_COMPLETE', status: 409 });
  assert.throws(() => applyImportOutcome(edited, { kind: 'failed', code: 'failed', message: 'x' }, NOW), { code: 'IMPORT_ALREADY_COMPLETE' });
  assert.throws(() => applyImportOutcome(edited, { kind: 'processing' }, NOW), { code: 'IMPORT_ALREADY_COMPLETE' });
  assert.throws(() => applyImportOutcome({ ...upload(), sourceType: 'note' }, { kind: 'processing' }, NOW), { code: 'NOT_AN_IMPORT' });
});

test('over-long converted text is a specific, non-retryable failure that keeps the original', () => {
  const failure = tooLongFailure(1_383_718);
  assert.equal(failure.status, 'too-long');
  assert.match(failure.message, /1,383,718/);
  assert.match(failure.message, /500,000/);
  assert.match(failure.message, /original/i);
  assert.equal(failure.canRetry, false);
  for (const code of ['needs_ocr', 'encrypted', 'corrupt', 'too_complex', 'unsupported', 'too_long']) assert.ok(NON_RETRYABLE_IMPORT_CODES.has(code), code);
  assert.ok(!NON_RETRYABLE_IMPORT_CODES.has('failed'));
  assert.ok(!NON_RETRYABLE_IMPORT_CODES.has('cancelled'));
  assert.equal(classifyConversionError({ code: 'needsOcr' }, 'a.pdf').status, 'needs-ocr');
});

// ---- the service, with an in-memory store and a scripted converter ----

function harness({ convert } = {}) {
  const imports = new Map();
  const workspaces = new Map();
  const events = [];
  const store = {
    async createImport({ importKey, fileName, size, fileType, blob }) {
      if (imports.has(importKey)) return workspaces.get(imports.get(importKey).workspaceId);
      const workspaceId = id(1000 + imports.size);
      imports.set(importKey, { workspaceId, fileName, size, fileType, blob });
      const ws = { ...upload(), id: workspaceId, title: titleFromFileName(fileName), note: { ...upload().note, workspaceId, originalFileName: fileName } };
      workspaces.set(workspaceId, ws);
      return ws;
    },
    async markProcessing(workspaceId) { workspaces.set(workspaceId, applyImportOutcome(workspaces.get(workspaceId), { kind: 'processing' }, NOW)); },
    async complete(workspaceId, markdown) { workspaces.set(workspaceId, applyImportOutcome(workspaces.get(workspaceId), { kind: 'completed', markdown }, NOW)); },
    async fail(workspaceId, failure) { workspaces.set(workspaceId, applyImportOutcome(workspaces.get(workspaceId), { kind: 'failed', ...failure }, NOW)); },
    async getOriginal(workspaceId) { return [...imports.values()].find((entry) => entry.workspaceId === workspaceId) ?? null; },
  };
  const calls = { convert: [], cancel: 0 };
  const converter = {
    convert: convert ?? (async () => ({ markdown: '# Converted' })),
    cancel() { calls.cancel++; },
  };
  const wrapped = { ...converter, convert: (bytes, format) => { calls.convert.push({ bytes, format }); return converter.convert(bytes, format); } };
  const service = createImportService({ store, converter: wrapped });
  service.subscribe((workspaceId) => events.push(workspaceId));
  return { service, store, workspaces, imports, calls, events };
}
const file = (name, content = 'x', type = '') => new File([content], name, { type });

test('starting an import stores the original, creates the workspace at once, then converts in the background', async () => {
  const h = harness();
  const { workspaceId } = await h.service.start(file('lecture.docx', 'docx bytes'));
  assert.equal(h.workspaces.get(workspaceId).note.conversionStatus, 'pending');
  assert.equal(h.imports.size, 1);
  assert.equal(h.service.isRunning(workspaceId), true);
  await h.service.whenIdle();
  const done = h.workspaces.get(workspaceId);
  assert.deepEqual([done.note.conversionStatus, done.note.markdown], ['completed', '# Converted']);
  assert.equal(h.service.isRunning(workspaceId), false);
  assert.ok(h.events.includes(workspaceId));
});

test('invalid files are refused before anything is stored', async () => {
  const h = harness();
  await assert.rejects(h.service.start(file('sheet.xlsx')), { code: 'UNSUPPORTED_FILE_TYPE' });
  await assert.rejects(h.service.start(file('empty.pdf', '')), { code: 'FILE_EMPTY' });
  assert.equal(h.imports.size, 0);
  assert.equal(h.calls.convert.length, 0);
});

test('Markdown and text are read natively without the converter', async () => {
  const h = harness();
  const { workspaceId } = await h.service.start(file('notes.md', '﻿# Title\n\nBody'));
  await h.service.whenIdle();
  assert.equal(h.calls.convert.length, 0);
  assert.equal(h.workspaces.get(workspaceId).note.markdown, '# Title\n\nBody');
});

test('a retried start with the same key creates one workspace and one conversion', async () => {
  const h = harness();
  const first = await h.service.start(file('a.pdf'), { importKey: id(7) });
  const second = await h.service.start(file('a.pdf'), { importKey: id(7) });
  await h.service.whenIdle();
  assert.equal(first.workspaceId, second.workspaceId);
  assert.equal(h.imports.size, 1);
  assert.equal(h.calls.convert.length, 1);
});

test('every converter failure keeps the original and records guidance; only unknown failures can be retried', async () => {
  const cases = [
    [{ code: 'needsOcr', message: 'ocr', pages: [1] }, 'needs_ocr'], [{ code: 'encrypted', message: 'enc' }, 'encrypted'],
    [{ code: 'malformed', message: 'bad' }, 'corrupt'], [{ code: 'resourceLimit', message: 'big' }, 'too_complex'],
    [{ code: 'worker-error', message: 'out of memory' }, 'failed'],
  ];
  for (const [error, code] of cases) {
    const h = harness({ convert: async () => { throw error; } });
    const { workspaceId } = await h.service.start(file('a.pdf', 'original'));
    await h.service.whenIdle();
    const note = h.workspaces.get(workspaceId).note;
    assert.deepEqual([note.conversionStatus, note.conversionErrorCode], ['failed', code]);
    assert.match(note.conversionMessage, /original/i);
    assert.equal(await (await h.store.getOriginal(workspaceId)).blob.text(), 'original');
  }
});

test('converted text over the note limit fails as too long instead of being truncated', async () => {
  const h = harness({ convert: async () => ({ markdown: 'x'.repeat(MAX_MARKDOWN_LENGTH + 1) }) });
  const { workspaceId } = await h.service.start(file('book.pdf'));
  await h.service.whenIdle();
  const note = h.workspaces.get(workspaceId).note;
  assert.deepEqual([note.conversionStatus, note.conversionErrorCode, note.markdown], ['failed', 'too_long', '']);
  assert.match(note.conversionMessage, /500,000/);
  const exact = harness({ convert: async () => ({ markdown: 'x'.repeat(MAX_MARKDOWN_LENGTH) }) });
  const ok = await exact.service.start(file('fits.pdf'));
  await exact.service.whenIdle();
  assert.equal(exact.workspaces.get(ok.workspaceId).note.conversionStatus, 'completed');
});

test('cancelling a running import stops the converter and leaves a retryable failed state with the original', async () => {
  let release;
  const h = harness({ convert: () => new Promise((_, reject) => { release = () => reject(Object.assign(new Error('Conversion cancelled'), { name: 'AbortError' })); }) });
  const { workspaceId } = await h.service.start(file('a.pdf', 'keep me'));
  while (!release) await new Promise((resolve) => setTimeout(resolve, 1));
  h.service.cancel(workspaceId);
  release();
  await h.service.whenIdle();
  const note = h.workspaces.get(workspaceId).note;
  assert.deepEqual([note.conversionStatus, note.conversionErrorCode], ['failed', 'cancelled']);
  assert.match(note.conversionMessage, /cancelled/i);
  assert.equal(h.calls.cancel, 1);
  assert.equal(await (await h.store.getOriginal(workspaceId)).blob.text(), 'keep me');
});

test('retry converts again from the stored original, and cannot clobber a document that already completed', async () => {
  let attempt = 0;
  const h = harness({ convert: async () => { if (++attempt === 1) throw { code: 'worker-error', message: 'boom' }; return { markdown: '# Second try' }; } });
  const { workspaceId } = await h.service.start(file('a.docx', 'bytes'));
  await h.service.whenIdle();
  assert.equal(h.workspaces.get(workspaceId).note.conversionStatus, 'failed');
  await h.service.retry(workspaceId);
  await h.service.whenIdle();
  assert.equal(h.workspaces.get(workspaceId).note.markdown, '# Second try');
  await assert.rejects(h.service.retry(workspaceId), { code: 'IMPORT_ALREADY_COMPLETE' });
  assert.equal(h.calls.convert.length, 2);
});

test('imports run one at a time in the order they were started', async () => {
  const order = [];
  const h = harness({ convert: async (bytes) => { order.push(new TextDecoder().decode(bytes)); return { markdown: 'ok' }; } });
  await h.service.start(file('a.pdf', 'first'));
  await h.service.start(file('b.pdf', 'second'));
  await h.service.whenIdle();
  assert.deepEqual(order, ['first', 'second']);
});

test('a converted document is edited like a note, while one still converting or failed cannot be', () => {
  const done = applyImportOutcome(upload(), { kind: 'completed', markdown: '# Cells' }, NOW);
  const saved = applyLocalNoteSave(done, { sourceId: id(2), expectedVersion: 2, title: 'Cells notes', markdown: '# Cells\n\nMore' }, NOW);
  assert.equal(saved.note.version, 3);
  assert.equal(saved.title, 'Cells notes');
  assert.equal(saved.sourceType, 'upload');
  assert.equal(saved.note.conversionStatus, 'completed');
  assert.equal(saved.note.originalFileName, 'lecture.docx');
  for (const status of ['pending', 'processing', 'failed']) {
    assert.throws(() => applyLocalNoteSave(upload({ conversionStatus: status }), { sourceId: id(2), expectedVersion: 1, title: 't', markdown: 'm' }, NOW), { code: 'SOURCE_NOT_FOUND' }, status);
  }
});

test('every screen shares one import store per library, so a running import is visible everywhere', () => {
  // Found in the browser: each page opened its own store, so the workspace page reported a running import as interrupted.
  assert.equal(createLocalImports(id(1)), createLocalImports(id(1)));
  assert.notEqual(createLocalImports(id(1)), createLocalImports(id(2)));
});
