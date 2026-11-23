import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import test from 'node:test';
import { PACKAGE_COUNT_LIMITS, createPackage, openPackage, sha256Hex } from '../features/desk/portable/packageModel.ts';
import { openZip, writeZip } from '../features/desk/portable/zip.ts';

const enc = (text) => new TextEncoder().encode(text);
const dec = (bytes) => new TextDecoder().decode(bytes);
const LIB = '11111111-1111-4111-8111-111111111111';
const NOW = '2026-11-14T09:00:00.000Z';
const base = (over = {}) => ({
  originLibraryId: LIB, includesHistory: true, createdAt: NOW, counts: { workspaces: 1, records: 3, originals: 1 },
  files: [
    { name: 'records/workspaces.json', data: enc('[{"id":"w1"}]') },
    { name: 'originals/doc-1', data: new Uint8Array([1, 2, 3, 4]), compress: false },
  ],
  ...over,
});
const sha = (bytes) => createHash('sha256').update(bytes).digest('hex');
const code = (promise, expected) => assert.rejects(promise, { code: expected });

// A package whose manifest is written by hand, so each rule can be broken on purpose.
async function handmade(manifest, files = [{ name: 'records/workspaces.json', data: enc('[]') }], extra = []) {
  const manifestBytes = typeof manifest === 'string' ? enc(manifest) : enc(JSON.stringify(manifest));
  return writeZip([{ name: 'manifest.json', data: manifestBytes }, ...files, ...extra]);
}
const goodManifest = (over = {}) => ({
  format: 'omnave-package', schemaVersion: 1, createdAt: NOW, originLibraryId: LIB, includesHistory: false,
  counts: { workspaces: 1, records: 1, originals: 0 },
  entries: [{ name: 'records/workspaces.json', size: 2, sha256: sha(enc('[]')) }],
  ...over,
});

test('a package round trips: the manifest first, every file listed with its size and SHA-256, and files read back verified', async () => {
  const blob = await createPackage(base());
  assert.deepEqual((await openZip(blob)).names(), ['manifest.json', 'records/workspaces.json', 'originals/doc-1']);
  const pkg = await openPackage(blob);
  assert.deepEqual(pkg.names(), ['records/workspaces.json', 'originals/doc-1']);
  assert.deepEqual(
    { ...pkg.manifest, entries: pkg.manifest.entries.map((e) => [e.name, e.size, e.sha256]) },
    {
      format: 'omnave-package', schemaVersion: 2, createdAt: NOW, originLibraryId: LIB, includesHistory: true,
      counts: { workspaces: 1, records: 3, originals: 1 },
      entries: [['records/workspaces.json', 13, sha(enc('[{"id":"w1"}]'))], ['originals/doc-1', 4, sha(new Uint8Array([1, 2, 3, 4]))]],
    },
  );
  assert.equal(dec(await pkg.readVerified('records/workspaces.json')), '[{"id":"w1"}]');
  assert.deepEqual([...await pkg.readVerified('originals/doc-1')], [1, 2, 3, 4]);
  await code(pkg.readVerified('manifest.json'), 'PACKAGE_CORRUPT');
  assert.equal(await sha256Hex(enc('abc')), sha(enc('abc')));
});

test('unknown manifest fields are dropped, not trusted', async () => {
  const pkg = await openPackage(await handmade({ ...goodManifest(), futureFlag: true, entries: [{ ...goodManifest().entries[0], note: 'x' }] }));
  assert.equal(pkg.manifest.schemaVersion,1,'legacy packages remain readable without changing their declared version');
  assert.deepEqual(Object.keys(pkg.manifest).sort(), ['counts', 'createdAt', 'entries', 'format', 'includesHistory', 'originLibraryId', 'schemaVersion']);
  assert.deepEqual(Object.keys(pkg.manifest.entries[0]).sort(), ['name', 'sha256', 'size']);
});

test('files that are not Omnave packages, or are from a newer version, are refused with the right reason', async () => {
  await code(openPackage(await writeZip([{ name: 'other.txt', data: enc('x') }])), 'PACKAGE_INVALID');
  await code(openPackage(await handmade('not json')), 'PACKAGE_INVALID');
  await code(openPackage(await handmade('[]')), 'PACKAGE_INVALID');
  await code(openPackage(await handmade(goodManifest({ format: 'something-else' }))), 'PACKAGE_UNSUPPORTED');
  await code(openPackage(await handmade(goodManifest({ schemaVersion: 3 }))), 'PACKAGE_TOO_NEW');
  for (const schemaVersion of [0, 1.5, '1', null, -1]) await code(openPackage(await handmade(goodManifest({ schemaVersion }))), 'PACKAGE_UNSUPPORTED');
  await assert.rejects(openPackage(await handmade(goodManifest({ schemaVersion: 7 }))), /newer version/i);
});

