import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createUploadCollectionHandlers, createUploadSourceHandlers } from '../features/desk/server/uploadRouteHandlers.ts';
import { validateUpload } from '../features/desk/uploadRules.ts';

const USER_ID = '11111111-1111-4111-a111-111111111111';
const SOURCE_ID = '22222222-2222-4222-a222-222222222222';
const UPLOAD_KEY = '33333333-3333-4333-a333-333333333333';
const root = new URL('../', import.meta.url);

const authenticated = async () => ({ supabase: {}, user: { id: USER_ID } });

test('upload creation authenticates and passes only the validated file metadata to the service', async () => {
  let input;
  const handlers = createUploadCollectionHandlers({
    authenticate: authenticated,
    validateUpload,
    createUpload: async (_db, userId, value) => {
      assert.equal(userId, USER_ID);
      input = value;
      return { workspace: { id: 'workspace-1' }, source: { id: SOURCE_ID } };
    },
  });
  const response = await handlers.POST(new Request('http://localhost/api/uploads', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idempotencyKey: UPLOAD_KEY, fileName: 'lecture.pptx', fileSize: 1200, fileType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' }),
  }));

  assert.equal(response.status, 201);
  assert.deepEqual(input, {
    idempotencyKey: UPLOAD_KEY,
    fileName: 'lecture.pptx',
    fileSize: 1200,
    fileType: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
  });
  assert.deepEqual(await response.json(), { workspace: { id: 'workspace-1' }, source: { id: SOURCE_ID } });
});

test('upload creation rejects unsupported, malformed, or oversized files before creating a workspace', async () => {
  let creates = 0;
  const handlers = createUploadCollectionHandlers({
    authenticate: authenticated,
    validateUpload,
    createUpload: async () => { creates += 1; throw new Error('should not run'); },
  });

  for (const file of [
    { idempotencyKey: UPLOAD_KEY, fileName: 'notes.exe', fileSize: 10, fileType: 'application/octet-stream' },
    { idempotencyKey: UPLOAD_KEY, fileName: '../notes.md', fileSize: 10, fileType: 'text/markdown' },
    { idempotencyKey: UPLOAD_KEY, fileName: 'notes.md', fileSize: 52_428_801, fileType: 'text/markdown' },
  ]) {
    const response = await handlers.POST(new Request('http://localhost/api/uploads', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(file),
    }));
    assert.equal(response.status, 400);
  }
  assert.equal(creates, 0);
});

test('conversion, retry, and original-file requests are owner-authenticated and delegate to services', async () => {
  const calls = [];
  const handlers = createUploadSourceHandlers({
    authenticate: authenticated,
    convert: async (userId, sourceId) => { calls.push(['convert', userId, sourceId]); return { status: 'queued' }; },
    retry: async (userId, sourceId) => { calls.push(['retry', userId, sourceId]); return { status: 'completed' }; },
    originalUrl: async (userId, sourceId) => { calls.push(['original', userId, sourceId]); return 'https://storage.example/signed'; },
  });
  const context = { params: Promise.resolve({ id: SOURCE_ID }) };
  const convertResponse = await handlers.POST(new Request(`http://localhost/api/uploads/${SOURCE_ID}/convert`, { method: 'POST' }), context);
  const retryResponse = await handlers.RETRY(new Request(`http://localhost/api/uploads/${SOURCE_ID}/retry`, { method: 'POST' }), context);
  const originalResponse = await handlers.ORIGINAL(new Request(`http://localhost/api/uploads/${SOURCE_ID}/original`), context);

  assert.equal(convertResponse.status, 202);
  assert.deepEqual(await convertResponse.json(), { status: 'queued' });
  assert.equal(retryResponse.status, 200);
  assert.deepEqual(await retryResponse.json(), { status: 'completed' });
  assert.equal(originalResponse.status, 302);
  assert.equal(originalResponse.headers.get('location'), 'https://storage.example/signed');
  assert.deepEqual(calls, [
    ['convert', USER_ID, SOURCE_ID],
    ['retry', USER_ID, SOURCE_ID],
    ['original', USER_ID, SOURCE_ID],
  ]);
});

test('an unauthenticated upload request never reaches file or conversion services', async () => {
  let calls = 0;
  const handlers = createUploadCollectionHandlers({
    authenticate: async () => { throw Object.assign(new Error('Authentication required'), { name: 'AuthenticationError' }); },
    validateUpload,
    createUpload: async () => { calls += 1; throw new Error('should not run'); },
  });
  const response = await handlers.POST(new Request('http://localhost/api/uploads', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ idempotencyKey: UPLOAD_KEY, fileName: 'notes.md', fileSize: 10, fileType: 'text/markdown' }),
  }));

  assert.equal(response.status, 401);
  assert.equal(calls, 0);
});

test('the Desk stores each selected original before dispatching conversion and does not overwrite it', async () => {
  const ui = await readFile(new URL('features/desk/components/UploadMaterialPreview.tsx', root), 'utf8');
  const creation = ui.indexOf('createUploadWorkspace({');
  const storageUpload = ui.indexOf('storage.upload(');
  const conversion = ui.indexOf('startUploadConversion(current.sourceId)');

  assert.ok(creation >= 0 && storageUpload > creation && conversion > storageUpload);
  assert.match(ui, /crypto.randomUUID()/);
  assert.ok(ui.includes('upsert: false'));
  assert.match(ui, /SUPPORTED_UPLOAD_EXTENSIONS/);
  assert.doesNotMatch(ui, /Preview only|sample status|api\/process-material/i);
});

test('uploaded Markdown saves are owner- and version-scoped without changing original-file fields', async () => {
  const service = await readFile(new URL('features/desk/server/uploadWorkspaceService.ts', root), 'utf8');
  const update = service.match(/\.update\(\{ title, markdown: input\.markdown, version: nextVersion \}\)[\s\S]*?\.select\('id,workspace_id,title,markdown,version,updated_at'\)/)?.[0];

  assert.ok(update);
  assert.match(update, /\.eq\('user_id', userId\)/);
  assert.match(update, /\.eq\('source_type', 'upload'\)/);
  assert.match(update, /\.eq\('conversion_status', 'completed'\)/);
  assert.match(update, /\.eq\('version', input\.expectedVersion\)/);
  assert.doesNotMatch(update, /original_file_(?:name|path|size|type)/);
});
