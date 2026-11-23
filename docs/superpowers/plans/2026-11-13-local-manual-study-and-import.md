# Local Manual Study and Document Import Implementation Plan (O3)

> **For agentic workers:** REQUIRED: follow `incremental-implementation` and `test-driven-development`; add `frontend-ui-engineering` for UI tasks and `security-and-hardening` for file handling. Do not install dependencies, commit, deploy, or apply hosted SQL without the user's authorization. Steps use checkbox syntax. Nothing below is implemented yet.

**Goal:** On one device with no network, no model, and no cloud login, a learner can import a document, edit its Markdown, make and play manual flashcards, quizzes and summaries, find any of it by title or text, and have every study event recorded for later Progress work.

**Architecture:** Extend the existing `omnave-local-library` IndexedDB (schema v2, additive) with stores for study artifacts and activity. Keep decision logic in pure modules tested in Node, as `noteModel.ts` does for notes, and keep the IndexedDB layer thin and verified in a real browser. Inject a storage interface into the existing flashcard, quiz and upload components instead of building second UIs. Local document conversion runs in a Web Worker using the AnyDoc WASM package, gated by a qualification spike. Hosted APIs, tables and UI stay unchanged and reachable through `?storage=hosted`.

**Spec and context:** [Study Desk specification](../specs/2026-10-21-omnave-study-desk-design.md) §6, §8.5, §9; [platform appendix](../specs/2026-11-13-offline-platform-requirements.md) §5–§6; [roadmap O3](../../../tasks/plan.md); [O1 plan](2026-11-13-offline-notes-and-startup.md) and its [verification](../../verification/2026-11-13-offline-notes.md).

## Decisions needed from the user before the tasks that depend on them

1. **Dependency (needed by O3.7):** approval to install `@firecrawl/anydoc-wasm@0.2.4`. It exists on npm at the same version as the installed Node package (`@firecrawl/anydoc@0.2.4`). Nothing is installed until you approve.
2. **Where the local Library lives (needed by O3.5):** proposed `/desk/library`. Paths under `/desk` already resolve to local mode, skip cloud sign-in, and are handled by the offline shell. The existing `/library` page stays the hosted Library. The alternative, making `/library` storage-aware, touches the Proxy rules and navigation that Codex owns.
3. **Template syntax (needed by O3.9):** proposed term/definition lines written as `Term :: Definition`, a two-column Markdown table, and user-selected text turned into a cloze. Anything else is left for the learner.

## Global constraints

- Local-only: no cloud, profile, stats, realtime or AI request on any path here. Unrelated cloud services are untouched.
- Upgrading from schema v1 must never lose or rewrite existing notes. The upgrade is additive; failure leaves v1 data readable; the database is never reset to recover from an error.
- Every write acknowledges success only after the IndexedDB transaction completes. Revisions are checked inside that transaction (`SOURCE_VERSION_CONFLICT`, `status: 409`), matching notes.
- Reuse pure logic: `validateFlashcardSet`, review reducers, `validateManualQuiz`, `scoreManualQuiz`, `uploadRules`, `applyLocalNoteSave`. Do not copy them.
- Review and attempt writes are idempotent by key so a retry or replay cannot duplicate events or inflate scores.
- Local import limits: PDF, DOCX and PPTX up to 10 MiB, one file at a time. The hosted 50 MiB limit does not apply on the device. Other formats and larger sizes only after their own qualification.
- Originals are stored as immutable Blobs and never uploaded. Conversion never executes macros or embedded code. Corrupt, encrypted, scanned (Needs OCR), unsupported and oversized files get specific guidance.
- New client code (workers, `.wasm`, chunks) must appear in `public/offline-assets.json`. Extend `scripts/build-offline-manifest.mjs` and its test if the build output does not already list them, so the offline shell stays complete.
- Preserve visual identity, focus rings, 44 px targets and reduced-motion behavior. No new dependency except the approved WASM package. No automatic commits.
- Record each verified task in `tasks/todo.md` with evidence; a hosted equivalent never counts as completion.

## Review focus

