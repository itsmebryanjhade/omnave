import assert from 'node:assert/strict';
import test from 'node:test';
import { getOrCreateLocalLibraryId, openLocalNotes } from '../features/desk/storage/localNotes.ts';

test('a local store rejects invalid library identities before opening storage', async () => {
  for (const id of ['', 'invalid', null]) {
    await assert.rejects(openLocalNotes(id), { code: 'INVALID_LIBRARY_ID' });
  }
});

test('unavailable browser storage fails explicitly without an in-memory fallback', async () => {
  assert.equal(typeof indexedDB, 'undefined');
  await assert.rejects(getOrCreateLocalLibraryId(), { code: 'LOCAL_STORAGE_UNAVAILABLE' });
  await assert.rejects(openLocalNotes('11111111-1111-4111-8111-111111111111'), {
    code: 'LOCAL_STORAGE_UNAVAILABLE',
  });
});
