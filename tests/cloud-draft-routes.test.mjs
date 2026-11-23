import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createDraftHandlers } from '../features/desk/server/draftRouteHandlers.ts';
import { createRateLimiter, refundStaleDrafts } from '../features/desk/server/draftService.ts';
import { CloudDraftError } from '../features/desk/drafts/cloudDraftRules.ts';

const USER = '11111111-1111-4111-a111-111111111111';
const OTHER = '22222222-2222-4222-a222-222222222222';
const JOB = '33333333-3333-4333-a333-333333333333';
const NOW = new Date('2026-11-14T12:00:00.000Z');
const SOURCE = 'Mitochondria make ATP for the cell and power most of its work. '.repeat(4);

const body = (extra = {}) => ({ jobId: JOB, batchIndex: 0, attempt: 1, text: SOURCE, avoidFronts: [], ...extra });
const post = (payload) => new Request('http://x/api/drafts/flashcards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: typeof payload === 'string' ? payload : JSON.stringify(payload) });

function setup({ reserveState = 'RESERVED', limit = false, generateError = null, refundError = null, allowed = true, cards } = {}) {
  const calls = [];
  const deps = {
    rateLimit: (user) => { calls.push(['rateLimit', user]); return allowed; },
    async reserve(user, key, nonce) {
      calls.push(['reserve', user, key]);
      if (limit) throw new CloudDraftError('CLOUD_DRAFT_LIMIT', 'You have no draft credits left this month.', 402);
      return { state: reserveState, nonce: reserveState === 'RESERVED' ? nonce : 'someone-else' };
    },
    async generate(args) {
      calls.push(['generate', args]);
      if (generateError) throw generateError;
      return { cards: cards ?? [{ front: 'What makes ATP?', back: 'Mitochondria' }], quality: { requested: 10, returned: 1, kept: 1, dropped: {} } };
    },
    async settle(user, key, state) {
      calls.push(['settle', user, key, state]);
      if (state === 'REFUNDED' && refundError) throw refundError;
    },
    async allowance(user) { calls.push(['allowance', user]); return { limit: 10, consumed: 2, reserved: 0, remaining: 8, resetsAt: '2026-12-01T00:00:00.000Z' }; },
  };
  const handlers = createDraftHandlers({ authenticate: async () => ({ supabase: {}, user: { id: USER } }), createDeps: () => deps, now: () => NOW });
  return { calls, handlers, deps };
}
const names = (calls) => calls.map(([name]) => name);
const err = async (response) => (await response.json()).error;

test('both routes need a signed-in user, and nothing else runs without one', async () => {
  let created = 0;
  const handlers = createDraftHandlers({
    authenticate: async () => { const e = new Error('Authentication required'); e.name = 'AuthenticationError'; throw e; },
    createDeps: () => { created += 1; return {}; }, now: () => NOW,
  });
  assert.equal((await handlers.POST(post(body()))).status, 401);
  assert.equal((await handlers.allowance(new Request('http://x/api/drafts/allowance'))).status, 401);
  assert.equal(created, 0);
});

test('a bad request is refused before any credit is reserved', async () => {
  const cases = [
    ['not json', 'CLOUD_DRAFT_INVALID_REQUEST'],
    [body({ jobId: 'nope' }), 'CLOUD_DRAFT_INVALID_JOB'],
    [body({ batchIndex: 5 }), 'CLOUD_DRAFT_INVALID_JOB'],
    [body({ batchIndex: -1 }), 'CLOUD_DRAFT_INVALID_JOB'],
    [body({ batchIndex: 1.5 }), 'CLOUD_DRAFT_INVALID_JOB'],
    [body({ attempt: 0 }), 'CLOUD_DRAFT_INVALID_JOB'],
    [body({ attempt: 4 }), 'CLOUD_DRAFT_INVALID_JOB'],
    [body({ text: 'too short' }), 'CLOUD_DRAFT_TEXT_TOO_SHORT'],
    [body({ text: 5 }), 'CLOUD_DRAFT_TEXT_TOO_SHORT'],
    [body({ text: 'x '.repeat(7000) }), 'CLOUD_DRAFT_TEXT_TOO_LONG'],
    [body({ avoidFronts: 'x' }), 'CLOUD_DRAFT_INVALID_REQUEST'],
    [body({ avoidFronts: [1, 2] }), 'CLOUD_DRAFT_INVALID_REQUEST'],
    [body({ avoidFronts: Array.from({ length: 101 }, (_, i) => `f${i}`) }), 'CLOUD_DRAFT_INVALID_REQUEST'],
  ];
  for (const [payload, code] of cases) {
    const { calls, handlers } = setup();
    const response = await handlers.POST(post(payload));
    assert.equal(response.status, 400, code);
    assert.equal((await err(response)).code, code);
    assert.ok(!names(calls).includes('reserve') && !names(calls).includes('generate'), code);
  }
});

test('a good batch is reserved, generated, then charged once, in that order, for the signed-in user', async () => {
  const { calls, handlers } = setup();
  const response = await handlers.POST(post({ ...body(), userId: OTHER }));
  assert.equal(response.status, 200);
  assert.deepEqual(names(calls), ['rateLimit', 'reserve', 'generate', 'settle']);
  assert.ok(calls.every(([, user]) => user === undefined || typeof user !== 'string' || user === USER), 'the body cannot choose the account');
  assert.deepEqual(calls[1], ['reserve', USER, `${JOB}:0:1`]);
  assert.deepEqual(calls[3], ['settle', USER, `${JOB}:0:1`, 'CONSUMED']);
  const args = calls[2][1];
  assert.deepEqual([args.userId, args.count, args.text], [USER, 10, SOURCE.trim()]);
  const result = await response.json();
  assert.deepEqual(result.cards, [{ front: 'What makes ATP?', back: 'Mitochondria' }]);
  assert.equal(result.jobId, JOB);
  assert.equal(result.batchIndex, 0);
  assert.ok(!JSON.stringify(result).includes('Mitochondria make ATP for the cell'), 'the source text is never echoed');
});

test('earlier fronts reach the generator, cleaned and capped', async () => {
  const { calls, handlers } = setup();
  await handlers.POST(post(body({ avoidFronts: ['  What is ATP?  ', 'x'.repeat(500)] })));
  const args = calls.find(([name]) => name === 'generate')[1];
  assert.equal(args.avoidFronts.length, 2);
  assert.equal(args.avoidFronts[0], 'What is ATP?');
  assert.ok(args.avoidFronts[1].length <= 120);
});

test('out of credits: refused with a clear message, nothing generated, nothing to settle', async () => {
  const { calls, handlers } = setup({ limit: true });
  const response = await handlers.POST(post(body()));
  assert.equal(response.status, 402);
  assert.equal((await err(response)).code, 'CLOUD_DRAFT_LIMIT');
  assert.deepEqual(names(calls), ['rateLimit', 'reserve']);
});

test('a provider failure refunds the credit and answers with a generic retryable error that names nothing', async () => {
  const { calls, handlers } = setup({ generateError: new Error(`provider 500 while reading: ${SOURCE}`) });
  const response = await handlers.POST(post(body()));
  assert.equal(response.status, 502);
  const error = await err(response);
  assert.equal(error.code, 'CLOUD_DRAFT_PROVIDER_FAILED');
  assert.ok(!JSON.stringify(error).includes('Mitochondria'), 'no source text in the error');
  assert.deepEqual(calls.at(-1), ['settle', USER, `${JOB}:0:1`, 'REFUNDED']);
  assert.ok(!calls.some(([name, , , state]) => name === 'settle' && state === 'CONSUMED'));
});

test('a reply with no usable cards refunds the credit and says so', async () => {
  const { calls, handlers } = setup({ generateError: new CloudDraftError('CLOUD_DRAFT_EMPTY', 'The AI service did not return any usable cards.', 502) });
  const response = await handlers.POST(post(body()));
  assert.equal(response.status, 502);
  assert.equal((await err(response)).code, 'CLOUD_DRAFT_EMPTY');
  assert.equal(calls.at(-1)[3], 'REFUNDED');
});

test('if the refund itself fails, the learner still gets the original error', async () => {
  const { handlers } = setup({ generateError: new Error('boom'), refundError: new Error('ledger down') });
  const response = await handlers.POST(post(body()));
  assert.equal(response.status, 502);
  assert.equal((await err(response)).code, 'CLOUD_DRAFT_PROVIDER_FAILED');
});

test('a repeated key is never generated or charged twice', async () => {
  for (const reserveState of ['CONSUMED', 'REFUNDED', 'RESERVED-OTHER']) {
    const { calls, handlers } = setup({ reserveState: reserveState === 'RESERVED-OTHER' ? 'RESERVED' : reserveState });
    if (reserveState === 'RESERVED-OTHER') {
      // an existing reservation: the nonce we sent does not come back
      const response = await createDraftHandlers({
        authenticate: async () => ({ supabase: {}, user: { id: USER } }), now: () => NOW,
        createDeps: () => ({ rateLimit: () => true, reserve: async () => ({ state: 'RESERVED', nonce: 'another-request' }), generate: async () => { throw new Error('must not run'); }, settle: async () => { throw new Error('must not settle'); }, allowance: async () => ({}) }),
      }).POST(post(body()));
      assert.equal(response.status, 409);
      assert.equal((await err(response)).code, 'CLOUD_DRAFT_DUPLICATE');
      continue;
    }
    const response = await handlers.POST(post(body()));
    assert.equal(response.status, 409, reserveState);
    assert.ok(!names(calls).includes('generate') && !names(calls).includes('settle'), reserveState);
  }
});

test('too many requests in a short time are refused before anything is reserved', async () => {
  const { calls, handlers } = setup({ allowed: false });
  const response = await handlers.POST(post(body()));
  assert.equal(response.status, 429);
  assert.equal((await err(response)).code, 'CLOUD_DRAFT_RATE_LIMITED');
  assert.deepEqual(names(calls), ['rateLimit']);
});

test('the allowance route reports the learner\'s credits left', async () => {
  const { handlers, calls } = setup();
  const response = await handlers.allowance(new Request('http://x/api/drafts/allowance'));
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { allowance: { limit: 10, consumed: 2, reserved: 0, remaining: 8, resetsAt: '2026-12-01T00:00:00.000Z' } });
  assert.deepEqual(calls, [['allowance', USER]]);
});

