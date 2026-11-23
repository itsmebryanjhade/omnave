import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { DEFAULT_PACKAGE_LIMITS, crc32, crc32Async, openZip, writeZip } from '../features/desk/portable/zip.ts';

const enc = (text) => new TextEncoder().encode(text);
const dec = (bytes) => new TextDecoder().decode(bytes);

// ---- a deliberately flexible ZIP builder so malformed archives can be made on purpose ----
const u16 = (n) => [n & 0xff, (n >> 8) & 0xff];
const u32 = (n) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];
async function deflateRaw(bytes) {
  const out = [];
  for await (const chunk of new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'))) out.push(chunk);
  return new Uint8Array(await new Blob(out).arrayBuffer());
}
async function rawZip(entries, tweak = {}) {
  const parts = [];
  const central = [];
  let offset = 0;
  for (const e of entries) {
    const name = enc(e.name);
    const method = e.method ?? 0;
    const body = e.compressed ?? (method === 8 ? await deflateRaw(e.data) : e.data);
    const crc = e.crc ?? crc32(e.data ?? new Uint8Array());
    const compSize = e.compSize ?? body.length;
    const size = e.size ?? (e.data ? e.data.length : 0);
    const flags = e.flags ?? 0x0800;
    const localName = e.localName ? enc(e.localName) : name;
    const header = new Uint8Array([...u32(0x04034b50), ...u16(20), ...u16(flags), ...u16(method), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(compSize), ...u32(size), ...u16(localName.length), ...u16(0), ...localName]);
    parts.push(header, body);
    central.push({ name, method, crc, compSize, size, flags, offset: e.offset ?? offset });
    offset += header.length + body.length;
  }
  const cdStart = offset;
  const cdParts = central.map((c) => new Uint8Array([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(c.flags), ...u16(c.method), ...u16(0), ...u16(0x21), ...u32(c.crc), ...u32(c.compSize), ...u32(c.size), ...u16(c.name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(c.offset), ...c.name]));
  const cdSize = cdParts.reduce((n, p) => n + p.length, 0);
  const eocd = new Uint8Array([...u32(0x06054b50), ...u16(tweak.disk ?? 0), ...u16(tweak.cdDisk ?? 0), ...u16(central.length), ...u16(tweak.totalEntries ?? central.length), ...u32(cdSize), ...u32(tweak.cdOffset ?? cdStart), ...u16(0)]);
  return new Blob([...parts, ...cdParts, eocd]);
}
const file = (name, text, extra = {}) => ({ name, data: enc(text), ...extra });
const code = (promise, expected) => assert.rejects(promise, { code: expected });

test('entries round trip, stored and deflated, with names, sizes and bytes intact', async () => {
  const binary = new Uint8Array(1000).map((_, i) => (i * 31) % 256);
  const blob = await writeZip([
    { name: 'manifest.json', data: enc('{"hello":"wörld"}') },
    { name: 'records/notes.json', data: enc('x'.repeat(5000)), compress: true },
    { name: 'originals/doc.bin', data: binary, compress: false },
  ]);
  const zip = await openZip(blob);
  assert.deepEqual(zip.names(), ['manifest.json', 'records/notes.json', 'originals/doc.bin']);
  assert.equal(dec(await zip.read('manifest.json')), '{"hello":"wörld"}');
  assert.equal(dec(await zip.read('records/notes.json')), 'x'.repeat(5000));
  assert.deepEqual([...await zip.read('originals/doc.bin')], [...binary]);
  assert.deepEqual([zip.size('records/notes.json'), zip.size('originals/doc.bin')], [5000, 1000]);
  assert.ok(blob.size < 5000 + 1000, 'text entries are deflated');
});

test('the archive is a valid ZIP that a standard tool can read', async (t) => {
  const python = ['python', 'python3'].find((cmd) => spawnSync(cmd, ['-c', '1']).status === 0);
  if (!python) return t.skip('python is not available');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'omnave-zip-'));
  const target = path.join(dir, 'a.zip');
  fs.writeFileSync(target, Buffer.from(await (await writeZip([{ name: 'a.json', data: enc('{"a":1}') }, { name: 'b/c.bin', data: new Uint8Array([1, 2, 3]), compress: false }])).arrayBuffer()));
  const result = spawnSync(python, ['-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);assert z.testzip() is None;print(sorted(z.namelist()), z.read("a.json"))', target], { encoding: 'utf8' });
  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /a\.json/);
});

test('an empty archive and a one-byte entry work', async () => {
  assert.deepEqual((await openZip(await writeZip([]))).names(), []);
  const zip = await openZip(await writeZip([{ name: 'one', data: new Uint8Array([7]) }]));
  assert.deepEqual([...await zip.read('one')], [7]);
  await assert.rejects(zip.read('missing'), { code: 'PACKAGE_CORRUPT' });
});

test('the writer refuses unsafe or duplicate names', async () => {
  for (const name of ['', '../x', '/abs', 'a\\b', 'a/../b', 'x'.repeat(300), 'bad\u0000name', 'dir//file']) {
    await assert.rejects(writeZip([{ name, data: enc('x') }]), { code: 'PACKAGE_INVALID' }, JSON.stringify(name));
  }
  await assert.rejects(writeZip([{ name: 'A.json', data: enc('x') }, { name: 'a.json', data: enc('x') }]), { code: 'PACKAGE_INVALID' });
});

