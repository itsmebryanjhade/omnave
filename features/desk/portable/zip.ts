import { LocalNoteError } from '#note-model';

// A small ZIP writer and a lazy reader for study packages. The reader treats the file as hostile: it checks the whole
// entry table against limits before decompressing anything, never expands an entry past its declared size, and verifies
// every entry's CRC-32. No ZIP64, no encryption, no multi-disk archives; only "stored" and "deflate" entries.

const MiB = 1024 * 1024;

export interface PackageLimits {
  maxPackageBytes: number;
  maxEntries: number;
  maxEntryBytes: number;
  maxTotalBytes: number;
  /**
   * Largest allowed uncompressed-to-compressed ratio for entries of 64 KiB or more. Deflate cannot exceed about 1,030 to 1, so
   * this only catches near-uniform bombs; it is set high so that a learner's own repetitive notes can still be imported.
   * The absolute size limits are the real protection.
   */
  maxRatio: number;
}

export const DEFAULT_PACKAGE_LIMITS: PackageLimits = {
  maxPackageBytes: 100 * MiB,
  maxEntries: 500,
  maxEntryBytes: 64 * MiB,
  maxTotalBytes: 400 * MiB,
  maxRatio: 1000,
};

const RATIO_APPLIES_FROM = 64 * 1024;
const LOCAL_SIGNATURE = 0x04034b50;
const CENTRAL_SIGNATURE = 0x02014b50;
const END_SIGNATURE = 0x06054b50;
const ZIP64_SENTINEL = 0xffffffff;
const UTF8_FLAG = 0x0800;
const ENCRYPTED_FLAG = 0x0001;

const fail = (code: string, message: string) => new LocalNoteError(code, message);
const corrupt = (detail: string) => fail('PACKAGE_CORRUPT', `This file is not a complete Omnave package (${detail}). It may have been damaged while it was copied, so nothing was imported.`);

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[n] = c >>> 0;
  }
  return table;
})();

function crcUpdate(state: number, bytes: Uint8Array): number {
  for (let i = 0; i < bytes.length; i++) state = CRC_TABLE[(state ^ bytes[i]) & 0xff] ^ (state >>> 8);
  return state;
}

export function crc32(bytes: Uint8Array): number {
  return (crcUpdate(0xffffffff, bytes) ^ 0xffffffff) >>> 0;
}

/** Same result as `crc32`, but lets the page breathe between chunks so a large file does not freeze the screen. */
export async function crc32Async(bytes: Uint8Array, chunk = 2 * MiB): Promise<number> {
  if (bytes.length <= chunk) return crc32(bytes);
  let state = 0xffffffff;
  for (let start = 0; start < bytes.length; start += chunk) {
    state = crcUpdate(state, bytes.subarray(start, start + chunk));
    await new Promise((resolve) => setTimeout(resolve, 0));
  }
  return (state ^ 0xffffffff) >>> 0;
}

/** Names are relative, slash-separated, printable, and free of anything a tool could mistake for a path escape. */
export function validateEntryName(name: string): void {
  const bytes = new TextEncoder().encode(name).length;
  const segments = name.split('/');
  if (!name || bytes > 255 || /[\u0000-\u001f\u007f\\]/.test(name) || name.startsWith('/') || segments.some((segment) => segment === '' || segment === '.' || segment === '..')) {
    throw fail('PACKAGE_INVALID', 'The package contains an entry with an unsafe name, so it was not opened.');
  }
}

async function collect(stream: ReadableStream<Uint8Array>): Promise<Uint8Array> {
  const chunks: Uint8Array[] = [];
  const reader = stream.getReader();
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
  }
  return new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer());
}

const toBytes = async (data: Blob | Uint8Array) => (data instanceof Blob ? new Uint8Array(await data.arrayBuffer()) : data);
const u16 = (n: number) => [n & 0xff, (n >> 8) & 0xff];
const u32 = (n: number) => [n & 0xff, (n >>> 8) & 0xff, (n >>> 16) & 0xff, (n >>> 24) & 0xff];

export interface ZipInput { name: string; data: Blob | Uint8Array; compress?: boolean }