test('reservations left over by a crash are refunded after 15 minutes', async () => {
  let cutoff;
  const refunded = await refundStaleDrafts({ refundReservedBefore: async (date) => { cutoff = date; return 3; } }, NOW);
  assert.equal(refunded, 3);
  assert.equal(cutoff.toISOString(), '2026-11-14T11:45:00.000Z');
});

test('the route files are thin; the engine call uses the draft prompt version and keeps text out of logs', async () => {
  const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
  for (const path of ['../app/api/drafts/flashcards/route.ts', '../app/api/drafts/allowance/route.ts']) {
    const source = await read(path);
    assert.match(source, /requireAuthenticatedUser/, path);
    assert.ok(source.split('\n').length < 25, `${path} should be thin`);
  }
  const engine = await read('../features/desk/server/draftEngine.ts');
  assert.match(engine, /promptVersion: 'draft-cards-v1'/);
  assert.match(engine, /stage: 'assessments'/);
  assert.match(engine, /parseDraftReply/);
  assert.doesNotMatch(engine, /console\./);
  const core = await read('../lib/ai-engine.ts');
  assert.match(core, /prompt_version: request\.promptVersion \?\? AI_PROMPT_VERSION/);
  assert.match(core, /materialId: string \| null/);
  const store = await read('../features/desk/server/draftLedgerStore.ts');
  assert.match(store, /reserve_usage/);
  assert.match(store, /settle_usage/);
  assert.match(store, /'draft'/);
  assert.doesNotMatch(store, /console\./);
});

