import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { groupDraftJobs, normalizeDraftBatch } from '../features/desk/drafts/draftBatch.ts';

const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, '0')}`;

test('draft jobs carry the batch number of each card, so an edit is saved to the right batch', () => {
  const batch = (index, from) => normalizeDraftBatch({ jobId: id(1), batchIndex: index, workspaceId: id(2), noteTitle: 'n', cards: [{ id: id(from), front: `F${from}`, back: 'B' }, { id: id(from + 1), front: `F${from + 1}`, back: 'B' }] }, '2026-11-14T12:00:00.000Z');
  const [job] = groupDraftJobs([batch(1, 20), batch(0, 10)]);
  assert.deepEqual(job.cards.map((card) => [card.front, card.batchIndex]), [['F10', 0], ['F11', 0], ['F20', 1], ['F21', 1]]);
});

test('the cloud section shows the notice, the exact text, the quote and the allowance, and asks before anything is sent', async () => {
  const section = await read('../features/desk/components/CloudDraftSection.tsx');
  const displayed=section+await read('../features/desk/components/GenerationSourcePicker.tsx');
  for (const needle of [
    'Write cards with cloud AI', 'CLOUD_DRAFT_NOTICE', 'quoteLines', 'planCloudDraftJob', 'fetchAllowance', 'runCloudDraftJob',
    'Send and write cards', 'aria-label="Exact text that will be sent"', 'readOnly', 'role="progressbar"', 'AbortController', 'Cancel',
    'role="alert"', 'Unreviewed AI drafts', 'Review these cards', 'Discard', 'label="Number of cards"', 'motion-reduce:',
  ]) assert.ok(displayed.includes(needle), `missing ${needle}`);
  assert.equal(section.split('runCloudDraftJob(').length - 1, 1, 'one call site, behind the confirm button');
  assert.equal(section.split('fetchAllowance(').length - 1, 1, 'one call site, behind the first button');
});

test('nothing contacts the account when the section loads: the only effect reads the device', async () => {
  const section = await read('../features/desk/components/CloudDraftSection.tsx');
  const effects = section.match(/useEffect\(/g) ?? [];
  assert.equal(effects.length, 1);
  const body = section.slice(section.indexOf('useEffect('), section.indexOf('}, [', section.indexOf('useEffect(')));
  assert.match(body, /listJobs/);
  assert.doesNotMatch(body, /fetchAllowance|runCloudDraftJob|fetch\(/);
});

test('AI cards enter the same review list, are editable, are saved as they change, and the job is removed once a set is created', async () => {
  const panel = await read('../features/desk/components/FlashcardDraftPanel.tsx');
  assert.match(panel, /CloudDraftSection/);
  assert.match(panel, /discardJob/);
  assert.match(panel, /saveEdits/);
  assert.match(panel, /onBlur/);
  assert.match(panel, /AI draft/);
  const model = await read('../features/desk/templates/drafts.ts');
  assert.match(model, /source: 'term-definition' \| 'table' \| 'cloze' \| 'ai'/);
  const controller = await read('../features/desk/components/NoteWorkspaceController.tsx');
  assert.match(controller, /workspaceId=\{workspace\.id\}/);
  assert.match(controller, /drafts=\{notes\.drafts\}/);
});

test('the section is shown only where drafts can be stored, so hosted mode is unchanged', async () => {
  const panel = await read('../features/desk/components/FlashcardDraftPanel.tsx');
  assert.match(panel, /draftStore && workspaceId/);
});
