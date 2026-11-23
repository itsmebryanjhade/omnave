import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createTransferCollectionHandlers, createTransferItemHandlers } from '../features/desk/server/transferRouteHandlers.ts';
import { TransferError } from '../features/desk/transfer/transferRules.ts';

const USER = '11111111-1111-4111-a111-111111111111';
const OTHER = '22222222-2222-4222-a222-222222222222';
const ID = '33333333-3333-4333-a333-333333333333';
const NOW = new Date('2026-11-14T12:00:00.000Z');
const HOUR = 3_600_000;
const iso = (ms) => new Date(NOW.getTime() + ms).toISOString();

const body = (extra = {}) => ({ fileName: 'omnave-2026-11-14.omnave', sizeBytes: 1000, sha256: 'a'.repeat(64), schemaVersion: 1, workspaceCount: 2, recordCount: 3, originalCount: 1, includesHistory: true, ...extra });
const makeRow = (id, owner, extra = {}) => ({ id, owner, fileName: 'x.omnave', sizeBytes: 1000, sha256: 'a'.repeat(64), schemaVersion: 1, workspaceCount: 1, recordCount: 1, originalCount: 0, includesHistory: false, status: 'ready', storagePath: `${owner}/${id}.omnave`, createdAt: iso(-HOUR), expiresAt: iso(24 * HOUR), completedAt: iso(-HOUR), ...extra });

// A fake store that, like the real one, can only see its own account's rows.
function setup({ rows = [], objects = new Set(), failRemove = false, incomplete = false, quota = null } = {}) {
  const db = { rows: [...rows], objects, calls: [] };
  const stores = new Map();
  const createStore = (_supabase, userId) => {
    const own = () => db.rows.filter((row) => row.owner === userId);
    const store = {
      async listOwn() { return own(); },
      async getOwn(id) { return own().find((row) => row.id === id) ?? null; },
      async insert(input) {
        db.calls.push(['insert', userId, input]);
        if (quota) throw quota;
        const row = makeRow(`${'4'.repeat(8)}-4444-4444-a444-${String(db.rows.length).padStart(12, '0')}`, userId, { ...input, status: 'pending', completedAt: null, createdAt: NOW.toISOString(), expiresAt: iso(7 * 24 * HOUR) });
        db.rows.push(row);
        return row;
      },
      async markReady(id) {
        db.calls.push(['markReady', userId, id]);
        if (incomplete) throw new TransferError('TRANSFER_UPLOAD_INCOMPLETE', 'The upload did not finish.', 409);
        const row = own().find((item) => item.id === id);
        row.status = 'ready'; row.completedAt = NOW.toISOString();
        return row;
      },
      async deleteRow(id) { db.calls.push(['deleteRow', userId, id]); db.rows = db.rows.filter((row) => !(row.owner === userId && row.id === id)); },
      async removeObject(path) {
        db.calls.push(['removeObject', userId, path]);
        if (failRemove) throw new Error('storage down');
        db.objects.delete(path);
      },
      async signUpload(path) { db.calls.push(['signUpload', userId, path]); return { path, token: 'tok', signedUrl: `https://storage.test/upload/${path}` }; },
      async signDownload(path, seconds) { db.calls.push(['signDownload', userId, path, seconds]); return `https://storage.test/download/${path}`; },
    };
    stores.set(userId, store);
    return store;
  };
  const as = (userId) => async () => ({ supabase: {}, user: { id: userId } });
  const deps = (userId = USER) => ({ authenticate: as(userId), createStore, now: () => NOW });
  return { db, collection: (u) => createTransferCollectionHandlers(deps(u)), item: (u) => createTransferItemHandlers(deps(u)) };
}
const post = (url, payload) => new Request(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload) });
const ctx = (id = ID) => ({ params: Promise.resolve({ id }) });
const unauthenticated = async () => { const error = new Error('Authentication required'); error.name = 'AuthenticationError'; throw error; };

test('every route needs a signed-in user', async () => {
  const { db } = setup();
  const deps = { authenticate: unauthenticated, createStore: () => { throw new Error('store must not be created'); }, now: () => NOW };
  const collection = createTransferCollectionHandlers(deps);
  const item = createTransferItemHandlers(deps);
  for (const response of [
    await collection.POST(post('http://x/api/transfers', body())), await collection.GET(new Request('http://x/api/transfers')),
    await item.complete(post('http://x/c', {}), ctx()), await item.download(new Request('http://x/d'), ctx()), await item.remove(new Request('http://x/r', { method: 'DELETE' }), ctx()),
  ]) assert.equal(response.status, 401);
  assert.equal(db.calls.length, 0);
});

