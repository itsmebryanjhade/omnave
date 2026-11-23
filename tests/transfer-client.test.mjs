import assert from 'node:assert/strict';
import test from 'node:test';
import { deleteTransfer, downloadTransfer, listTransfers, sendTransfer } from '../features/desk/transfer/transferClient.ts';
import { sha256Hex } from '../features/desk/portable/packageModel.ts';
import { makePackage } from './fixtures/portable/packages.mjs';

const ID = '33333333-3333-4333-a333-333333333333';
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json' } });
const hex = async (blob) => sha256Hex(new Uint8Array(await blob.arrayBuffer()));

function setup({ online = true, createResponse, completeResponse, uploadError, downloadBytes, listResponse } = {}) {
  const calls = [];
  const fetchFake = async (url, init = {}) => {
    const method = init.method ?? 'GET';
    const path = String(url).replace('http://x', '');
    calls.push([method, path, init.body ? JSON.parse(init.body) : undefined]);
    if (method === 'POST' && path === '/api/transfers') return createResponse ?? json(201, { transfer: { id: ID }, upload: { path: `u/${ID}.omnave`, token: 'tok', signedUrl: 'https://storage.test/up' } });
    if (method === 'POST' && path.endsWith('/complete')) return completeResponse ?? json(200, { transfer: { id: ID, status: 'ready' } });
    if (method === 'GET' && path === '/api/transfers') return listResponse ?? json(200, { transfers: [{ id: ID, fileName: 'a.omnave' }] });
    if (method === 'GET' && path.endsWith('/download')) return json(200, { url: 'https://storage.test/down', sha256: downloadBytes?.sha256 ?? '', sizeBytes: downloadBytes?.size ?? 0, fileName: 'a.omnave' });
    if (url === 'https://storage.test/down') return new Response(downloadBytes.bytes, { status: 200 });
    if (method === 'DELETE') return new Response(null, { status: 204 });
    throw new Error(`unexpected ${method} ${url}`);
  };
  const uploads = [];
  const deps = {
    fetch: fetchFake, online: () => online, baseUrl: 'http://x',
    upload: async (target, file, options) => { uploads.push([target, file.size]); options.onProgress?.(1, 1); if (uploadError) throw uploadError; },
  };
  return { deps, calls, uploads };
}

test('offline, nothing is attempted and the learner is told why', async () => {
  const { deps, calls } = setup({ online: false });
  const blob = await makePackage();
  for (const run of [() => sendTransfer(blob, 'a.omnave', deps), () => listTransfers(deps), () => downloadTransfer(ID, deps), () => deleteTransfer(ID, deps)]) {
    await assert.rejects(run(), (error) => error.code === 'OFFLINE' && /online/i.test(error.message));
  }
  assert.equal(calls.length, 0);
});

test('sending registers the real checksum and counts, uploads to the returned target, then completes, in that order', async () => {
  const { deps, calls, uploads } = setup();
  const blob = await makePackage();
  const progress = [];
  const transfer = await sendTransfer(blob, 'omnave-2026-11-14.omnave', deps, { onProgress: (value) => progress.push(value) });
  assert.equal(transfer.status, 'ready');
  assert.deepEqual(calls.map(([method, path]) => `${method} ${path.replace(ID, ':id')}`), ['POST /api/transfers', 'POST /api/transfers/:id/complete']);
  const [, , body] = calls[0];
  assert.deepEqual(body, { fileName: 'omnave-2026-11-14.omnave', sizeBytes: blob.size, sha256: await hex(blob), schemaVersion: 1, workspaceCount: 4, recordCount: 5, originalCount: 1, includesHistory: true });
  assert.deepEqual(uploads, [[{ path: `u/${ID}.omnave`, token: 'tok', signedUrl: 'https://storage.test/up' }, blob.size]]);
  assert.ok(progress.length > 0);
});

test('a file that is not a study package is refused before anything is sent', async () => {
  const { deps, calls } = setup();
  await assert.rejects(sendTransfer(new Blob(['not a package']), 'x.omnave', deps), (error) => /package/i.test(error.message));
  assert.equal(calls.length, 0);
});

