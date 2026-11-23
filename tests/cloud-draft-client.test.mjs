import assert from 'node:assert/strict';
import test from 'node:test';
import { fetchAllowance, runCloudDraftJob } from '../features/desk/drafts/cloudDraftClient.ts';
import { planCloudDraftJob } from '../features/desk/drafts/cloudDraftRules.ts';
import { normalizeDraftBatch } from '../features/desk/drafts/draftBatch.ts';
import { LocalNoteError } from '../features/desk/noteModel.ts';

const WORKSPACE = '22222222-2222-4222-a222-222222222222';
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const failure = (status, code, message) => json(status, { error: { code, message } });
const job = (cards = 30) => planCloudDraftJob({ cards, text: 'Mitochondria make ATP for the cell and power most of its work. '.repeat(4) });

// A scripted server: one answer per request, in order. A function answer can throw (a lost response or a cancel).
function setup({ answers = [], online = true, saveError = null } = {}) {
  const events = [];
  const requests = [];
  const saved = [];
  const deps = {
    online: () => online,
    baseUrl: '',
    async fetch(url, init = {}) {
      const method = init.method ?? 'GET';
      if (method === 'GET') { events.push('get'); return answers.shift()?.() ?? json(200, { allowance: { limit: 10, consumed: 0, reserved: 0, remaining: 10, resetsAt: 'x' } }); }
      const body = JSON.parse(init.body);
      requests.push({ url, body, signal: init.signal });
      events.push(`post:${body.batchIndex}:${body.attempt}`);
      const answer = answers.shift();
      if (!answer) {
        return json(200, { jobId: body.jobId, batchIndex: body.batchIndex, cards: Array.from({ length: 10 }, (_, i) => ({ front: `Front ${body.batchIndex}-${i}`, back: `Back ${body.batchIndex}-${i}` })) });
      }
      return answer(body);
    },
    store: {
      async receiveBatch(input) {
        events.push(`save:${input.batchIndex}`);
        if (saveError) throw saveError;
        const stored = normalizeDraftBatch(input, '2026-11-14T12:00:00.000Z');
        saved.push(stored);
        return true;
      },
    },
    newId: (() => { let i = 0; return () => `00000000-0000-4000-8000-${String(900000 + (i += 1)).padStart(12, '0')}`; })(),
  };
  return { deps, events, requests, saved };
}
const run = (context, options = {}, cards = 30) => runCloudDraftJob({ job: job(cards), workspaceId: WORKSPACE, noteTitle: 'Cell biology' }, context.deps, options);

test('offline or without the browser online flag, nothing is sent or saved', async () => {
  const context = setup({ online: false });
  await assert.rejects(run(context), (error) => error.code === 'OFFLINE' && /online/i.test(error.message));
  await assert.rejects(fetchAllowance(context.deps), (error) => error.code === 'OFFLINE');
  assert.deepEqual(context.events, []);
});

test('batches run one at a time, each saved before the next is requested, with the earlier fronts passed along', async () => {
  const context = setup();
  const progress = [];
  const result = await run(context, { onProgress: (p) => progress.push([p.batchIndex, p.batches, p.cardsSaved]) });
  assert.deepEqual(context.events, ['post:0:1', 'save:0', 'post:1:1', 'save:1', 'post:2:1', 'save:2']);
  assert.deepEqual([result.completedBatches, result.cardsSaved, result.stopped, result.batchesNotRun], [3, 30, null, 0]);
  assert.deepEqual(progress, [[0, 3, 0], [1, 3, 10], [2, 3, 20], [3, 3, 30]]);
  const [first, second, third] = context.requests.map((r) => r.body);
  assert.ok(UUID.test(first.jobId) && first.jobId === second.jobId && second.jobId === third.jobId);
  assert.deepEqual(first.avoidFronts, []);
  assert.equal(second.avoidFronts.length, 10);
  assert.equal(third.avoidFronts.length, 20);
  assert.ok(context.requests.every((r) => r.body.text === job().text));
  assert.deepEqual(Object.keys(first).sort(), ['attempt', 'avoidFronts', 'batchIndex', 'jobId', 'text']);
  const ids = context.saved.flatMap((batch) => batch.cards.map((card) => card.id));
  assert.equal(new Set(ids).size, 30);
  assert.ok(ids.every((id) => UUID.test(id)));
  assert.ok(context.saved.every((batch) => batch.workspaceId === WORKSPACE && batch.noteTitle === 'Cell biology' && batch.jobId === first.jobId));
});

test('cancelling between batches keeps what arrived and reports what did not run', async () => {
  const context = setup();
  const controller = new AbortController();
  const result = await run(context, { signal: controller.signal, onProgress: (p) => { if (p.batchIndex === 1) controller.abort(); } });
  assert.deepEqual(context.events, ['post:0:1', 'save:0']);
  assert.equal(result.stopped.reason, 'cancelled');
  assert.deepEqual([result.completedBatches, result.cardsSaved, result.batchesNotRun], [1, 10, 2]);
  assert.equal(context.saved.length, 1);
});

