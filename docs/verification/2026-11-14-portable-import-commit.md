# O5.4 import commit: verification

**Date:** 2026-11-14. **Automated:** 383/383 tests (8 new in `tests/portable-commit.test.mjs`), `tsc` and `eslint` clean. **Browser:** dev server (`localhost:3200`), headless Edge 157, a fresh throwaway profile, the package produced by the O5.2 export check (4 workspaces: a note, an imported presentation with its original, a flashcard set with a review, a quiz with an attempt, plus a summary). A temporary page exposed the modules to the script; it has been deleted.

## What exists

- `features/desk/portable/importPackage.ts`: `importPackage(incoming, plan, store, { newId, now, onProgress, signal })` stores each workspace with one write, in package order, with that workspace's share of the history. It returns `{ imported, copies, unchanged, historyRecords, failed, cancelled, notStored }`. A failure or cancel stops before the next workspace; earlier ones stay complete and the rest are listed by title. Unchanged workspaces are not rewritten; they still receive history they lack.
- `features/desk/storage/localStudy.ts`: the portable store gains `snapshot()` (what the Library holds, read in one transaction) and `write()` (one read-write transaction over all eight stores using `add`, never `put`).
- `features/desk/storage/localDb.ts`: a `ConstraintError` now maps to `LOCAL_CONFLICT` instead of "storage unavailable".
- **Second tab:** if an ID or retry key was taken after the preview, the write aborts with `LOCAL_CONFLICT` and writes nothing; that workspace is planned again from the current Library (usually as a copy) and tried once more.
- Deviation from the plan: `importPackage` takes the parsed package as well as the plan, so it can re-plan.

## Results (real IndexedDB)

| Check | Result |
| --- | --- |
| First import | 4 created, 3 study records (a review session, an event, an attempt); every row present, no orphans |
| The original document | Byte-identical to the source file (SHA-256) |
| Re-import of the same file | 4 unchanged, 0 writes; the database is identical before and after |
| Import after editing the note locally | 1 copy "Export note (imported copy)" holding the package text, 3 unchanged; the edited note is untouched; each summary points at the note of its own workspace |
| A clash inside a write (a retry key already stored, in a batch that also adds a workspace and a set) | `LOCAL_CONFLICT`; neither the workspace nor the set exists afterwards |
| Storage full on the second workspace (the error is mapped by the real `storageError`) | 1 stored, the failing item named, the other 2 listed as not stored; no half-written rows |
| Tab navigated away mid-import (writes slowed to ~1 s each) | Only whole workspaces were stored (1 of 4), no orphans; importing again stored the other 3 as new, left the first unchanged, no duplicates |
| Requests outside the app, page errors | None |

## Not verified

- **A genuine `QuotaExceededError` from the browser**, and the cancel button (no UI yet): the failure was injected through the real error mapping, and cancel is covered by the unit test only.
- **A real second tab racing the import**: covered by a unit test and by the conflicting-write check above, not by two live tabs.
- **Large packages** (many originals, 100 MiB): one transaction holds a whole workspace, including its original, in memory.
- **No UI** (O5.5), phones, Safari/iOS, Firefox, production build.