export async function writeZip(entries: ZipInput[], limits: PackageLimits = DEFAULT_PACKAGE_LIMITS): Promise<Blob> {
  if (entries.length > limits.maxEntries) throw fail('PACKAGE_LIMIT', `A package can hold up to ${limits.maxEntries} files.`);
  const seen = new Set<string>();
  const parts: BlobPart[] = [];
  const central: Uint8Array[] = [];
  let offset = 0;
  for (const entry of entries) {
    validateEntryName(entry.name);
    const key = entry.name.toLowerCase();
    if (seen.has(key)) throw fail('PACKAGE_INVALID', `The package would contain "${entry.name}" twice.`);
    seen.add(key);
    const bytes = await toBytes(entry.data);
    if (bytes.length > limits.maxEntryBytes) throw fail('PACKAGE_LIMIT', `"${entry.name}" is larger than the ${limits.maxEntryBytes / MiB} MiB file limit.`);
    // JSON compresses well; originals (already compressed documents) are stored as they are.
    let body = bytes;
    let method = 0;
    if (entry.compress ?? entry.name.endsWith('.json')) {
      const deflated = await collect(new Blob([bytes as BlobPart]).stream().pipeThrough(new CompressionStream('deflate-raw')));
      if (deflated.length < bytes.length) { body = deflated; method = 8; }
    }
    const name = new TextEncoder().encode(entry.name);
    const crc = await crc32Async(bytes);
    const header = new Uint8Array([...u32(LOCAL_SIGNATURE), ...u16(20), ...u16(UTF8_FLAG), ...u16(method), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(body.length), ...u32(bytes.length), ...u16(name.length), ...u16(0), ...name]);
    parts.push(header, body as BlobPart);
    central.push(new Uint8Array([...u32(CENTRAL_SIGNATURE), ...u16(20), ...u16(20), ...u16(UTF8_FLAG), ...u16(method), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(body.length), ...u32(bytes.length), ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(offset), ...name]));
    offset += header.length + body.length;
  }
  const centralSize = central.reduce((n, part) => n + part.length, 0);
  const end = new Uint8Array([...u32(END_SIGNATURE), ...u16(0), ...u16(0), ...u16(central.length), ...u16(central.length), ...u32(centralSize), ...u32(offset), ...u16(0)]);
  const blob = new Blob([...parts, ...central, end] as BlobPart[], { type: 'application/zip' });
  if (blob.size > limits.maxPackageBytes) throw fail('PACKAGE_TOO_LARGE', `The package would be larger than ${limits.maxPackageBytes / MiB} MiB.`);
  return blob;
}

interface Entry { name: string; method: number; crc: number; compSize: number; size: number; offset: number; nameBytes: number }

export interface ZipReader {
  names(): string[];
  size(name: string): number;
  /** Decompresses one entry, never past its declared size, and checks its CRC-32. */
  read(name: string): Promise<Uint8Array>;
}