test('the rate limiter allows 12 a minute per learner, separately for each learner, and recovers', () => {
  let now = 0;
  const allow = createRateLimiter(12, 60_000, () => now);
  for (let i = 0; i < 12; i += 1) assert.equal(allow(USER), true);
  assert.equal(allow(USER), false);
  assert.equal(allow(OTHER), true);
  now = 60_001;
  assert.equal(allow(USER), true);
});

test('if the learner cancelled while the batch was being written, the credit is refunded and no cards are returned', async () => {
  const controller = new AbortController();
  const { calls, handlers, deps } = setup();
  const original = deps.generate;
  deps.generate = async (args) => { controller.abort(); return original(args); }; // the browser disconnects while the AI service works
  const request = new Request('http://x/api/drafts/flashcards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body()), signal: controller.signal });
  const response = await handlers.POST(request);
  assert.equal(response.status, 499);
  assert.equal((await err(response)).code, 'CLOUD_DRAFT_CANCELLED');
  assert.deepEqual(calls.at(-1), ['settle', USER, `${JOB}:0:1`, 'REFUNDED']);
  assert.ok(!calls.some(([name, , , state]) => name === 'settle' && state === 'CONSUMED'));
});

test('a request that was already cancelled before the credit was reserved never reserves one', async () => {
  const controller = new AbortController();
  controller.abort();
  const { calls, handlers } = setup();
  const response = await handlers.POST(new Request('http://x/api/drafts/flashcards', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(body()), signal: controller.signal }));
  assert.equal(response.status, 499);
  assert.ok(!names(calls).includes('reserve') && !names(calls).includes('generate'));
});
