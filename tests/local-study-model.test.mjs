import assert from 'node:assert/strict';
import test from 'node:test';
import {
  DATABASE_VERSION, STORE_SPECS, applyVersionedSave, claimIdempotencyKey, storesToCreate,
} from '../features/desk/storage/studyModel.ts';

const names = (specs) => specs.map((s) => s.name);

test('a fresh database creates every store; a v1 database gets only the new study stores', () => {
  assert.equal(DATABASE_VERSION, 5);
  const all = names(storesToCreate(0));
  assert.deepEqual(all.slice(0, 2), ['metadata', 'workspaces']);
  assert.equal(all.length, STORE_SPECS.length);
  const upgrade = names(storesToCreate(1));
  assert.deepEqual(upgrade, ['flashcardSets', 'flashcardSessions', 'flashcardEvents', 'quizzes', 'quizAttempts', 'summaries', 'originals', 'aiDrafts', 'studyDrafts', 'regenerationDrafts']);
  assert.ok(!upgrade.includes('workspaces'), 'v1 notes are never recreated or touched');
  assert.deepEqual(names(storesToCreate(2)), ['aiDrafts','studyDrafts','regenerationDrafts']);
  assert.deepEqual(names(storesToCreate(3)), ['studyDrafts','regenerationDrafts']);
  assert.deepEqual(names(storesToCreate(4)), ['regenerationDrafts']);
  assert.deepEqual(storesToCreate(5), []);
  assert.deepEqual(storesToCreate(7), []);
});

test('every study store is scoped to a library; events and attempts are unique by idempotency key', () => {
  for (const spec of storesToCreate(1)) {
    assert.deepEqual(spec.keyPath, ['libraryId', 'id'], spec.name);
    assert.ok(spec.indexes.some((i) => i.name === 'library' && i.keyPath === 'libraryId'), spec.name + ' library index');
  }
  for (const name of ['flashcardEvents', 'quizAttempts']) {
    const spec = STORE_SPECS.find((s) => s.name === name);
    const idx = spec.indexes.find((i) => i.name === 'idempotency');
    assert.deepEqual(idx.keyPath, ['libraryId', 'idempotencyKey']);
    assert.equal(idx.unique, true);
  }
  for (const name of ['flashcardSets', 'quizzes', 'summaries', 'originals']) {
    assert.ok(STORE_SPECS.find((s) => s.name === name).indexes.some((i) => i.name === 'workspace'), name);
  }
});

const record = { id: 'a', title: 'Old', version: 3, updatedAt: '2026-11-13T00:00:00.000Z', keep: 'same' };

test('a save with the current revision bumps it once and leaves the original object unchanged', () => {
  const next = applyVersionedSave(record, 3, { title: 'New' }, '2026-11-14T00:00:00.000Z');
  assert.deepEqual(next, { ...record, title: 'New', version: 4, updatedAt: '2026-11-14T00:00:00.000Z' });
  assert.equal(record.version, 3);
  assert.equal(record.title, 'Old');
});

test('a stale or invalid expected revision is rejected as a conflict or validation error', () => {
  assert.throws(() => applyVersionedSave(record, 2, {}, 'x'), { code: 'SOURCE_VERSION_CONFLICT', status: 409 });
  for (const bad of [0, -1, 1.5, NaN, '3', undefined]) {
    assert.throws(() => applyVersionedSave(record, bad, {}, 'x'), { code: 'INVALID_VERSION' }, String(bad));
  }
  assert.throws(() => applyVersionedSave({ ...record, version: Number.MAX_SAFE_INTEGER }, Number.MAX_SAFE_INTEGER, {}, 'x'), { code: 'INVALID_VERSION' });
});

test('changes cannot overwrite identity or revision fields', () => {
  const next = applyVersionedSave(record, 3, { id: 'evil', version: 99, title: 'T' }, 'now');
  assert.equal(next.id, 'a');
  assert.equal(next.version, 4);
  assert.equal(next.title, 'T');
});

test('an idempotency key is new once and a duplicate on every retry', () => {
  assert.equal(claimIdempotencyKey(new Set(), 'k1'), 'new');
  assert.equal(claimIdempotencyKey(new Set(['k1']), 'k1'), 'duplicate');
  assert.equal(claimIdempotencyKey(['k1', 'k2'], 'k2'), 'duplicate');
  for (const bad of ['', '   ', 'x'.repeat(201), null, 5]) {
    assert.throws(() => claimIdempotencyKey(new Set(), bad), { code: 'INVALID_IDEMPOTENCY_KEY' }, String(bad));
  }
});
