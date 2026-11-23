import assert from 'node:assert/strict';
import test from 'node:test';
import { TRANSFER_LIMITS, TRANSFER_NOTICE, checkQuota, expiryText, isExpired, isStalePending, isVisibleToOwner, retentionText, validateTransferInput } from '../features/desk/transfer/transferRules.ts';

const MiB = 1024 * 1024;
const input = (extra = {}) => ({ fileName: 'omnave-2026-11-14.omnave', sizeBytes: 1000, sha256: 'a'.repeat(64), schemaVersion: 1, workspaceCount: 2, recordCount: 3, originalCount: 1, includesHistory: true, ...extra });
const refused = (extra, code, message) => assert.throws(() => validateTransferInput(input(extra)), (error) => { assert.equal(error.code, code); assert.equal(error.status, 400); if (message) assert.match(error.message, message); return true; });
const NOW = new Date('2026-11-14T12:00:00.000Z');
const row = (extra = {}) => ({ id: 'x', status: 'ready', sizeBytes: 1000, createdAt: '2026-11-14T11:00:00.000Z', expiresAt: '2026-11-21T11:00:00.000Z', ...extra });

test('the limits are the approved ones', () => {
  assert.deepEqual([TRANSFER_LIMITS.maxBytes, TRANSFER_LIMITS.maxActive, TRANSFER_LIMITS.maxTotalBytes, TRANSFER_LIMITS.retentionDays], [50 * MiB, 5, 150 * MiB, 7]);
});

test('a valid description is accepted and returned with only the known fields', () => {
  const clean = validateTransferInput({ ...input(), extra: 'x', libraryId: 'y' });
  assert.deepEqual(Object.keys(clean).sort(), Object.keys(input()).sort());
});

test('bad names, sizes, hashes, counts and flags are refused with a specific message', () => {
  refused({ fileName: 'notes.pdf' }, 'TRANSFER_INVALID_FILE', /\.omnave/);
  refused({ fileName: 'a/b.omnave' }, 'TRANSFER_INVALID_FILE');
  refused({ fileName: 'a\\b.omnave' }, 'TRANSFER_INVALID_FILE');
  refused({ fileName: 'x'.repeat(250) + '.omnave' }, 'TRANSFER_INVALID_FILE');
  refused({ fileName: 5 }, 'TRANSFER_INVALID_FILE');
  refused({ sizeBytes: 0 }, 'TRANSFER_INVALID_SIZE');
  refused({ sizeBytes: 1.5 }, 'TRANSFER_INVALID_SIZE');
  refused({ sizeBytes: 50 * MiB + 1 }, 'TRANSFER_TOO_LARGE', /50 MiB/);
  refused({ sha256: 'A'.repeat(64) }, 'TRANSFER_INVALID_HASH');
  refused({ sha256: 'a'.repeat(63) }, 'TRANSFER_INVALID_HASH');
  refused({ schemaVersion: 0 }, 'TRANSFER_INVALID_COUNTS');
  refused({ workspaceCount: 0 }, 'TRANSFER_INVALID_COUNTS');
  refused({ workspaceCount: 101 }, 'TRANSFER_INVALID_COUNTS');
  refused({ recordCount: 5001 }, 'TRANSFER_INVALID_COUNTS');
  refused({ originalCount: 201 }, 'TRANSFER_INVALID_COUNTS');
  refused({ includesHistory: 'yes' }, 'TRANSFER_INVALID_COUNTS');
  assert.throws(() => validateTransferInput(null), /TRANSFER_INVALID|send/i);
});

test('the file size limit message says what to do instead', () => {
  refused({ sizeBytes: 60 * MiB }, 'TRANSFER_TOO_LARGE', /USB|AirDrop|yourself/i);
});

test('the quota counts transfers and bytes and says which one was hit', () => {
  const active = (n, size = 1000) => Array.from({ length: n }, () => ({ sizeBytes: size }));
  assert.doesNotThrow(() => checkQuota(active(4), 1000));
  assert.throws(() => checkQuota(active(5), 1000), (error) => error.code === 'TRANSFER_QUOTA_COUNT' && error.status === 409 && /5/.test(error.message));
  assert.throws(() => checkQuota(active(3, 49 * MiB), 20 * MiB), (error) => error.code === 'TRANSFER_QUOTA_BYTES' && /150 MiB/.test(error.message));
  assert.doesNotThrow(() => checkQuota(active(2, 50 * MiB), 50 * MiB));
});

test('expiry agrees at the boundary and stale pending uploads are recognised', () => {
  assert.equal(isExpired(row({ expiresAt: NOW.toISOString() }), NOW), true);
  assert.equal(isExpired(row({ expiresAt: new Date(NOW.getTime() + 1).toISOString() }), NOW), false);
  assert.equal(isVisibleToOwner(row(), NOW), true);
  assert.equal(isVisibleToOwner(row({ status: 'pending' }), NOW), false);
  assert.equal(isVisibleToOwner(row({ expiresAt: '2026-11-14T11:59:59.000Z' }), NOW), false);
  assert.equal(isStalePending(row({ status: 'pending', createdAt: '2026-11-14T10:59:00.000Z' }), NOW), true);
  assert.equal(isStalePending(row({ status: 'pending', createdAt: '2026-11-14T11:30:00.000Z' }), NOW), false);
  assert.equal(isStalePending(row({ status: 'ready', createdAt: '2026-11-01T00:00:00.000Z' }), NOW), false);
});

test('the wording states where the file is, who can read it, for how long, and how to delete it', () => {
  assert.match(TRANSFER_NOTICE, /private/i);
  assert.match(TRANSFER_NOTICE, /not encrypted/i);
  assert.match(TRANSFER_NOTICE, /we|service|Omnave/i);
  assert.match(TRANSFER_NOTICE, /7 days/);
  assert.match(TRANSFER_NOTICE, /delete/i);
  assert.match(TRANSFER_NOTICE, /not available offline|until you import/i);
  assert.match(retentionText(), /7 days/);
  assert.equal(expiryText('2026-11-21T12:00:00.000Z', NOW), 'Expires in 7 days');
  assert.equal(expiryText('2026-11-15T10:00:00.000Z', NOW), 'Expires in 22 hours');
  assert.equal(expiryText('2026-11-21T11:55:00.000Z', NOW), 'Expires in 7 days');
  assert.equal(expiryText('2026-11-14T12:20:00.000Z', NOW), 'Expires in 20 minutes');
  assert.equal(expiryText('2026-11-14T11:00:00.000Z', NOW), 'Expired');
});
