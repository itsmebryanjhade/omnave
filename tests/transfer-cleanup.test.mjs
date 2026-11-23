import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { removeAccountTransfers, sweepExpiredTransfers } from '../features/desk/server/transferCleanup.ts';
import { createSweepHandler } from '../features/desk/server/transferSweepHandler.ts';

const USER = '11111111-1111-4111-a111-111111111111';
const OTHER = '22222222-2222-4222-a222-222222222222';
const NOW = new Date('2026-11-14T12:00:00.000Z');
const paths = (owner, n) => Array.from({ length: n }, (_, i) => `${owner}/${String(i).padStart(8, '0')}-0000-4000-a000-000000000000.omnave`);

test('account deletion removes every transfer file of the account, in batches, and never files outside its folder', async () => {
  const calls = [];
  const store = { listPaths: async (owner) => { calls.push(['list', owner]); return paths(owner, 250); }, remove: async (batch) => { calls.push(['remove', batch.length]); } };
  assert.equal(await removeAccountTransfers(store, USER), 250);
  assert.deepEqual(calls, [['list', USER], ['remove', 100], ['remove', 100], ['remove', 50]]);

  const foreign = { listPaths: async () => [...paths(USER, 1), ...paths(OTHER, 1)], remove: async () => { throw new Error('must not remove'); } };
  await assert.rejects(removeAccountTransfers(foreign, USER), /outside the account/);
  const traversal = { listPaths: async () => [`${USER}/../${OTHER}/x.omnave`], remove: async () => { throw new Error('must not remove'); } };
  await assert.rejects(removeAccountTransfers(traversal, USER), /outside the account/);
});

test('account deletion reports a storage failure instead of continuing, and does nothing when there are no files', async () => {
  await assert.rejects(removeAccountTransfers({ listPaths: async () => paths(USER, 3), remove: async () => { throw new Error('storage down'); } }, USER), /TRANSFER_ACCOUNT_CLEANUP_FAILED/);
  let removed = 0;
  assert.equal(await removeAccountTransfers({ listPaths: async () => [], remove: async () => { removed += 1; } }, USER), 0);
  assert.equal(removed, 0);
});

test('the sweep removes the file first and the row second, and keeps the row when the file cannot be removed', async () => {
  const order = [];
  const rows = [
    { id: 'a', storagePath: `${USER}/a.omnave` },
    { id: 'b', storagePath: `${OTHER}/b.omnave` },
  ];
  const store = {
    findExpired: async (now, limit) => { order.push(['find', now.toISOString(), limit]); return rows; },
    removeObjects: async (batch) => { order.push(['objects', batch]); },
    deleteRows: async (ids) => { order.push(['rows', ids]); },
  };
  const result = await sweepExpiredTransfers(store, NOW, 500);
  assert.deepEqual(result, { removed: 2, failed: 0 });
  assert.deepEqual(order.map(([name]) => name), ['find', 'objects', 'rows']);
  assert.equal(order[0][2], 500);

  const failing = { findExpired: async () => rows, removeObjects: async () => { throw new Error('down'); }, deleteRows: async () => { throw new Error('must not delete rows'); } };
  assert.deepEqual(await sweepExpiredTransfers(failing, NOW, 500), { removed: 0, failed: 2 });
});

test('the sweep handles large runs in batches and counts a failed batch without stopping the rest', async () => {
  const rows = Array.from({ length: 250 }, (_, i) => ({ id: String(i), storagePath: `${USER}/${i}.omnave` }));
  let batch = 0;
  const store = { findExpired: async () => rows, removeObjects: async () => { batch += 1; if (batch === 2) throw new Error('down'); }, deleteRows: async () => undefined };
  assert.deepEqual(await sweepExpiredTransfers(store, NOW, 500), { removed: 150, failed: 100 });
});

const request = (token) => new Request('http://x/api/transfers/sweep', { method: 'POST', headers: token === undefined ? {} : { authorization: `Bearer ${token}` } });

test('the sweep route is closed until a long secret is configured, and only the scheduler holding it can run it', async () => {
  let runs = 0;
  const handler = (secret) => createSweepHandler({ secret: () => secret, sweep: async () => { runs += 1; return { removed: 3, failed: 1 }; }, now: () => NOW });
  assert.equal((await handler(undefined).POST(request('anything'))).status, 503);
  assert.equal((await handler('short').POST(request('short'))).status, 503);
  const secret = 'a-long-random-secret-value-1234567890';
  assert.equal((await handler(secret).POST(request(undefined))).status, 401);
  assert.equal((await handler(secret).POST(request('wrong-secret-of-the-same-length-123456'))).status, 401);
  assert.equal((await handler(secret).POST(request(secret.slice(0, -1)))).status, 401);
  assert.equal(runs, 0);
  const ok = await handler(secret).POST(request(secret));
  assert.equal(ok.status, 200);
  assert.deepEqual(await ok.json(), { removed: 3, failed: 1 });
  assert.equal(runs, 1);
});

test('a failing sweep answers with a generic error that names no file', async () => {
  const secret = 'a-long-random-secret-value-1234567890';
  const handler = createSweepHandler({ secret: () => secret, sweep: async () => { throw new Error(`boom ${USER}/secret.omnave`); }, now: () => NOW });
  const response = await handler.POST(request(secret));
  assert.equal(response.status, 500);
  assert.ok(!JSON.stringify(await response.json()).includes('.omnave'));
});

test('account deletion cleans transfers before the account is deleted, and the sweep uses the service role only on the server', async () => {
  const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
  const account = await read('../app/api/account/route.ts');
  assert.match(account, /removeAccountTransfers/);
  assert.ok(account.indexOf('removeAccountTransfers') < account.indexOf('auth.admin.deleteUser'), 'transfers are removed before the account');
  const admin = await read('../features/desk/server/transferAdminStore.ts');
  assert.match(admin, /supabaseServer/);
  assert.match(admin, /study_transfers/);
  assert.match(admin, /\.lte\('expires_at'/);
  const route = await read('../app/api/transfers/sweep/route.ts');
  assert.match(route, /createSweepHandler/);
  assert.ok(route.split('\n').length < 20);
});