export async function openZip(file: Blob, limits: PackageLimits = DEFAULT_PACKAGE_LIMITS): Promise<ZipReader> {
  if (file.size > limits.maxPackageBytes) throw fail('PACKAGE_TOO_LARGE', `This file is larger than ${limits.maxPackageBytes / MiB} MiB, so it was not opened.`);
  if (file.size < 22) throw corrupt('it is too small');

  const tailLength = Math.min(file.size, 22 + 0xffff);
  const tail = new Uint8Array(await file.slice(file.size - tailLength).arrayBuffer());
  const tailView = new DataView(tail.buffer);
  let eocd = -1;
  for (let i = tail.length - 22; i >= 0; i--) {
    if (tailView.getUint32(i, true) === END_SIGNATURE && i + 22 + tailView.getUint16(i + 20, true) === tail.length) { eocd = i; break; }
  }
  if (eocd < 0) throw corrupt('its end is missing');
  const eocdPosition = file.size - tailLength + eocd;
  const disk = tailView.getUint16(eocd + 4, true);
  const centralDisk = tailView.getUint16(eocd + 6, true);
  const countHere = tailView.getUint16(eocd + 8, true);
  const count = tailView.getUint16(eocd + 10, true);
  const centralSize = tailView.getUint32(eocd + 12, true);
  const centralOffset = tailView.getUint32(eocd + 16, true);
  if (disk !== 0 || centralDisk !== 0) throw fail('PACKAGE_UNSUPPORTED', 'Archives split across several files are not supported.');
  if (count === 0xffff || centralSize === ZIP64_SENTINEL || centralOffset === ZIP64_SENTINEL) throw fail('PACKAGE_UNSUPPORTED', 'ZIP64 archives are not supported.');
  if (countHere !== count) throw corrupt('its file count is inconsistent');
  if (count > limits.maxEntries) throw fail('PACKAGE_LIMIT', `This package holds more than ${limits.maxEntries} files, so it was not opened.`);
  if (centralOffset + centralSize > eocdPosition || centralSize > 16 * MiB) throw corrupt('its file table is out of range');

  const table = new Uint8Array(await file.slice(centralOffset, centralOffset + centralSize).arrayBuffer());
  const view = new DataView(table.buffer);
  const entries = new Map<string, Entry>();
  const lowerNames = new Set<string>();
  let position = 0;
  let total = 0;
  for (let i = 0; i < count; i++) {
    if (position + 46 > table.length || view.getUint32(position, true) !== CENTRAL_SIGNATURE) throw corrupt('its file table is damaged');
    const flags = view.getUint16(position + 8, true);
    const method = view.getUint16(position + 10, true);
    const crc = view.getUint32(position + 16, true);
    const compSize = view.getUint32(position + 20, true);
    const size = view.getUint32(position + 24, true);
    const nameLength = view.getUint16(position + 28, true);
    const extraLength = view.getUint16(position + 30, true);
    const commentLength = view.getUint16(position + 32, true);
    const diskStart = view.getUint16(position + 34, true);
    const offset = view.getUint32(position + 42, true);
    if (position + 46 + nameLength + extraLength + commentLength > table.length) throw corrupt('its file table is damaged');
    let name: string;
    try { name = new TextDecoder('utf-8', { fatal: true }).decode(table.subarray(position + 46, position + 46 + nameLength)); }
    catch { throw fail('PACKAGE_INVALID', 'The package contains an entry with an unreadable name, so it was not opened.'); }
    position += 46 + nameLength + extraLength + commentLength;

    validateEntryName(name);
    if (lowerNames.has(name.toLowerCase())) throw fail('PACKAGE_INVALID', `The package contains "${name}" more than once, so it was not opened.`);
    lowerNames.add(name.toLowerCase());
    if (flags & ENCRYPTED_FLAG) throw fail('PACKAGE_UNSUPPORTED', 'Encrypted archives are not supported.');
    if (method !== 0 && method !== 8) throw fail('PACKAGE_UNSUPPORTED', 'This package uses a compression method that is not supported.');
    if (compSize === ZIP64_SENTINEL || size === ZIP64_SENTINEL || offset === ZIP64_SENTINEL) throw fail('PACKAGE_UNSUPPORTED', 'ZIP64 archives are not supported.');
    if (diskStart !== 0) throw fail('PACKAGE_UNSUPPORTED', 'Archives split across several files are not supported.');
    if (size > limits.maxEntryBytes) throw fail('PACKAGE_LIMIT', `"${name}" is larger than the ${limits.maxEntryBytes / MiB} MiB file limit, so the package was not opened.`);
    if (method === 0 && compSize !== size) throw corrupt('a stored file has inconsistent sizes');
    if (size >= RATIO_APPLIES_FROM && size > Math.max(compSize, 1) * limits.maxRatio) throw fail('PACKAGE_LIMIT', `"${name}" expands far more than a genuine file would, so the package was not opened.`);
    total += size;
    if (total > limits.maxTotalBytes) throw fail('PACKAGE_LIMIT', `The package expands to more than ${limits.maxTotalBytes / MiB} MiB, so it was not opened.`);
    const nameBytes = nameLength;
    if (offset + 30 + nameBytes + compSize > centralOffset) throw corrupt('a file lies outside the archive');
    entries.set(name, { name, method, crc, compSize, size, offset, nameBytes });
  }

  // Entries that overlap are how some archives hide huge payloads in small files.
  const byOffset = [...entries.values()].sort((a, b) => a.offset - b.offset);
  for (let i = 1; i < byOffset.length; i++) {
    const before = byOffset[i - 1];
    if (before.offset + 30 + before.nameBytes + before.compSize > byOffset[i].offset) throw corrupt('files overlap');
  }

  return {
    names: () => [...entries.keys()],
    size(name) {
      const entry = entries.get(name);
      if (!entry) throw corrupt(`"${name}" is missing`);
      return entry.size;
    },
    async read(name) {
      const entry = entries.get(name);
      if (!entry) throw corrupt(`"${name}" is missing`);
      const local = new Uint8Array(await file.slice(entry.offset, entry.offset + 30).arrayBuffer());
      const localView = new DataView(local.buffer);
      if (local.length < 30 || localView.getUint32(0, true) !== LOCAL_SIGNATURE) throw corrupt(`"${name}" has a damaged header`);
      const nameLength = localView.getUint16(26, true);
      const extraLength = localView.getUint16(28, true);
      const localName = new TextDecoder().decode(new Uint8Array(await file.slice(entry.offset + 30, entry.offset + 30 + nameLength).arrayBuffer()));
      if (localName !== name) throw corrupt(`"${name}" does not match its header`);
      const start = entry.offset + 30 + nameLength + extraLength;
      if (start + entry.compSize > centralOffset) throw corrupt(`"${name}" runs past the archive`);
      const stored = file.slice(start, start + entry.compSize);
      let bytes: Uint8Array;
      if (entry.method === 0) {
        bytes = new Uint8Array(await stored.arrayBuffer());
        if (bytes.length !== entry.size) throw corrupt(`"${name}" is incomplete`);
      } else {
        const reader = stored.stream().pipeThrough(new DecompressionStream('deflate-raw')).getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;
        try {
          for (;;) {
            const { done, value } = await reader.read();
            if (done) break;
            received += value.length;
            if (received > entry.size) {
              await reader.cancel();
              throw corrupt(`"${name}" is larger than it says`);
            }
            chunks.push(value);
          }
        } catch (error) {
          if (error instanceof LocalNoteError) throw error;
          throw corrupt(`"${name}" cannot be decompressed`);
        }
        if (received !== entry.size) throw corrupt(`"${name}" is incomplete`);
        bytes = new Uint8Array(await new Blob(chunks as BlobPart[]).arrayBuffer());
      }
      if (await crc32Async(bytes) !== entry.crc) throw fail('PACKAGE_INTEGRITY', `"${name}" does not match its checksum; the file was damaged, so nothing was imported.`);
      return bytes;
    },
  };
}