test('a refusal from the server (quota, size) is shown as it is and nothing is uploaded', async () => {
  const { deps, uploads } = setup({ createResponse: json(409, { error: { code: 'TRANSFER_QUOTA_COUNT', message: 'You already have 5 transfers waiting.' } }) });
  await assert.rejects(sendTransfer(await makePackage(), 'a.omnave', deps), (error) => error.code === 'TRANSFER_QUOTA_COUNT' && /5 transfers/.test(error.message));
  assert.equal(uploads.length, 0);
});

test('a failed or cancelled upload removes the pending transfer and reports it', async () => {
  const failing = setup({ uploadError: new Error('network down') });
  await assert.rejects(sendTransfer(await makePackage(), 'a.omnave', failing.deps), /did not finish|network/i);
  assert.ok(failing.calls.some(([method, path]) => method === 'DELETE' && path === `/api/transfers/${ID}`));
  assert.ok(!failing.calls.some(([, path]) => path.endsWith('/complete')));

  const cancel = new DOMException('cancelled', 'AbortError');
  const cancelled = setup({ uploadError: cancel });
  await assert.rejects(sendTransfer(await makePackage(), 'a.omnave', cancelled.deps), (error) => error.code === 'CANCELLED');
  assert.ok(cancelled.calls.some(([method]) => method === 'DELETE'));
});

test('if the server says the file never arrived, the pending transfer is removed too', async () => {
  const { deps, calls } = setup({ completeResponse: json(409, { error: { code: 'TRANSFER_UPLOAD_INCOMPLETE', message: 'The upload did not finish.' } }) });
  await assert.rejects(sendTransfer(await makePackage(), 'a.omnave', deps), (error) => error.code === 'TRANSFER_UPLOAD_INCOMPLETE');
  assert.ok(calls.some(([method]) => method === 'DELETE'));
});

test('a downloaded file is verified against the recorded checksum and size before it is handed over', async () => {
  const blob = await makePackage();
  const bytes = new Uint8Array(await blob.arrayBuffer());
  const good = setup({ downloadBytes: { bytes, sha256: await hex(blob), size: bytes.length } });
  const progress = [];
  const result = await downloadTransfer(ID, good.deps, { onProgress: (done, total) => progress.push([done, total]) });
  assert.equal(result.fileName, 'a.omnave');
  assert.equal(await hex(result.blob), await hex(blob));
  assert.ok(progress.length > 0 && progress.at(-1)[0] === bytes.length);

  const tampered = new Uint8Array(bytes); tampered[10] ^= 0xff;
  const bad = setup({ downloadBytes: { bytes: tampered, sha256: await hex(blob), size: bytes.length } });
  await assert.rejects(downloadTransfer(ID, bad.deps), (error) => error.code === 'HASH_MISMATCH' && /nothing was imported/i.test(error.message));

  const short = setup({ downloadBytes: { bytes: bytes.subarray(0, 50), sha256: await hex(blob), size: bytes.length } });
  await assert.rejects(downloadTransfer(ID, short.deps), (error) => error.code === 'HASH_MISMATCH');
});

test('listing returns the transfers and deleting works; server errors keep their message', async () => {
  const { deps, calls } = setup();
  assert.deepEqual((await listTransfers(deps)).map((t) => t.id), [ID]);
  await deleteTransfer(ID, deps);
  assert.deepEqual(calls.at(-1).slice(0, 2), ['DELETE', `/api/transfers/${ID}`]);
  const failing = setup({ listResponse: json(401, { error: { code: 'UNAUTHENTICATED', message: 'Authentication required' } }) });
  await assert.rejects(listTransfers(failing.deps), (error) => error.code === 'UNAUTHENTICATED');
  const broken = setup({ listResponse: new Response('<html>oops</html>', { status: 502 }) });
  await assert.rejects(listTransfers(broken.deps), (error) => error.code === 'TRANSFER_REQUEST_FAILED');
});
