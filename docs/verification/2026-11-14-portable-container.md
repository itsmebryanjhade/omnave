# O5.1 package container and manifest: verification

**Date:** 2026-11-14. **Automated:** 342/342 tests (20 new in `tests/portable-zip.test.mjs` and `tests/portable-package.test.mjs`), `tsc` clean, `eslint` has no errors or warnings on `features/desk/portable`. **Browser:** the dev server on `localhost:3000`, headless Edge 157 on Windows with a temporary harness page (removed afterwards).

## What exists

- `features/desk/portable/zip.ts`: a small ZIP writer and a lazy reader, with no dependency (it uses the browser's built-in `CompressionStream` and `DecompressionStream`). Stored and deflate entries only; no ZIP64, encryption or split archives. `DEFAULT_PACKAGE_LIMITS`: 100 MiB per package, 500 files, 64 MiB per file, 400 MiB expanded in total, a 1,000:1 expansion ratio for files of 64 KiB or more.
- `features/desk/portable/packageModel.ts`: the manifest (`omnave-package`, schema version 1), `validateManifest`, `createPackage`, `openPackage`, `sha256Hex`, and the item-count limits (100 workspaces, 5,000 records, 200 original documents).
- `package.json`: aliases `#portable-zip` and `#package-model`.
- Nothing in the app uses these yet; O5.2 onward does.

## How the reader treats a hostile file

The whole file table is checked against the limits before any file is decompressed. A file is refused for: a missing, truncated or inconsistent end record; a file table out of range; entry names that are empty, absolute, contain `..`, a backslash, a control character, an empty segment, or over 255 bytes; duplicate names (case-insensitive); encryption; ZIP64 values; split archives; a compression method other than stored or deflate; inconsistent stored sizes; a size over the per-file limit; an expansion ratio over the limit; a total over the limit; and **overlapping files**, which is how some archives hide large payloads in small ones. When a file is read it is never expanded past its declared size, its local header must match the table, and its CRC-32 must match. Every package file must also match its SHA-256 recorded in the manifest, and the manifest and the archive must list exactly the same files with the same sizes.

Refusals use specific codes: `PACKAGE_CORRUPT`, `PACKAGE_TOO_LARGE`, `PACKAGE_LIMIT`, `PACKAGE_UNSUPPORTED`, `PACKAGE_INVALID`, `PACKAGE_INTEGRITY`, and `PACKAGE_TOO_NEW` for a package from a newer schema ("made by a newer version of Omnave"). Unknown manifest fields are dropped, not trusted.

## Results

| Check | Result |
| --- | --- |
| Round trip of text and binary files, stored and deflated | Names, sizes and bytes intact; text files are compressed, originals are stored |
| A standard tool reads the archive | Python's `zipfile` opened it and `testzip()` found no fault |
| Truncated file, text file, empty file, wrong table offset, wrong file count | Each refused as a corrupt package |
| Unsafe and duplicate names, encryption, ZIP64, bad method, split archive | Each refused with its own code |
| Overlapping files, a mismatched local header, a flipped byte in stored data | Refused on open or read |
| Compression bomb | A 32 MiB all-zero file packs into 32 KiB and is refused by the default limits; a file claiming to be 10 bytes that expands further is stopped without reading past its declared size |
| A very repetitive but legitimate note (about 480,000 characters) | Opens under the default limits |
| Manifest checks | Wrong format, newer version, bad dates, IDs, counts, hashes and names, a file listed twice, a listed file that is missing, an unlisted file, a wrong size, a wrong original count, an oversized manifest, and bytes that do not match their SHA-256: all refused |
| Writer | Refuses what the reader would refuse (limits, reserved or duplicate names, bad counts) |

## Browser round trip (desktop Edge, dev build)

| Package | Build | Open | Read and verify all files | Longest page stall | JS heap |
| --- | --- | --- | --- | --- | --- |
| 50 MiB (41 files) | 220 ms | 38 ms | 308 ms | 123 ms | 148 to 203 MiB |
| 95 MiB (77 files) | 366 ms | 59 ms | 619 ms | 231 ms | 188 to 279 MiB |

The heap figures include the test data held by the harness, so the package work itself added roughly 55 to 90 MiB. The checksum loop yields to the page between 2 MiB chunks (`crc32Async`), which cut the stalls somewhat; the rest is memory work and garbage collection.

## Decisions and corrections made on the way

- The expansion-ratio limit started at 100:1 and rejected the harness's repetitive test data. It is now 1,000:1: deflate cannot exceed about 1,030:1, so the limit only catches near-uniform bombs, and the absolute size limits are the real protection. A limit that rejects a learner's own repetitive notes would stop them importing their own export.
- A first harness measurement included the time spent creating the test data; it was corrected to cover only the package work.

## Not verified

- **Phones.** Timings and stalls are desktop numbers. A phone may be several times slower, so the 100 MiB limit and the roughly 0.2 s stall are provisional until measured on a physical device.
- **Peak memory** was observed only through the JS heap counter, not process memory.
- **Safari/iOS and Firefox** stream APIs; the reader depends on `DecompressionStream('deflate-raw')`, available from Safari 16.4.
- **Archives made by other tools** beyond the Python interoperability check (for example ones using data descriptors).
- **Production build** with this code; nothing imports it yet.
