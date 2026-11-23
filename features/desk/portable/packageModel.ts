import { isValidNoteId, LocalNoteError } from '#note-model';
import { DEFAULT_PACKAGE_LIMITS, openZip, validateEntryName, writeZip, type PackageLimits, type ZipInput } from '#portable-zip';

// The study-package manifest: what a package claims to contain, and the checks that make it trustworthy to read.
// `manifest.json` is the first file in the archive and lists every other file with its size and SHA-256.

export const PACKAGE_FORMAT = 'omnave-package';
// v2 prevents older readers from silently stripping replacement source history; v1 remains readable.
export const PACKAGE_SCHEMA_VERSION = 2;
export const MANIFEST_NAME = 'manifest.json';
const MAX_MANIFEST_BYTES = 1024 * 1024;

export const PACKAGE_COUNT_LIMITS = { maxWorkspaces: 100, maxRecords: 5000, maxOriginals: 200 };

export interface ManifestEntry { name: string; size: number; sha256: string }
export interface PackageManifest {
  format: typeof PACKAGE_FORMAT;
  schemaVersion: number;
  createdAt: string;
  originLibraryId: string;
  includesHistory: boolean;
  counts: { workspaces: number; records: number; originals: number };
  entries: ManifestEntry[];
}

const fail = (code: string, message: string) => new LocalNoteError(code, message);
const invalid = (why: string) => fail('PACKAGE_INVALID', `This file is not a valid Omnave package: ${why}.`);
const isInt = (value: unknown): value is number => typeof value === 'number' && Number.isSafeInteger(value) && value >= 0;
const isOriginal = (name: string) => name.startsWith('originals/');

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', bytes as BufferSource);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

function checkCounts(counts: unknown): PackageManifest['counts'] {
  const c = counts as Record<string, unknown> | null;
  if (!c || typeof c !== 'object' || !isInt(c.workspaces) || !isInt(c.records) || !isInt(c.originals)) throw invalid('its item counts are missing or wrong');
  if (c.workspaces > PACKAGE_COUNT_LIMITS.maxWorkspaces) throw fail('PACKAGE_LIMIT', `This package holds more than ${PACKAGE_COUNT_LIMITS.maxWorkspaces} items, so it was not opened.`);
  if (c.records > PACKAGE_COUNT_LIMITS.maxRecords) throw fail('PACKAGE_LIMIT', `This package holds more than ${PACKAGE_COUNT_LIMITS.maxRecords} records, so it was not opened.`);
  if (c.originals > PACKAGE_COUNT_LIMITS.maxOriginals) throw fail('PACKAGE_LIMIT', `This package holds more than ${PACKAGE_COUNT_LIMITS.maxOriginals} original documents, so it was not opened.`);
  return { workspaces: c.workspaces, records: c.records, originals: c.originals };
}

/** Returns a copy holding only the known fields; anything else in the file is ignored. */
export function validateManifest(input: unknown): PackageManifest {
  const m = input as Record<string, unknown> | null;
  if (!m || typeof m !== 'object' || Array.isArray(m)) throw invalid('its manifest is not an object');
  if (m.format !== PACKAGE_FORMAT) throw fail('PACKAGE_UNSUPPORTED', 'This is not an Omnave study package.');
  if (typeof m.schemaVersion === 'number' && Number.isInteger(m.schemaVersion) && m.schemaVersion > PACKAGE_SCHEMA_VERSION) {
    throw fail('PACKAGE_TOO_NEW', 'This package was made by a newer version of Omnave. Update Omnave on this device, then import it again.');
  }
  if (m.schemaVersion !== 1 && m.schemaVersion !== PACKAGE_SCHEMA_VERSION) throw fail('PACKAGE_UNSUPPORTED', 'This package uses a format version that this Omnave does not understand.');
  if (typeof m.createdAt !== 'string' || Number.isNaN(Date.parse(m.createdAt))) throw invalid('its creation date is not valid');
  if (!isValidNoteId(m.originLibraryId)) throw invalid('its library ID is not valid');
  if (typeof m.includesHistory !== 'boolean') throw invalid('it does not say whether it includes study history');
  const counts = checkCounts(m.counts);
  if (!Array.isArray(m.entries)) throw invalid('its file list is missing');
  const seen = new Set<string>();
  const entries: ManifestEntry[] = m.entries.map((raw: unknown) => {
    const e = raw as Record<string, unknown> | null;
    if (!e || typeof e !== 'object' || typeof e.name !== 'string' || !isInt(e.size) || typeof e.sha256 !== 'string' || !/^[0-9a-f]{64}$/.test(e.sha256)) throw invalid('a file entry is incomplete');
    validateEntryName(e.name);
    if (e.name === MANIFEST_NAME || seen.has(e.name.toLowerCase())) throw invalid(`"${e.name}" is listed more than once`);
    seen.add(e.name.toLowerCase());
    return { name: e.name, size: e.size, sha256: e.sha256 };
  });
  if (entries.filter((entry) => isOriginal(entry.name)).length !== counts.originals) throw invalid('the number of original documents does not match its file list');
  return { format: PACKAGE_FORMAT, schemaVersion: m.schemaVersion, createdAt: m.createdAt, originLibraryId: m.originLibraryId as string, includesHistory: m.includesHistory, counts, entries };
}