test('cancelling during a request stops at once, saves nothing for that batch, and says it may still be charged', async () => {
  const abort = () => { throw new DOMException('cancelled', 'AbortError'); };
  const context = setup({ answers: [null, abort].map((x) => x && (() => x())) });
  context.deps.fetch = ((original) => async (url, init) => original(url, init))(context.deps.fetch);
  const result = await run(context);
  assert.equal(result.stopped.reason, 'cancelled');
  assert.match(result.stopped.message, /may still be charged/i);
  assert.deepEqual([result.completedBatches, context.saved.length], [1, 1]);
});

test('running out of credits stops at that batch and keeps the finished ones', async () => {
  const context = setup({ answers: [null, () => failure(402, 'CLOUD_DRAFT_LIMIT', 'You have no draft credits left this month.')] });
  const result = await run(context);
  assert.deepEqual([result.stopped.reason, result.stopped.code, result.completedBatches, result.batchesNotRun], ['limit', 'CLOUD_DRAFT_LIMIT', 1, 2]);
  assert.match(result.stopped.message, /no draft credits left/);
  assert.equal(context.requests.length, 2);
});

test('a provider failure stops the job without retrying forever, keeps earlier batches, and says you were not charged', async () => {
  const context = setup({ answers: [null, null, () => failure(502, 'CLOUD_DRAFT_PROVIDER_FAILED', 'The AI service could not write these cards. You were not charged. Try again in a moment.')] });
  const result = await run(context);
  assert.deepEqual([result.stopped.reason, result.completedBatches, result.cardsSaved], ['failed', 2, 20]);
  assert.match(result.stopped.message, /not charged/);
  assert.equal(context.requests.length, 3);
});

test('a lost response stops without silently authorizing another charged attempt', async () => {
  const lost = () => { throw new TypeError('network lost'); };
  const retried = setup({ answers: [lost] });
  const result = await run(retried, {}, 10);
  assert.deepEqual(retried.events, ['post:0:1']);
  assert.equal(result.completedBatches, 0);
  assert.match(result.stopped.message, /may.*charged|credits/i);

  const twice = setup({ answers: [lost, lost] });
  const stopped = await run(twice, {}, 10);
  assert.deepEqual(twice.events, ['post:0:1']);
  assert.equal(stopped.stopped.reason, 'failed');
  assert.equal(stopped.completedBatches, 0);
});

test('an already handled batch is not regenerated under another billing key', async () => {
  const dup = () => failure(409, 'CLOUD_DRAFT_DUPLICATE', 'This batch was already requested. Start the batch again.');
  const recovered = setup({ answers: [dup, dup] });
  const ok = await run(recovered, {}, 10);
  assert.deepEqual(recovered.events, ['post:0:1']);
  assert.equal(ok.completedBatches, 0);
  const stuck = setup({ answers: [dup, dup, dup] });
  const stopped = await run(stuck, {}, 10);
  assert.equal(stuck.requests.length, 1);
  assert.equal(stopped.stopped.reason, 'failed');
});

test('signed out and rate limited are reported plainly and stop the job', async () => {
  const signedOut = await run(setup({ answers: [() => failure(401, 'UNAUTHENTICATED', 'Authentication required')] }), {}, 10);
  assert.equal(signedOut.stopped.reason, 'signed-out');
  assert.match(signedOut.stopped.message, /sign in/i);
  const limited = await run(setup({ answers: [null, () => failure(429, 'CLOUD_DRAFT_RATE_LIMITED', 'Too many requests. Wait a moment and try again.')] }), {}, 20);
  assert.equal(limited.stopped.reason, 'failed');
  assert.equal(limited.completedBatches, 1);
});

test('a batch that cannot be saved on the device stops the job and says so', async () => {
  const context = setup({ saveError: new LocalNoteError('LOCAL_STORAGE_QUOTA_EXCEEDED', 'Device storage is full. Your earlier saved work is unchanged; free some space and try again.') });
  const result = await run(context);
  assert.equal(result.stopped.reason, 'storage');
  assert.match(result.stopped.message, /storage is full/);
  assert.deepEqual(context.events, ['post:0:1', 'save:0']);
  assert.equal(result.unsavedBatch.cards.length, 10, 'paid output remains available for local recovery');
  assert.equal(result.unsavedBatch.workspaceId, WORKSPACE);
});

test('a reply that is not usable is not saved and stops the job', async () => {
  const eleven = () => json(200, { jobId: 'x', batchIndex: 0, cards: Array.from({ length: 11 }, (_, i) => ({ front: `F${i}`, back: `B${i}` })) });
  const context = setup({ answers: [eleven] });
  const result = await run(context, {}, 10);
  assert.equal(result.stopped.reason, 'failed');
  assert.equal(context.saved.length, 0);
  const html = setup({ answers: [() => new Response('<html>gateway</html>', { status: 200 })] });
  const garbled = await run(html, {}, 10);
  assert.equal(garbled.stopped.reason, 'failed');
});

test('the allowance is read on request only, and a signed-out answer is an error', async () => {
  const context = setup();
  assert.deepEqual(await fetchAllowance(context.deps), { limit: 10, consumed: 0, reserved: 0, remaining: 10, resetsAt: 'x' });
  const signedOut = setup({ answers: [() => failure(401, 'UNAUTHENTICATED', 'Authentication required')] });
  await assert.rejects(fetchAllowance(signedOut.deps), (error) => error.code === 'UNAUTHENTICATED');
});