1. Schema v1 to v2 upgrade with existing notes, interrupted upgrade, blocked upgrade from an old tab: O3.1.
2. Duplicate review events or quiz attempts after retry, double-tap or two tabs: O3.2, O3.3.
3. Editing a card set or quiz while a review/attempt is open; stale revisions: O3.2, O3.3.
4. Import of a corrupt, encrypted, scanned or oversized file: UI stays responsive, original kept, nothing half-saved: O3.7, O3.8.
5. Memory and main-thread blocking during conversion; cancel and tab close mid-import: O3.7, O3.8.
6. Library search disagreeing with stored data, or showing hosted items as local: O3.5.
7. Offline shell missing the worker or `.wasm`: O3.7, O3.10.
8. Hosted flashcards, quizzes and uploads regressing: every task.

## File responsibilities

| Boundary | Existing code to reuse | Scoped additions or changes |
| --- | --- | --- |
| Local database | `storage/localNotes.ts` (`transaction`, `read`, `storageError`) | Schema v2 and a shared transaction helper module |
| Pure artifact logic | `flashcards/model.ts`, `quizzes/model.ts`, `noteModel.ts` | `features/desk/storage/studyModel.ts` (save, revision, event dedupe, attempt records) |
| Study storage | `DeskStorageProvider` supplies `{ mode, notes, navigate }` | Add optional `study` store beside `notes`; hosted adapter wraps `client.ts` |
| UI | `ManualFlashcardFlow`, `ManualQuizFlow`, `ManualQuizAttempt`, `UploadMaterialPreview`, `DeskLanding` | Accept the storage interface; local mode enables the actions now marked unavailable |
| Import | `uploadRules.ts`, upload status fields on `NoteSource` | Worker module, converter adapter, original-blob store, import controller |
| Library | `features/library/model.ts`, `LibraryItem` shape | Local list and search over local stores at the location chosen in decision 2 |

## Task O3.1 — Schema v2 and the study store

**Files:** modify `features/desk/storage/localNotes.ts`; create `features/desk/storage/studyModel.ts`, `features/desk/storage/localStudy.ts`, `tests/local-study-model.test.mjs`.

**Interfaces:** database `omnave-local-library` version `2` adds stores `flashcardSets`, `flashcardSessions`, `flashcardEvents`, `quizzes`, `quizAttempts`, `summaries`, `originals`, keyed by `[libraryId, id]` with indexes by `workspaceId` (and `idempotencyKey` for events and attempts). `DeskStudyStore` groups the operations used by O3.2 to O3.8. `WorkspaceDetail` for local workspaces is hydrated with `flashcardSet` / `quiz` / summary from these stores.

- [x] **Write failing pure tests:** the model functions that later tasks share (revision check, idempotent event append) and the upgrade plan (v1 records untouched).
- [x] **Implement** the additive upgrade and the shared transaction helper, extracting it from `localNotes.ts` without changing note behavior.
- [~] **Verify:** note tests unchanged; in a real browser, a v1 database with notes upgrades with notes intact, an interrupted/blocked upgrade reports a clear error and keeps v1 readable.

  Status: done with deviations. `localDb.ts`, `studyModel.ts` and import aliases `#local-db` / `#study-model` replace the planned `localStudy.ts`; `DeskStudyStore` is introduced in O3.2 with its first real operations. [Evidence](../../verification/2026-11-13-local-schema-v2.md): v1 to v2 upgrade verified in a browser; the clear blocked-upgrade message and an interrupted upgrade were not observed.

## Task O3.2 — Local manual flashcards and review events

**Files:** modify `ManualFlashcardPreview.tsx`, `DeskLandingController.tsx`, `NoteWorkspaceController.tsx`, `DeskStorageProvider.tsx` (Codex-owned: coordinate or flag); extend `localStudy.ts`; create `tests/local-flashcards.test.mjs`.

**Interface:** a `FlashcardStorage` with `create`, `get`, `save` (with `expectedVersion`), `startSession`, `recordEvent(sessionId, event, idempotencyKey)`, `completeSession`, matching the calls in `client.ts`. Hosted mode wraps the current functions.

- [x] **Write failing tests:** create/save/reorder with validation; stale `expectedVersion` rejected; the same idempotency key recorded once; a session cannot complete without all cards rated; card edits do not rewrite past events' snapshots.
- [x] **Implement** the local store and inject it. In local mode "Create flashcard set" and the Flashcards tab work; recent items appear on the landing page.
- [x] **Verify:** hosted tests unchanged; browser: create, edit, review, reload and cold offline start keep sets and events; a double tap on a rating records one event.

  Status: done. The local store is attached to the local note store as `flashcards`, so `DeskStorageProvider.tsx` was not changed. A ref guard fixed duplicate events on a double tap (also in hosted mode). [Evidence](../../verification/2026-11-13-local-flashcards.md); quota failure, offline production build and two-tab checks remain for O3.10.

