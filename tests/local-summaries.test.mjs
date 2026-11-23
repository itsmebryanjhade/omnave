import assert from 'node:assert/strict';
import test from 'node:test';
import { buildSummary, isSummaryOutOfDate, markSummaryCurrent, normalizeSummaryInput } from '../features/desk/storage/summaryLogic.ts';
import { MAX_MARKDOWN_LENGTH, MAX_TITLE_LENGTH } from '../features/desk/noteModel.ts';
import { applyVersionedSave } from '../features/desk/storage/studyModel.ts';

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;
const NOW = '2026-11-14T00:00:00.000Z';
const note = { id: id(2), version: 2 };
const newId = () => id(900);

test('summary input is trimmed, defaults to the title Summary, and keeps the note limits', () => {
  assert.deepEqual(normalizeSummaryInput({ title: '  Week 1  ', markdown: '# Notes' }), { title: 'Week 1', markdown: '# Notes' });
  assert.deepEqual(normalizeSummaryInput({}), { title: 'Summary', markdown: '' });
  assert.equal(normalizeSummaryInput({ title: '   ' }).title, 'Summary');
  for (const bad of [{ title: 5 }, { markdown: 5 }, { title: 'T'.repeat(MAX_TITLE_LENGTH + 1) }, { markdown: 'x'.repeat(MAX_MARKDOWN_LENGTH + 1) }, null, []]) {
    assert.throws(() => normalizeSummaryInput(bad), { code: 'INVALID_SUMMARY', status: 400 }, JSON.stringify(bad)?.slice(0, 30));
  }
  assert.equal(normalizeSummaryInput({ markdown: 'x'.repeat(MAX_MARKDOWN_LENGTH) }).markdown.length, MAX_MARKDOWN_LENGTH);
});

test('a new summary starts at revision 1 and records the note revision it was written against', () => {
  const summary = buildSummary({ workspaceId: id(1), input: { markdown: 'short' }, note, newId, now: NOW });
  assert.deepEqual(summary, {
    id: id(900), workspaceId: id(1), title: 'Summary', markdown: 'short', version: 1, updatedAt: NOW,
    sourceNoteId: id(2), sourceNoteVersion: 2,
  });
  const standalone = buildSummary({ workspaceId: id(1), input: {}, note: null, newId, now: NOW });
  assert.equal(standalone.sourceNoteId, null);
  assert.equal(standalone.sourceNoteVersion, null);
});

test('a later note edit marks the summary out of date without changing it', () => {
  const summary = buildSummary({ workspaceId: id(1), input: { markdown: 'mine' }, note, newId, now: NOW });
  const snapshot = JSON.stringify(summary);
  assert.equal(isSummaryOutOfDate(summary, 2), false);
  assert.equal(isSummaryOutOfDate(summary, 3), true);
  assert.equal(JSON.stringify(summary), snapshot);
});

test('summaries with no linked note are never out of date', () => {
  const standalone = buildSummary({ workspaceId: id(1), input: {}, note: null, newId, now: NOW });
  assert.equal(isSummaryOutOfDate(standalone, 9), false);
  const linked = buildSummary({ workspaceId: id(1), input: {}, note, newId, now: NOW });
  assert.equal(isSummaryOutOfDate(linked, null), false);
});

test('keeping a summary as is only moves its linked note revision', () => {
  const summary = applyVersionedSave(buildSummary({ workspaceId: id(1), input: { markdown: 'mine' }, note, newId, now: NOW }), 1, { markdown: 'edited' }, '2026-11-15T00:00:00.000Z');
  const kept = markSummaryCurrent(summary, 5);
  assert.equal(kept.sourceNoteVersion, 5);
  assert.equal(kept.version, summary.version);
  assert.equal(kept.markdown, 'edited');
  assert.equal(kept.updatedAt, summary.updatedAt);
  assert.equal(summary.sourceNoteVersion, 2, 'the input is not mutated');
  assert.equal(markSummaryCurrent(summary, null), summary);
  assert.equal(isSummaryOutOfDate(kept, 5), false);
});

test('saving a summary uses the revision check', () => {
  const summary = buildSummary({ workspaceId: id(1), input: { markdown: 'a' }, note, newId, now: NOW });
  const next = applyVersionedSave(summary, 1, normalizeSummaryInput({ title: 'T', markdown: 'b' }), NOW);
  assert.equal(next.version, 2);
  assert.throws(() => applyVersionedSave(next, 1, {}, NOW), { code: 'SOURCE_VERSION_CONFLICT', status: 409 });
});
