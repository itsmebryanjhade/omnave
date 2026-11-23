import assert from 'node:assert/strict';
import test from 'node:test';
import { batchKey, planCloudDraftJob } from '../features/desk/drafts/cloudDraftRules.ts';
import { runCloudDraftJob } from '../features/desk/drafts/cloudDraftClient.ts';
import { generateDraftBatch } from '../features/desk/server/draftService.ts';

const ID = '11111111-1111-4111-8111-111111111111';

test('different transport attempts for the same batch share the original billing identity', () => {
  assert.equal(batchKey(ID, 0, 1), batchKey(ID, 0, 3));
  assert.notEqual(batchKey(ID, 0, 1), batchKey(ID, 1, 1));
});

test('a response lost after settlement cannot exceed the confirmed one-credit quote', async () => {
  const ledger = new Map();
  let generations = 0;
  const server = {
    rateLimit: () => true,
    reserve: async (_user, key, nonce) => {
      if (!ledger.has(key)) ledger.set(key, { state: 'RESERVED', nonce });
      return ledger.get(key);
    },
    settle: async (_user, key, state) => { ledger.get(key).state = state; },
    generate: async () => { generations++; return { cards: [{ front: 'Cell?', back: 'Unit of life.' }] }; },
    allowance: async () => ({}),
  };
  const job = planCloudDraftJob({ cards: 10, text: 'Cells are the basic units of life. The cell membrane controls movement into and out of the cell.' });
  const result = await runCloudDraftJob({ job, workspaceId: ID, noteTitle: 'Cells' }, {
    online: () => true, baseUrl: '', newId: () => ID,
    store: { receiveBatch: async () => { assert.fail('the response was lost'); } },
    fetch: async (_url, init) => {
      await generateDraftBatch(server, 'owner', JSON.parse(init.body));
      throw new TypeError('response lost after generation completed');
    },
  });
  assert.equal(generations, 1);
  assert.equal([...ledger.values()].filter((row) => row.state === 'CONSUMED').length, job.credits);
  assert.equal(result.stopped.reason, 'failed');
});