## Task O3.3 — Local manual quizzes and durable attempts

**Files:** modify `ManualQuizFlow.tsx`, `ManualQuizAttempt.tsx`; extend `localStudy.ts`; create `tests/local-quizzes.test.mjs`.

**Interface:** a `QuizStorage` (create/get/save with revision) plus an attempt record `{ id, quizId, quizVersion, answers, selfGrades, result, completedAt, idempotencyKey }` written once on completion.

- [x] **Write failing tests:** scoring snapshot uses the quiz version attempted; the same attempt key saves once; editing a quiz after an attempt leaves the old attempt readable; short answers stay self-graded.
- [x] **Implement** and inject; show past attempt count on the quiz.
- [x] **Verify:** hosted behavior unchanged; browser attempt survives reload/offline restart.

  Status: done. Quizzes attach to the local note store as `quizzes`; attempts are saved once per finished attempt and listed as a count. [Evidence](../../verification/2026-11-13-local-quizzes.md); quota failure, two-tab, failed-save Retry, the note-workspace Quiz tab and offline production build remain for O3.10.

## Task O3.4 — Local manual summaries

**Files:** create `features/desk/components/ManualSummaryEditor.tsx`, `tests/local-summaries.test.mjs`; modify `DeskWorkspace.tsx` Summary tab and `localStudy.ts`.

**Interface:** a summary is Markdown with its own revision, linked to a workspace and optionally to a note revision. Reuse `MarkdownNoteEditor` and `NoteAutosaveController` through an adapter; no AI.

- [x] **Write failing tests:** save with revision check; a note edit marks the summary Out of date without changing it.
- [x] **Implement and verify** create, edit, reload and offline reopen. Extractive/rules summaries are not part of this task.

  Status: done. Out of date compares the note revision to the one the summary was written against; only Keep as is or deleting clears it. [Evidence](../../verification/2026-11-13-local-summaries.md); quota failure, two-tab, keyboard/screen-reader and offline production build remain for O3.10.

## Task O3.5 — Local Library and search

**Files:** create the local Library view at the decided route, `features/desk/storage/localLibrary.ts` (pure search and relationship counts), `tests/local-library.test.mjs`; modify navigation only as agreed with Codex.

**Interface:** `searchLocalLibrary(items, { filter, query })` over titles and note/document Markdown, returning the existing `LibraryItem` shape with counts such as `25 cards · 2 quizzes · 1 note`. Items show Available on this device; hosted items never appear here.

- [x] **Write failing tests:** filters (All, Notes, Documents, Flashcards, Quizzes), case/diacritic-insensitive text match, relationship counts, deleted items excluded, empty states.
- [x] **Implement** from the local stores with bounded work for a large Library (no full-text index unless measurement shows a need).
- [x] **Verify:** browser search offline; keyboard and responsive checks.

  Status: done at `/desk/library`. Search covers titles and the first 50,000 characters of each note (a documented shortcut). [Evidence](../../verification/2026-11-13-local-library.md). Open: the shared navigation items still link to the cloud Library; cold offline open and the keyboard/mobile pass remain for O3.10.

## Task O3.6 — Local activity ledger

**Files:** create `features/desk/storage/localActivity.ts`, `tests/local-activity.test.mjs`.

**Interface:** a read model over review events and attempts: `listActivity({ since })` and per-day counts, de-duplicated by idempotency key. This task adds no Progress UI; O6 consumes it.

- [x] **Write failing tests, implement, and verify** that retries and imports never double-count, and that deleting or editing an artifact keeps its recorded activity.

  Status: done. Built only from event and attempt records, so edits cannot change history; a retry key counts once per kind. [Evidence](../../verification/2026-11-13-local-activity.md); delete cases, time-zone/DST boundaries and large histories remain open.

## Task O3.7 — Local conversion qualification spike (stop/go gate)

**Needs decision 1.** **Files:** `package.json` and the lockfile (dependency, with approval), a conversion worker module, fixtures under `tests/fixtures/import/`, `docs/verification/…-local-import-spike.md`.

