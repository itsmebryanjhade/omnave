# O3.7 local conversion spike (AnyDoc WASM): go/no-go record

**Date:** 2026-11-13. **Decision: GO, narrowed to text PDF, DOCX and PPTX (plus Markdown and plain text through native file APIs), with the conditions listed under "Conditions for O3.8".** This is a desktop result on synthetic fixtures; it is not a phone qualification.

**Environment:** Windows 11, Node 26, Next.js with webpack, Microsoft Edge (headless, throwaway profiles). Browser runs used the dev server and an isolated production build (`next build` + `next start`), not the active dev output. Automated: 289/289 tests, `tsc` clean, `eslint` has no errors on the touched areas.

## Dependency

`@firecrawl/anydoc-wasm@0.2.4`, installed with `--save-exact --ignore-scripts`. MIT licence, 6 files, 6.7 MB unpacked (the `.wasm` is most of it), no dependencies and no install scripts. `package.json` and `package-lock.json` gained only that package (7 lines in the lockfile). It matches the Node package already in use (`@firecrawl/anydoc@0.2.4`).

## Fixtures

`tests/fixtures/import/generate_fixtures.py` (standard library only) writes the small fixtures that are kept in the repository: `lecture.docx`, `slides.pptx` (with speaker notes), `lecture.pdf`, `scanned.pdf` (image only), `encrypted.pdf`, `corrupt.pdf`, `corrupt.docx`, `unsupported.bin`, `notes.md`, `notes.txt`. `--large` also writes about 10 MiB files that are not kept. Two heavier files were generated for the spike only: a 400-page dense-text PDF and a 150,000-paragraph DOCX. All are synthetic; no real course documents were tested.

## Fidelity (browser output equals Node output)

| Fixture | Result |
| --- | --- |
| `lecture.docx` | Headings H1 and H2, bold run, bullet list and a two-column table all converted correctly |
| `slides.pptx` | One heading per slide, bullets as paragraphs, **speaker notes kept as a blockquote** |
| `lecture.pdf` | Headings recovered from font size, paragraphs merged, list items kept |
| `notes.md`, `notes.txt` | Read natively (the converter does not recognize them without a format); no worker needed |

## Errors (each mapped to guidance by `importErrors.ts`, original kept in every message)

| Input | Converter code | Local status |
| --- | --- | --- |
| `scanned.pdf` | `needsOcr`, with page numbers | Needs OCR (page 1) |
| `encrypted.pdf` | `encrypted` | Password-protected |
| `corrupt.pdf` | `malformed` | Damaged |
| `corrupt.docx` | `unsupported` ("unrecognized file content") | Damaged, because a `.docx` name with unrecognizable content means damage, not an unsupported type |
| `unsupported.bin` | `unsupported` | Unsupported type |
| Worker crash or out of memory | none | Retryable failure |

## Performance (desktop Edge; the worker keeps the page responsive)

| File | Size | Worker time | Wasm memory | Longest page stall |
| --- | --- | --- | --- | --- |
| `large-image-heavy.pdf` | 9.98 MiB | 75 ms | 23 MiB | 12 ms |
| `large-media.docx` | 9.96 MiB | 23 ms | 23 MiB | 11 ms |
| `large-text.docx` | 0.12 MiB | 198 ms | 56 MiB | 12 ms |
| `dense-400pages.pdf` | 2.8 MiB | 804 ms dev, 531 ms production | 32 MiB | 11 to 12 ms |
| `huge-text.docx` (150k paragraphs) | 2.5 MiB | 1,947 ms | **212 MiB** | 13 ms |

Cancelling mid-conversion terminated the worker in about 300 ms with the page staying responsive; the next file starts a fresh worker (covered by `tests/local-converter.test.mjs` with a fake worker).

## Offline and the build

- A production build succeeds with the converter and emits the `.wasm` to `static/media`.
- **Defect found and fixed:** the offline manifest did not list the **worker chunk** (it is named only inside another chunk), so a cold offline conversion would have failed. `scripts/build-offline-manifest.mjs` now lists every script, style and media file the build emitted (109 assets, about 8 MiB, mostly the wasm), with a test (`tests/offline-manifest.test.mjs`). The service worker does not cache `worker` requests at runtime, so the manifest is the only route.
- With the production server stopped and the browser restarted, the prepared shell converted `lecture.docx`, `slides.pptx`, `lecture.pdf`, the 400-page PDF, and reported the scanned PDF correctly, using the cached worker and wasm.

## Conditions for O3.8

1. **Converted text can exceed the note limit.** Notes hold at most 500,000 characters. The 400-page PDF produced 1,383,718 characters, the 150k-paragraph DOCX 17,439,768. O3.8 must check the converted length and show a specific "too long to edit as one note" state (original kept) rather than truncate; splitting into several notes or raising the local limit is a later decision for you.
2. **Memory can balloon.** A 2.5 MiB file used 212 MiB of wasm memory. That is fine on this desktop and untested on a 4 GB phone. O3.8 should cap the converted output size and treat a worker out-of-memory as a retryable failure; phone numbers belong to O4/O2.
3. **Only PDF, DOCX and PPTX were qualified.** XLSX, ODT/ODS/ODP, EPUB, RTF, DOC, PPT and CSV were not tested and stay out of the local supported list.
4. **Images and assets** are not extracted (only Markdown text); the originals are kept, so this is lossless but not complete.
5. A harness page used for these runs and a temporary route into the shell were **removed**. The kept code is `features/desk/import/convertWorker.ts`, `localConverter.ts` and `importErrors.ts`, none of which is imported by the app yet (they are exercised by their tests and were exercised in the browser through the harness).

## Not verified

- Real documents with complex layout (multi-column PDFs, embedded charts, tracked changes, large tables), non-English text and right-to-left scripts.
- Phones, Safari/iOS WebKit, Firefox, and the installed-PWA mode.
- Quota failure while storing an original, and an interrupted conversion after the tab closes (O3.8).
- Time and memory for scanned PDFs with real images; the 10 MiB fixtures are mostly padding.
- Concurrency (several imports at once); the converter handles one file at a time by design.