test('sending validates first, then registers a pending transfer and returns an upload target for that exact path', async () => {
  const { db, collection } = setup();
  const bad = await collection().POST(post('http://x/api/transfers', body({ fileName: 'notes.pdf' })));
  assert.equal(bad.status, 400);
  assert.equal((await bad.json()).error.code, 'TRANSFER_INVALID_FILE');
  assert.equal(db.calls.filter(([name]) => name === 'insert').length, 0);
  const malformed = await collection().POST(new Request('http://x/api/transfers', { method: 'POST', body: 'not json' }));
  assert.equal(malformed.status, 400);

  const response = await collection().POST(post('http://x/api/transfers', { ...body(), libraryId: 'leak' }));
  assert.equal(response.status, 201);
  const created = await response.json();
  assert.equal(created.transfer.status, 'pending');
  assert.equal(created.upload.path, `${USER}/${created.transfer.id}.omnave`);
  assert.equal(created.upload.token, 'tok');
  assert.ok(!JSON.stringify(created).includes('leak'));
  assert.ok(!('owner' in created.transfer) && !('storagePath' in created.transfer));
  const insert = db.calls.find(([name]) => name === 'insert');
  assert.equal(insert[1], USER);
  assert.ok(!('libraryId' in insert[2]));
});

test('the quota is checked before anything is registered, and a database refusal is reported the same way', async () => {
  const active = Array.from({ length: 5 }, (_, i) => makeRow(`5555555${i}-5555-4555-a555-555555555555`, USER));
  const { db, collection } = setup({ rows: active });
  const response = await collection().POST(post('http://x/api/transfers', body()));
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error.code, 'TRANSFER_QUOTA_COUNT');
  assert.equal(db.calls.filter(([name]) => name === 'insert').length, 0);
  const raced = setup({ quota: new TransferError('TRANSFER_QUOTA_COUNT', 'full', 409) });
  assert.equal((await raced.collection().POST(post('http://x/api/transfers', body()))).status, 409);
});

test('expired and abandoned transfers of the owner are cleaned up first, object before row, and others are left alone', async () => {
  const rows = [
    makeRow('aaaaaaaa-aaaa-4aaa-aaaa-aaaaaaaaaaaa', USER, { expiresAt: iso(-1000) }),
    makeRow('bbbbbbbb-bbbb-4bbb-abbb-bbbbbbbbbbbb', USER, { status: 'pending', createdAt: iso(-2 * HOUR), completedAt: null }),
    makeRow('cccccccc-cccc-4ccc-accc-cccccccccccc', USER),
    makeRow('dddddddd-dddd-4ddd-addd-dddddddddddd', OTHER, { expiresAt: iso(-1000) }),
  ];
  const { db, collection } = setup({ rows });
  const response = await collection().GET(new Request('http://x/api/transfers'));
  const listed = await response.json();
  assert.deepEqual(listed.transfers.map((t) => t.id), ['cccccccc-cccc-4ccc-accc-cccccccccccc']);
  for (const id of ['aaaaaaaa', 'bbbbbbbb']) {
    const removeAt = db.calls.findIndex(([name, , target]) => name === 'removeObject' && String(target).includes(id));
    const deleteAt = db.calls.findIndex(([name, , target]) => name === 'deleteRow' && String(target).includes(id));
    assert.ok(removeAt !== -1 && deleteAt > removeAt, `${id}: object removed before the row`);
  }
  assert.ok(db.rows.some((row) => row.owner === OTHER), 'another account is untouched');
  assert.ok(!db.calls.some(([, user]) => user === OTHER));
});

test('the list shows ready, unexpired transfers with only public fields', async () => {
  const { collection } = setup({ rows: [makeRow(ID, USER)] });
  const [first] = (await (await collection().GET(new Request('http://x/api/transfers'))).json()).transfers;
  assert.deepEqual(Object.keys(first).sort(), ['createdAt', 'expiresAt', 'fileName', 'id', 'includesHistory', 'originalCount', 'recordCount', 'schemaVersion', 'sha256', 'sizeBytes', 'status', 'workspaceCount']);
});

