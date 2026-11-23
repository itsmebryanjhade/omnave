# O3.1 local schema v2: verification

**Date:** 2026-11-13. **Automated:** 238/238 tests (6 new in `tests/local-study-model.test.mjs`), `tsc` clean, `eslint` clean on `features/desk/storage`. **Browser:** dev server (`localhost:3000`), headless Edge with fresh throwaway profiles.

## What changed

- `features/desk/storage/studyModel.ts`: pure schema table (`STORE_SPECS`, `storesToCreate`, `DATABASE_VERSION = 2`), `applyVersionedSave` (revision check that bumps once and cannot overwrite identity or revision), `claimIdempotencyKey`.
- `features/desk/storage/localDb.ts`: `openDatabase`, `transaction`, `read` and `storageError`, moved out of `localNotes.ts` unchanged except the upgrade now creates only stores newer than the existing version (data-driven from `STORE_SPECS`).
- `features/desk/storage/localNotes.ts`: imports those helpers; note behavior unchanged.
- `package.json`: `#local-db` and `#study-model` import aliases.
- New empty stores: `flashcardSets`, `flashcardSessions`, `flashcardEvents`, `quizzes`, `quizAttempts`, `summaries`, `originals`, each keyed `[libraryId, id]` with `library` and, where relevant, `workspace` / `set` / `session` / `quiz` indexes; `flashcardEvents` and `quizAttempts` have a unique `[libraryId, idempotencyKey]` index.

## Results

| Check | Result |
| --- | --- |
| Pure rules | A fresh database creates all stores, a v1 database gets only the seven new ones and never `workspaces`; stale/invalid revisions rejected; duplicate keys detected |
| Existing behavior | All 232 earlier tests still pass after the helper extraction |
| v1 to v2 upgrade in a real browser | A database created with the exact v1 schema and one note was opened by the app: the note was listed on the landing page, unchanged (`written under schema one`, version 2), and the database reported version 2 with all nine stores and their indexes |
| Idempotency index | Two events with the same key: the second was rejected with `ConstraintError`; one stored |
| Older tab holding the v1 database | The v1 data stayed readable in the old tab. The new tab stayed on "Opening notes…" and, once the old connection closed, opened and listed the note without data loss |

## Not verified or deviating from the plan

- **Clear blocked-upgrade message:** the "Close older Omnave tabs" error path exists in the code (unchanged from O1.1) but was **not observed**; in this headless environment the new tab simply waited and recovered. Do not claim that message is verified.
- **Interrupted upgrade (abort mid-way)** was not forced.
- **`DeskStudyStore` and `localStudy.ts`** from the plan are deferred to O3.2, where the first operations that need them are written. Adding an empty interface now would be unused code.
- Quota failure on the new stores has no operations to fail yet; O3.2 onward tests it.
