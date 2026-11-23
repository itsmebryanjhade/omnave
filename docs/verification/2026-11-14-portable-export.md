# O5.2 export of selected workspaces: verification

**Date:** 2026-11-14. **Automated:** 352/352 tests (10 new in `tests/portable-export.test.mjs`), `tsc` clean, `eslint` clean. **Browser:** dev server (`localhost:3000`), headless Edge 157, a fresh throwaway profile; the produced files were then checked with Python's `zipfile`.

## What exists

- `features/desk/portable/exportPackage.ts` (pure): `exportPackage(source, selectedIds, { includeHistory })` rebuilds every record from an allowed list of fields and writes a package through `createPackage`. Files: `records/workspaces.json`, `notes.json`, `flashcards.json`, `quizzes.json`, `summaries.json`, `originals.json`, optional `history.json`, and one `originals/<id>` file per imported document (stored, not recompressed).
- `features/desk/storage/localStudy.ts`: `createLocalPortable(libraryId).exportWorkspaces(ids, options)` reads the library's workspaces, flashcard sets, sessions, events, quizzes, attempts, summaries and originals in **one read-only transaction**, so an export never mixes two revisions of an item. Attached to the local store as `portable`.
- `package.json`: alias `#portable-export`. No UI yet (that is O5.5).

## Rules it keeps

- **Selection only.** Only the selected workspaces and what belongs to them are exported; unselected items, their originals and their history stay behind. Output is sorted, so the same selection and data always give the same files.
- **Ready items only.** An imported document that is still converting or needs attention is skipped and reported (`still-converting` or `needs-attention`) rather than exported half-finished. An empty selection, or one with nothing ready, is refused with a reason; unknown IDs are reported as missing.
- **History only on request**, and only for the selected sets and quizzes. It carries the retry keys, so importing it later merges without double-counting.
- **Nothing internal leaks:** library IDs and unknown fields are dropped from every record.
- **Counts:** `workspaces` is the exported workspaces; `records` is notes, sets, quizzes and summaries (history is not counted, and is bounded by file size); `originals` is the original documents.
- **Limits:** over 100 selected items, or over 200 originals, is refused with a message.

## Results

| Check | Result |
| --- | --- |
| Pure rules | Selection filtering, field allow-lists, skipped and missing items, history scope, counts, determinism, limits, and a note at the maximum size (500,000 characters, 255-character title) |
| Export of a real Library: a note, an imported PPTX, a scanned PDF import, plus a selected and an unselected flashcard set, a quiz with an attempt, and a summary | 4 workspaces, 5 records, 1 original; the scanned import was skipped as needing attention |
| The archive | Python's `zipfile` opened it and `testzip()` found no fault; every file matched its recorded size and SHA-256; the manifest listed exactly the files present |
| **Committed text, not editor text** | The note editor held "unsaved text B" at the moment of export (autosave had not fired); the package contained the committed "saved text A" |
| The imported document's original | Byte-identical to the source `slides.pptx` (same SHA-256) |
| History | Included one rating and one attempt for the selected set and quiz; the unselected set's rating was absent |
| Summary | Kept its link to the exported note |
| No internal library ID anywhere in the records | Confirmed |
| Note-only package without history | Contained the note and its summary only, `includesHistory` false |
| Cloud requests | None |

## Not verified

- **No export UI**, file download or Web Share yet (O5.5).
- **Import of these packages** (O5.3 and O5.4); until then the files are only checked by the container tests and by Python.
- **Limits in a real browser:** the selection limits are unit-tested only, and a package near 100 MiB was exercised for the container (O5.1) but not through a real export.
- **Large histories:** all events of the library are read and filtered in memory.
- **Phones, Safari/iOS and Firefox**, and the production build.
- Imported documents that are still converting or failed cannot be exported by design; there is no way yet to send those.