test('files that are not a complete ZIP are rejected with a corruption error', async () => {
  const good = Buffer.from(await (await writeZip([file('a.json', '{"a":1}')])).arrayBuffer());
  await code(openZip(new Blob([good.subarray(0, good.length - 10)])), 'PACKAGE_CORRUPT');
  await code(openZip(new Blob([good.subarray(0, Math.floor(good.length / 2))])), 'PACKAGE_CORRUPT');
  await code(openZip(new Blob([enc('this is not a zip file at all, just text')])), 'PACKAGE_CORRUPT');
  await code(openZip(new Blob([])), 'PACKAGE_CORRUPT');
  await code(openZip(await rawZip([file('a', 'x')], { cdOffset: 99999 })), 'PACKAGE_CORRUPT');
  await code(openZip(await rawZip([file('a', 'x')], { totalEntries: 5 })), 'PACKAGE_CORRUPT');
});

test('hostile entry tables are refused: names, duplicates, encryption, zip64, methods, multi-disk', async () => {
  for (const name of ['../evil', '/abs', 'a\\b', '']) await code(openZip(await rawZip([file(name, 'x')])), 'PACKAGE_INVALID');
  await code(openZip(await rawZip([file('a.json', 'x'), file('A.JSON', 'y')])), 'PACKAGE_INVALID');
  await code(openZip(await rawZip([file('a', 'x', { flags: 0x0801 })])), 'PACKAGE_UNSUPPORTED');
  await code(openZip(await rawZip([file('a', 'x', { compSize: 0xffffffff })])), 'PACKAGE_UNSUPPORTED');
  await code(openZip(await rawZip([file('a', 'x', { method: 12 })])), 'PACKAGE_UNSUPPORTED');
  await code(openZip(await rawZip([file('a', 'x')], { disk: 1 })), 'PACKAGE_UNSUPPORTED');
});

test('limits are enforced before any entry is read', async () => {
  const many = await rawZip(Array.from({ length: 6 }, (_, i) => file(`f${i}`, 'x')));
  await code(openZip(many, { ...DEFAULT_PACKAGE_LIMITS, maxEntries: 5 }), 'PACKAGE_LIMIT');
  await code(openZip(many, { ...DEFAULT_PACKAGE_LIMITS, maxPackageBytes: 50 }), 'PACKAGE_TOO_LARGE');
  await code(openZip(await rawZip([file('a', 'x'.repeat(1000))]), { ...DEFAULT_PACKAGE_LIMITS, maxEntryBytes: 999 }), 'PACKAGE_LIMIT');
  await code(openZip(await rawZip([file('a', 'x'.repeat(600)), file('b', 'y'.repeat(600))]), { ...DEFAULT_PACKAGE_LIMITS, maxTotalBytes: 1000 }), 'PACKAGE_LIMIT');
});

test('a compression bomb is refused by ratio, and a lying size never decompresses more than declared', async () => {
  const zeros = new Uint8Array(4 * 1024 * 1024);
  await code(openZip(await rawZip([{ name: 'bomb', data: zeros, method: 8 }]), { ...DEFAULT_PACKAGE_LIMITS, maxRatio: 100 }), 'PACKAGE_LIMIT');
  const lying = await rawZip([{ name: 'lie', data: zeros, method: 8, size: 10, crc: 0 }]);
  const zip = await openZip(lying);
  await code(zip.read('lie'), 'PACKAGE_CORRUPT');
});

test('overlapping entries, bad local headers and damaged data are caught on open or read', async () => {
  const a = file('a', 'hello world');
  await code(openZip(await rawZip([a, file('b', 'other data')].map((e, i) => (i === 1 ? { ...e, offset: 0 } : e)))), 'PACKAGE_CORRUPT');
  const mismatch = await openZip(await rawZip([file('a', 'x', { localName: 'z' })]));
  await code(mismatch.read('a'), 'PACKAGE_CORRUPT');
  const damaged = await openZip(await rawZip([file('a', 'hello world', { crc: 12345 })]));
  await code(damaged.read('a'), 'PACKAGE_INTEGRITY');
  const bytes = Buffer.from(await (await writeZip([{ name: 'a.bin', data: enc('hello world, stored bytes'), compress: false }])).arrayBuffer());
  bytes[bytes.indexOf('hello')] ^= 0xff;
  await code(openZip(new Blob([bytes])).then((z) => z.read('a.bin')), 'PACKAGE_INTEGRITY');
});

test('crc32 matches the standard value', () => {
  assert.equal(crc32(enc('123456789')), 0xcbf43926);
  assert.equal(crc32(new Uint8Array()), 0);
});

test('the default limits refuse a near-uniform bomb but accept a very repetitive note a learner could really write', async () => {
  const bomb = await writeZip([{ name: 'bomb.json', data: new Uint8Array(32 * 1024 * 1024) }]);
  await code(openZip(bomb), 'PACKAGE_LIMIT');
  const repetitive = await writeZip([{ name: 'note.json', data: enc(JSON.stringify({ markdown: 'row | cell | cell\n'.repeat(27_000) })) }]);
  assert.equal(dec(await (await openZip(repetitive)).read('note.json')).length > 400_000, true);
});

test('the yielding checksum equals the plain one for every size and chunk boundary', async () => {
  const bytes = new Uint8Array(10_000).map((_, i) => (i * 7 + 3) % 256);
  for (const size of [0, 1, 99, 100, 101, 5000, 10_000]) {
    for (const chunk of [1, 64, 100, 4096, 1_000_000]) assert.equal(await crc32Async(bytes.subarray(0, size), chunk), crc32(bytes.subarray(0, size)), `${size}/${chunk}`);
  }
});