- [x] **Qualify:** pin `@firecrawl/anydoc-wasm@0.2.4`; build a representative text PDF, DOCX and PPTX (and corrupt, encrypted, scanned, 10 MiB cases); convert in a Web Worker inside the real Next build; record time, peak memory, UI responsiveness, heading/list/table fidelity, and error codes. Confirm the `.wasm` and worker are in the offline manifest and load with the network off.
- [x] **Decide:** go, a narrowed format list, or no-go. A no-go leaves hosted import intact and keeps manual study and Markdown/text import (native file APIs) available. Never route a failed local conversion to the cloud silently.

  Status: **GO (narrowed)**. Dependency installed with your approval. Kept: `features/desk/import/{convertWorker,localConverter,importErrors}.ts`, `tests/fixtures/import/`, a manifest fix (worker and lazy chunks) with tests. Removed: the harness page and its shell route. [Record](../../verification/2026-11-13-local-import-spike.md). O3.8 must handle: converted text longer than the 500,000-character note limit, memory growth and out-of-memory as retryable, and keep the supported list to PDF, DOCX and PPTX plus Markdown/text.

## Task O3.8 — Local import pipeline and Markdown review

**Files:** create the import controller and worker adapter; modify `UploadMaterialPreview.tsx` and `NoteWorkspaceController.tsx`; extend `localStudy.ts` (`originals`); create `tests/local-import.test.mjs`.

**Interface:** import validates with `uploadRules` (10 MiB local limit), stores the original, creates the workspace immediately, converts in the worker with cancel, then saves Markdown through the note store. States Uploading, Converting, Ready, Needs attention, Needs OCR. Idempotent by a per-import key; retry reuses the stored original.

- [x] **Write failing tests:** validation per file type/size; state machine incl. cancel and failure keeping the original; a retried key creates one workspace; the original Blob is never modified.
- [x] **Implement** and wire the existing review/edit UI to the local store; "Download original" comes from the local Blob.
- [x] **Verify:** browser, offline: import PDF/DOCX/PPTX fixtures, edit Markdown, reload; cancel mid-conversion; corrupt/encrypted/scanned files show specific guidance; a tab close during conversion leaves a retryable workspace.

  Status: done. Over-long converted text is rejected (not truncated) per your decision. [Evidence](../../verification/2026-11-13-local-import.md); offline production import, quota failure, closed-tab interruption and the keyboard/mobile pass remain for O3.10.

## Task O3.9 — Explicit template drafts

**Needs decision 3.** **Files:** create `features/desk/templates/` (pure parsers), `tests/template-drafts.test.mjs`; modify the note and flashcard UIs to add an explicit action.

- [x] **Write failing tests:** parse `Term :: Definition` lines and two-column tables; ambiguous or malformed lines are skipped and reported, never invented; cloze from a user selection; output is always an editable draft that the learner accepts.
- [x] **Implement and verify** that nothing runs on upload or edit, drafts never overwrite cards, and acceptance saves through O3.2.

  Status: done with the syntax you approved. Drafts are always a new set. [Evidence](../../verification/2026-11-13-template-drafts.md); large notes, keyboard/touch/mobile and the offline production run remain for O3.10.

## Task O3.10 — Integrate and verify the complete local study path

**Files:** `docs/verification/2026-11-13-local-study.md`; `tasks/todo.md` entries after evidence exists.

- [x] Run all O3 tests, the existing hosted suites, `tsc` and lint on touched code; build in an isolated copy.
- [x] In a production-like install with the network off: cold start, import a fixture, edit it, make cards from it manually, review, make and attempt a quiz, write a summary, search for each, restart, export a note. Confirm no cloud request.
- [x] Re-check schema upgrade, quota failure on each new store, two-tab revisions, keyboard/touch/focus/reduced motion, and that the offline manifest lists every new asset.
- [x] Record environment, fixture sizes, results and pending gates. Mark only verified items. Leave changes uncommitted. Return to the roadmap for O2/O4/O5.

  Status: done with listed gaps. [Evidence](../../verification/2026-11-13-local-study.md). The double mount after in-shell navigation (`app/template.tsx`) and the routed Library link were fixed and re-verified. Open: the shared header Back button still reloads inside the shell, pre-existing 16 px quiz-editor radios, and everything that needs a real device, other browsers or a screen reader.

## Coverage and handoff

O3.1 to O3.4 and O3.6 cover local manual study and activity; O3.5 covers local search; O3.7 and O3.8 cover local import; O3.9 covers explicit rules-based drafts; O3.10 integrates the journey. All eight Review focus items have an owning task. After O3.10, O5 (portable packages) can reuse these stores; O2 and O4 remain gated by the physical reference phone.
