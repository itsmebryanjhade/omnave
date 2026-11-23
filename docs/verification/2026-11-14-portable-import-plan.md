# O5.3 import validation and planning: verification

**Date:** 2026-11-14. **Automated:** 376/376 tests (23 new in `tests/portable-import.test.mjs`), `tsc` clean, `eslint` clean on the changed files. **No browser run:** this task is pure code with no UI and no storage access.

## What exists

- `features/desk/portable/parsePackage.ts`: `parsePackage(blob | openedPackage)` returns validated workspaces (note, sets, quizzes, summaries, verified originals) and history. Every record is checked with the rules the editors and local stores already use and rebuilt from allowed fields only; any problem refuses the whole file with a message naming the item. Nothing is written.
- `features/desk/portable/importPlan.ts`: `planImport(local, incoming, newId, now)` is pure. Per workspace it returns `created`, `unchanged` or `conflict-copy` (with the remapped IDs), the history rows to add, and a summary with counts and a sentence for the preview.
- `features/desk/storage/noteBackup.ts`: the note rules of `parseNoteBackup` are now one exported function, `validateNoteRecord`, used by both the note backup and the package, so the limits cannot drift apart. Note backup tests pass unchanged.
- `tests/fixtures/portable/packages.mjs`: builds valid and deliberately broken packages; run it with a folder argument to write the hostile set as `.omnave` files.
- `package.json`: aliases `#parse-package` and `#import-plan`.

## Rules it keeps

- **Same limits as the editors:** titles 255, note and summary text 500,000, set title 120, 500 cards, 4,000 characters per side, quiz question rules; the values exactly at each limit are accepted.
- **References must resolve:** a record whose workspace is absent, a summary pointing at a note outside its workspace, a note or document with no workspace, a history row pointing at a set, quiz or session not in the package, and duplicate IDs or retry keys are all refused with the item named.
- **Files and counts agree** with the manifest: missing, unreadable or non-list record files, a history file the manifest does not mention (or the reverse), counts that do not match the contents, an original not described by the records, a wrong size, and a wrong checksum (`PACKAGE_INTEGRITY`).
- **Unfinished documents are refused.** Export never writes them, so a package that contains one was not made by Omnave.
- **Conflict rule (same as note restore):** a workspace not in the Library and with no clashing IDs is `created`; an identical one is `unchanged` (the tab last opened does not count as a difference); anything else, including an ID already used by another workspace, becomes a copy titled "(imported copy)" with fresh workspace, note, set, quiz, summary and original IDs and every reference following them. Versions and note links are kept.
- **History** follows only workspaces that keep their IDs; copies start clean. Rows already known by retry key are skipped; a row ID used locally by something different gets a fresh ID (the store keys on ID, so reusing it would overwrite); events follow a renamed session.
- **Deterministic:** the same inputs and ID source give the same plan. Planning changes neither input.

## Not verified

- **No write path yet** (O5.4), so none of this has met a real IndexedDB; the local snapshot shape is a contract with the O5.4 reader.
- **Originals are compared by name, type, size and date**, not byte for byte, because the local side is read without its files (marked as a shortcut in the code).
- **Memory:** `parsePackage` holds every original in memory; a 100 MiB package was exercised for the container but not through parse.
- **Deviation from the plan:** `parsePackage` lives in its own file instead of `packageModel.ts`, which stays the container and manifest.
- Phones, Safari/iOS, Firefox and the production build are untouched by this task.