export interface PackageInput {
  originLibraryId: string;
  includesHistory: boolean;
  counts: PackageManifest['counts'];
  createdAt?: string;
  files: ZipInput[];
}

/** Writes a package: the manifest first, then each file, with its size and SHA-256 recorded. */
export async function createPackage(input: PackageInput, limits: PackageLimits = DEFAULT_PACKAGE_LIMITS): Promise<Blob> {
  if (!isValidNoteId(input.originLibraryId)) throw invalid('the library ID is not valid');
  const counts = checkCounts(input.counts);
  const seen = new Set<string>();
  for (const file of input.files) {
    validateEntryName(file.name);
    if (file.name === MANIFEST_NAME || seen.has(file.name.toLowerCase())) throw invalid(`"${file.name}" cannot be added to the package`);
    seen.add(file.name.toLowerCase());
  }
  if (input.files.filter((file) => isOriginal(file.name)).length !== counts.originals) throw invalid('the original-document count does not match the files');
  const entries: ManifestEntry[] = [];
  for (const file of input.files) {
    const bytes = file.data instanceof Blob ? new Uint8Array(await file.data.arrayBuffer()) : file.data;
    entries.push({ name: file.name, size: bytes.length, sha256: await sha256Hex(bytes) });
  }
  const manifest: PackageManifest = {
    format: PACKAGE_FORMAT, schemaVersion: PACKAGE_SCHEMA_VERSION, createdAt: input.createdAt ?? new Date().toISOString(),
    originLibraryId: input.originLibraryId, includesHistory: input.includesHistory, counts, entries,
  };
  return writeZip([{ name: MANIFEST_NAME, data: new TextEncoder().encode(JSON.stringify(manifest)) }, ...input.files], limits);
}

export interface PortablePackage {
  manifest: PackageManifest;
  /** The package's files, without the manifest. */
  names(): string[];
  /** Reads a file and checks it against its recorded SHA-256 as well as the archive checksum. */
  readVerified(name: string): Promise<Uint8Array>;
}

/** Opens and checks a package without reading its contents: the archive, the manifest, and their agreement. */
export async function openPackage(file: Blob, limits: PackageLimits = DEFAULT_PACKAGE_LIMITS): Promise<PortablePackage> {
  const zip = await openZip(file, limits);
  const names = zip.names();
  if (!names.includes(MANIFEST_NAME)) throw invalid('it has no manifest');
  if (zip.size(MANIFEST_NAME) > MAX_MANIFEST_BYTES) throw invalid('its manifest is too large');
  let parsed: unknown;
  try { parsed = JSON.parse(new TextDecoder().decode(await zip.read(MANIFEST_NAME))); }
  catch (error) {
    if (error instanceof LocalNoteError) throw error;
    throw invalid('its manifest cannot be read');
  }
  const manifest = validateManifest(parsed);

  const listed = new Map(manifest.entries.map((entry) => [entry.name, entry]));
  const present = names.filter((name) => name !== MANIFEST_NAME);
  for (const name of present) if (!listed.has(name)) throw invalid(`"${name}" is in the file but not in its manifest`);
  for (const entry of manifest.entries) {
    if (!present.includes(entry.name)) throw invalid(`"${entry.name}" is listed but missing`);
    if (zip.size(entry.name) !== entry.size) throw invalid(`"${entry.name}" is not the size its manifest records`);
  }

  return {
    manifest,
    names: () => present,
    async readVerified(name) {
      const entry = listed.get(name);
      if (!entry) throw fail('PACKAGE_CORRUPT', `"${name}" is not part of this package.`);
      const bytes = await zip.read(name);
      if (await sha256Hex(bytes) !== entry.sha256) throw fail('PACKAGE_INTEGRITY', `"${name}" does not match its recorded checksum; the file was changed or damaged, so nothing was imported.`);
      return bytes;
    },
  };
}