test('completing marks it ready, is repeatable, and says so when the file never arrived', async () => {
  const pending = makeRow(ID, USER, { status: 'pending', completedAt: null });
  const { item, db } = setup({ rows: [pending] });
  const first = await item().complete(post('http://x/c', {}), ctx());
  assert.equal(first.status, 200);
  assert.equal((await first.json()).transfer.status, 'ready');
  const again = await item().complete(post('http://x/c', {}), ctx());
  assert.equal(again.status, 200);
  assert.equal(db.calls.filter(([name]) => name === 'markReady').length, 1);

  const stuck = setup({ rows: [makeRow(ID, USER, { status: 'pending', completedAt: null })], incomplete: true });
  const response = await stuck.item().complete(post('http://x/c', {}), ctx());
  assert.equal(response.status, 409);
  assert.equal((await response.json()).error.code, 'TRANSFER_UPLOAD_INCOMPLETE');
  assert.equal(stuck.db.rows[0].status, 'pending');
});

test('another account\'s transfer, an unknown one and a malformed ID are all "not found"', async () => {
  const { item, db } = setup({ rows: [makeRow(ID, OTHER)] });
  for (const [route, request] of [['complete', post('http://x/c', {})], ['download', new Request('http://x/d')], ['remove', new Request('http://x/r', { method: 'DELETE' })]]) {
    const response = await item(USER)[route](request, ctx());
    assert.equal(response.status, 404, route);
    assert.equal((await response.json()).error.code, 'TRANSFER_NOT_FOUND');
  }
  const malformed = await item(USER).download(new Request('http://x/d'), ctx('../etc/passwd'));
  assert.equal(malformed.status, 404);
  assert.equal(db.calls.length, 0);
  assert.equal(db.rows.length, 1);
});

test('download gives a short-lived link, plus the checksum to verify, only for a ready unexpired transfer', async () => {
  const { item, db } = setup({ rows: [makeRow(ID, USER)] });
  const response = await item().download(new Request('http://x/d'), ctx());
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.url, `https://storage.test/download/${USER}/${ID}.omnave`);
  assert.deepEqual([result.sha256, result.sizeBytes, result.fileName], ['a'.repeat(64), 1000, 'x.omnave']);
  assert.equal(db.calls.find(([name]) => name === 'signDownload')[3], 60);

  for (const extra of [{ status: 'pending', completedAt: null }, { expiresAt: iso(-1) }]) {
    const other = setup({ rows: [makeRow(ID, USER, extra)] });
    const refused = await other.item().download(new Request('http://x/d'), ctx());
    assert.equal(refused.status, 404);
    assert.equal(other.db.calls.filter(([name]) => name === 'signDownload').length, 0);
  }
});

test('delete removes the object first, then the row, and keeps the row if the object cannot be removed', async () => {
  const { item, db } = setup({ rows: [makeRow(ID, USER)], objects: new Set([`${USER}/${ID}.omnave`]) });
  const response = await item().remove(new Request('http://x/r', { method: 'DELETE' }), ctx());
  assert.equal(response.status, 204);
  assert.deepEqual(db.calls.map(([name]) => name), ['removeObject', 'deleteRow']);
  assert.equal(db.rows.length, 0);

  const failing = setup({ rows: [makeRow(ID, USER)], failRemove: true });
  const failed = await failing.item().remove(new Request('http://x/r', { method: 'DELETE' }), ctx());
  assert.equal(failed.status, 502);
  assert.equal((await failed.json()).error.code, 'TRANSFER_DELETE_FAILED');
  assert.equal(failing.db.rows.length, 1);
  assert.ok(!failing.db.calls.some(([name]) => name === 'deleteRow'));
});

test('the route files are thin, and the Supabase store filters by owner as well as relying on RLS', async () => {
  const read = (path) => readFile(new URL(path, import.meta.url), 'utf8');
  for (const path of ['../app/api/transfers/route.ts', '../app/api/transfers/[id]/route.ts', '../app/api/transfers/[id]/complete/route.ts', '../app/api/transfers/[id]/download/route.ts']) {
    const source = await read(path);
    assert.match(source, /requireAuthenticatedUser/, path);
    assert.ok(source.split('\n').length < 30, `${path} should be thin`);
  }
  const store = await read('../features/desk/server/transferSupabaseStore.ts');
  assert.match(store, /\.eq\('user_id', userId\)/);
  assert.match(store, /study_transfers/);
  assert.doesNotMatch(store, /service_role|supabaseServer/);
});