test('bad manifest fields and counts over the limits are rejected', async () => {
  for (const over of [
    { createdAt: 'yesterday' }, { originLibraryId: 'nope' }, { includesHistory: 'yes' }, { counts: null }, { counts: { workspaces: -1, records: 0, originals: 0 } },
    { counts: { workspaces: 1.5, records: 0, originals: 0 } }, { entries: 'x' },
  ]) await code(openPackage(await handmade(goodManifest(over))), 'PACKAGE_INVALID');
  await code(openPackage(await handmade(goodManifest({ counts: { workspaces: PACKAGE_COUNT_LIMITS.maxWorkspaces + 1, records: 1, originals: 0 } }))), 'PACKAGE_LIMIT');
  await code(openPackage(await handmade(goodManifest({ counts: { workspaces: 1, records: PACKAGE_COUNT_LIMITS.maxRecords + 1, originals: 0 } }))), 'PACKAGE_LIMIT');
  await code(openPackage(await handmade(goodManifest({ counts: { workspaces: 1, records: 1, originals: PACKAGE_COUNT_LIMITS.maxOriginals + 1 } }))), 'PACKAGE_LIMIT');
});

test('the manifest and the archive must describe exactly the same files', async () => {
  const entry = goodManifest().entries[0];
  await code(openPackage(await handmade(goodManifest({ entries: [] }))), 'PACKAGE_INVALID'); // a file the manifest does not list
  await code(openPackage(await handmade(goodManifest({ entries: [entry, { name: 'records/ghost.json', size: 1, sha256: sha(enc('x')) }] }))), 'PACKAGE_INVALID'); // listed but absent
  await code(openPackage(await handmade(goodManifest({ entries: [{ ...entry, size: 99 }] }))), 'PACKAGE_INVALID'); // wrong size
  await code(openPackage(await handmade(goodManifest({ entries: [{ ...entry, sha256: 'ABC' }] }))), 'PACKAGE_INVALID');
  await code(openPackage(await handmade(goodManifest({ entries: [entry, entry] }))), 'PACKAGE_INVALID'); // listed twice
  await code(openPackage(await handmade(goodManifest({ entries: [{ ...entry, name: '../x' }] }))), 'PACKAGE_INVALID');
  await code(openPackage(await handmade(goodManifest({ entries: [{ name: 'manifest.json', size: 1, sha256: sha(enc('x')) }] }))), 'PACKAGE_INVALID');
  await code(openPackage(await handmade(goodManifest({ counts: { workspaces: 1, records: 1, originals: 3 } }))), 'PACKAGE_INVALID'); // originals count disagrees
});

test('a file whose bytes do not match its recorded SHA-256 is rejected when it is read', async () => {
  const wrong = goodManifest({ entries: [{ name: 'records/workspaces.json', size: 2, sha256: sha(enc('xx')) }] });
  const pkg = await openPackage(await handmade(wrong));
  await code(pkg.readVerified('records/workspaces.json'), 'PACKAGE_INTEGRITY');
});

test('an oversized manifest is refused instead of parsed, however well it compresses', async () => {
  const random = Buffer.from(Array.from({ length: 800_000 }, () => Math.floor(Math.random() * 256))).toString('base64');
  await code(openPackage(await handmade(JSON.stringify({ ...goodManifest(), padding: random }))), 'PACKAGE_INVALID');
  await code(openPackage(await handmade(JSON.stringify({ ...goodManifest(), padding: 'x'.repeat(1_100_000) }))), 'PACKAGE_INVALID');
});

test('the writer refuses what the reader would refuse', async () => {
  await code(createPackage(base({ counts: { workspaces: PACKAGE_COUNT_LIMITS.maxWorkspaces + 1, records: 1, originals: 1 } })), 'PACKAGE_LIMIT');
  await code(createPackage(base({ files: [{ name: 'manifest.json', data: enc('x') }] })), 'PACKAGE_INVALID');
  await code(createPackage(base({ files: [{ name: 'a.json', data: enc('x') }, { name: 'A.json', data: enc('y') }] })), 'PACKAGE_INVALID');
  await code(createPackage(base({ originLibraryId: 'nope' })), 'PACKAGE_INVALID');
  await code(createPackage(base({ counts: { workspaces: 1, records: 1, originals: 5 } })), 'PACKAGE_INVALID');
});
