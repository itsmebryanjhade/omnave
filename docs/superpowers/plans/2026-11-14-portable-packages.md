# Portable Study Packages and Cloud-Assisted Drafts Implementation Plan (O5)

> **For agentic workers:** REQUIRED: follow `incremental-implementation` and `test-driven-development`; add `security-and-hardening` (every package is untrusted input), `api-and-interface-design` (package format, server routes), and `frontend-ui-engineering` for UI tasks. Do not install dependencies, commit, deploy, or apply hosted SQL without the user's authorization. Nothing below is implemented yet.

**Goal:** A learner can select study material in their local Library, export it as one file, move it to another device by any means they like (AirDrop, USB, a drive, email), import it there, and study it offline after a restart, with no model, no account and no network. Later, an explicit online alternative carries the same file through their account, and an explicit cloud AI option produces drafts that land in the same local review-and-save flow.

**Structure of this plan.** O5 has three parts with different readiness:

| Part | What | Readiness |
| --- | --- | --- |
| **O5-A** | Portable package: export, validate, preview, import, conflict handling | Fully detailed below; needs no network, no hosted change and no new dependency. Start here. |
| **O5-B** | Selected-material transfer through the learner's account | Gated outline; needs hosted storage, SQL you apply, and O5-A verified first. |
| **O5-C** | Cloud AI drafts through the local draft, accept and save flow | Gated outline; needs product decisions and server work; gets its own detailed plan after O5-A. |

**Spec and context:** [Study Desk specification](../specs/2026-10-21-omnave-study-desk-design.md) §7, §10, §10.4; [platform appendix](../specs/2026-11-13-offline-platform-requirements.md) §4 and §6 (laptop-to-phone path); [roadmap O5](../../../tasks/plan.md); [O3 plan](2026-11-13-local-manual-study-and-import.md) and [its verification](../../verification/2026-11-13-local-study.md); the single-note backup in `features/desk/storage/noteBackup.ts`, whose rules this extends.

## Decisions needed from you

1. **File container (blocks O5.1).** Proposed: a **ZIP-format file** named `*.omnave` holding `manifest.json`, one JSON file per record group, and original documents as separate entries. It needs no dependency (the browser's built-in `CompressionStream` handles compression; the small ZIP reader and writer would be our own, with strict limits) and keeps the 10 MiB originals unencoded. The alternative is **one JSON file with originals base64-encoded**: simpler code, about 33% larger, and the whole file must be parsed in memory. I recommend the ZIP.
2. **Study history in an export (blocks O5.2).** Proposed: a checkbox, **on by default**, "Include my study history" (flashcard ratings and quiz attempts for the selected items, so progress continues on the other device). History is merged by its retry keys, so importing the same file twice never double-counts.
3. **Size limits (blocks O5.1).** Proposed starting limits: **100 MiB per package, 100 workspaces per export, 5,000 records, 200 original documents.** These are provisional until tested on a physical phone (O2/O4); the importer enforces them and says which limit was hit.
4. **Sending the file.** Proposed: a normal download everywhere, plus the Web Share sheet where the browser supports sharing files (useful on phones). Decide whether to include the share option now or later.
5. **Encryption.** The file is **not encrypted** and may hold documents and notes. Proposed: say so plainly at export and leave an optional passphrase (WebCrypto) for later. Say if you want it in O5-A instead.
6. **O5-B and O5-C timing.** Proposed: finish and verify O5-A (including on a phone, when one is available) before detailing O5-B or O5-C. For O5-C I will need your answers on credit pricing and providers (see its section).

## Global constraints (O5-A)

- **Local only.** Export and import make no network request, need no sign-in, and use no AI. Nothing leaves the device except a file the learner chooses to save or share.
- **Untrusted input.** The importer treats every package as hostile: size and entry limits before reading, a decompression-ratio limit, unique entry names, exact schema, every ID a valid UUID, every string at the same limits the editors enforce (reuse `parseNoteBackup`, `normalizeFlashcardSet`, `normalizeQuiz`, `normalizeSummaryInput`, `validateLocalImport`), referential integrity (a set must point at a workspace in the package), and a SHA-256 for every original. A package from a newer schema version is refused with a message, not guessed at.
- **Validate everything, then write.** Nothing is stored until the whole package passes. Writing is one IndexedDB transaction per workspace (all of its records and its original, or none), so a quota failure or closed tab leaves earlier workspaces complete and the interrupted one absent. The Library lists an item only after its transaction commits; a half-copied file is never shown as available.
- **Idempotent and non-destructive.** Importing the same package again changes nothing. A record with the same ID and different content is **never overwritten**: the incoming version becomes a labelled copy with fresh IDs (and internal references remapped), exactly as the single-note restore does. The decision never rests on timestamps.
- **Stable IDs and provenance.** IDs, revisions and retry keys travel unchanged. The manifest records the exporting library's ID and the export time.
- **Originals stay immutable.** An imported original is verified against its hash and size and stored as a new immutable record; an existing original is never rewritten.
- **Memory-conscious.** Read the file with `Blob.slice`: the central directory first, then one entry at a time, so a 100 MiB package never has to sit in memory whole.
- **No new dependency.** No hosted SQL in O5-A. Hosted flashcards, quizzes and uploads are untouched. Preserve visual identity, 44 px targets, focus rings and reduced motion.
- **No automatic commits.** Record each verified task in `tasks/todo.md`; a hosted equivalent never counts as completion.

## Review focus

1. Truncated, corrupt, wrong-extension, oversized and zip-bomb files: nothing stored, a specific message, the page stays responsive: O5.1, O5.3.
2. The same package imported twice, or two packages with overlapping items: no duplicates, no double-counted history: O5.3, O5.4.
3. A local edit and an imported edit of the same item: both kept, nothing overwritten: O5.3, O5.4.
4. Storage full, a closed tab, or a crash in the middle of an import: complete workspaces or none, never a partial one: O5.4.
5. History: dedupe by retry key, no activity for conflict copies, nothing for items not selected: O5.2, O5.3.
6. An original whose bytes do not match its hash, or an asset the manifest does not list: rejected: O5.1, O5.3.
7. A package from a newer version, or with unknown fields: refused or stripped, never trusted: O5.3.
8. The exported file reflects the last *committed* data, not unsaved editor text: O5.2.
9. Hosted modes and the local Library unaffected: every task.

## File responsibilities (O5-A)

| Boundary | Existing code to reuse | Scoped additions or changes |
| --- | --- | --- |
| Container | Browser `CompressionStream`/`DecompressionStream`, `crypto.subtle` | `features/desk/portable/zip.ts` (writer and lazy reader with limits) |
| Package model | The O1.6 and O3 validators; `studyModel` revision rules | `portable/packageModel.ts` (manifest, record shapes, validation), `portable/importPlan.ts` (pure conflict and dedupe planning) |
| Export | Local stores in `localStudy.ts` / `localNotes.ts` | `portable/exportPackage.ts` (one read transaction, committed data only) |
| Import commit | `localDb.transaction`, `createLocalImports` pattern | `portable/importPackage.ts` (per-workspace atomic write, progress, cancel) |
| UI | `LocalLibraryView`, `NoteBackupControls` | Library selection and export, Import dialog with preview, result and error states |

## Task O5.1 — Package container and manifest

**Files:** create `features/desk/portable/zip.ts`, `portable/packageModel.ts` (manifest types and limits), `tests/portable-zip.test.mjs`.

**Interfaces:** `writePackage(entries: Array<{ name: string; data: Blob | Uint8Array }>): Promise<Blob>`; `openPackage(file: Blob, limits): Promise<PackageReader>` with `names()`, `size(name)`, `read(name): Promise<Uint8Array>`. Manifest (`manifest.json`): `{ format: 'omnave-package', schemaVersion: 1, createdAt, originLibraryId, includesHistory, counts, entries: [{ name, size, sha256 }] }`.

- [x] **Write failing tests:** round trip of text and binary entries; deflate and stored entries; every entry's SHA-256 verified on read; truncated file, bad central directory, duplicate names, names with `..` or absolute paths, ZIP64 markers, entry count over the limit, declared versus actual size mismatch, a decompression ratio over the limit, total size over the limit, an entry not listed in the manifest, a manifest entry missing from the file; each rejected before any record is parsed.
- [x] **Implement** the writer and the lazy reader on `Blob.slice`; hashing via `crypto.subtle`.
- [x] **Verify:** tests pass in Node (which has the same stream APIs); a real browser round trip of a 50 MiB package stays responsive and under a stated memory use.

  Status: done with the defaults you approved (ZIP container, 100 MiB, 100 workspaces, 5,000 records, 200 originals). The expansion-ratio limit is 1,000:1, not tighter, so a learner's own repetitive notes still import. [Evidence](../../verification/2026-11-14-portable-container.md); phone timings, Safari/Firefox and other tools' archives remain open.

## Task O5.2 — Export selected workspaces

**Files:** create `portable/exportPackage.ts`, `tests/portable-export.test.mjs`; extend the local stores with one read-only `exportWorkspaces(ids, { includeHistory })` transaction.

**Interface:** produces the entries: `records/workspaces.json`, `records/notes.json`, `records/flashcards.json`, `records/quizzes.json`, `records/summaries.json`, optional `records/history.json`, and `originals/<id>` for each imported document, plus `manifest.json`. Only what belongs to the selected workspaces is read; history only when asked.

- [x] **Write failing tests (fake store data):** selecting one workspace exports only its records and original; unselected workspaces and their history are absent; a summary keeps its note link; history is included only on request and only for the selected sets and quizzes; the output validates under O5.1's limits including a note at the maximum size; the manifest counts match.
- [x] **Implement** the single consistent read, so an export never mixes two revisions of one item.
- [x] **Verify:** export from a real Library, open the file with a standard unzip tool to confirm it is a valid ZIP, and check the exported note text equals the last saved text.

  Status: done. Documents still converting or needing attention are skipped and reported; `records` in the manifest counts notes, sets, quizzes and summaries (history is not counted). [Evidence](../../verification/2026-11-14-portable-export.md); the export UI is O5.5.

## Task O5.3 — Import validation, preview and planning (pure)

**Files:** create `portable/importPlan.ts`, extend `portable/packageModel.ts` with `parsePackage(reader): Promise<ValidatedPackage>`, `tests/portable-import.test.mjs`.

**Interface:** `parsePackage` returns validated workspaces with their artifacts, originals (verified), and history; `planImport(local, incoming, newId): ImportPlan` lists for each workspace `created | unchanged | conflict-copy` (with the remapped IDs), the history records to add (deduped by retry key; none for conflict copies), and a human summary for the preview.

- [x] **Write failing tests:** every case in the Review focus: schema versions, unknown fields stripped, bad IDs, limit violations at the same values the editors use, dangling references, a set whose workspace is absent, an original with a wrong hash; identical re-import is all `unchanged`; a differing same-ID item becomes a labelled copy with fresh workspace, note, set, quiz and summary IDs and correct internal references; a source-ID collision under a different workspace; history deduped by key; the plan is deterministic for a given input and ID generator.
- [x] **Implement** `parsePackage` on top of the existing validators (do not copy their rules) and `planImport` as a pure function.
- [x] **Verify:** a crafted hostile package set (generated by a script kept in `tests/fixtures/portable/`) is rejected with specific messages and no write.

  Status: done. `parsePackage` is in `portable/parsePackage.ts` (not `packageModel.ts`); `planImport` takes a fourth argument, `now`, for copies. [Evidence](../../verification/2026-11-14-portable-import-plan.md).

## Task O5.4 — Import commit

**Files:** create `portable/importPackage.ts`, extend `localStudy.ts`, create `tests/portable-commit.test.mjs` (pure parts) with browser verification.

**Interface:** `importPackage(plan, { onProgress, signal })` writes each workspace in one transaction (workspace row, note, sets, quizzes, summaries, original, history) and reports `{ imported, unchanged, copies, failed }`; a cancel or error stops before the next workspace and reports exactly what was and was not stored.

- [x] **Write failing tests (pure):** the write set derived from a plan is complete and ordered; a plan with `unchanged` items writes nothing for them; cancel between workspaces leaves earlier ones complete.
- [x] **Implement** the transaction per workspace using the existing `localDb` helpers; re-check, inside the transaction, that nothing with the same ID appeared since the plan was made (a second tab); on mismatch, re-plan that workspace as a copy.
- [x] **Verify in a browser:** import a package, re-import it (unchanged), import after a local edit (copy kept, original item intact), force `QuotaExceededError` mid-way (earlier workspaces complete, the failing one absent, nothing half-written), close the tab mid-import and reopen (consistent).

  Status: done. `importPackage(incoming, plan, store, options)` also takes the parsed package so it can re-plan a workspace whose IDs were taken after the preview. [Evidence](../../verification/2026-11-14-portable-import-commit.md).

## Task O5.5 — Export and import UI

**Files:** create `features/desk/components/PortableExportControls.tsx` and `PortableImportDialog.tsx`; modify `LocalLibraryView.tsx` (selection mode) and, per decision 4, the share action.

- [x] **Write failing tests:** selection state and the export button's count; the preview text for each outcome (new, unchanged, copy) and for each refusal reason; nothing is written before the learner confirms; the unencrypted-file notice is shown at export.
- [x] **Implement** the Library selection checkboxes (keyboard accessible, 44 px), "Export selected" with the history checkbox, a clear file name, and the import flow: choose file, validating state, preview, confirm, progress with cancel, result summary, and specific errors that keep the learner's data unchanged.
- [x] **Verify:** keyboard, mobile layout and reduced motion; the Library lists imported items only after commit.

  Status: done. The import panel is `PortableImportPanel.tsx` (the plan said `PortableImportDialog.tsx`): an inline panel instead of a modal. Share is offered only where the browser can share files. [Evidence](../../verification/2026-11-14-portable-ui.md).

## Task O5.6 — Verify laptop to phone to offline review

**Files:** `docs/verification/2026-11-14-portable-packages.md`; `tasks/todo.md` entries after evidence exists.

- [x] Run all O5 tests, the existing suites, `tsc` and lint; build in an isolated copy.
- [x] With two separate browser profiles standing in for laptop and phone (and a real phone when available): export a Library containing a note, a converted document, a flashcard set with history, a quiz with an attempt and a summary from profile A; move the file; in profile B, production install, server stopped, import it; restart the browser; review cards, take the quiz, read the summary, search the Library; confirm no network request and no cloud call.
- [x] Interruptions and conflicts: truncate the file mid-copy (nothing imported, clear message), import twice, edit on both sides and import (both versions kept), quota failure, a package from a future schema version, a 100 MiB package on the slowest machine available.
- [x] Record environment, file sizes, timings, memory observations and every gate not covered (physical phones, Safari/iOS, screen readers). Mark only verified items. Leave changes uncommitted.

  Status: done on desktop Edge with two profiles. [Evidence](../../verification/2026-11-14-portable-packages.md). Physical phones remain a separate gate.

## O5-B (detailed in a separate plan; waiting for your decisions) — Selected-material transfer through the account

**Detailed plan:** [account transfer](2026-11-14-account-transfer.md). The text below is the original outline.

**Starts only after** O5-A is verified and you approve the hosted design. Idea: the same package file is uploaded, on request, to a private storage area owned by the signed-in account, listed on the other device, downloaded to a temporary store, hash-verified, and then handed to the O5-A importer. The downloaded bytes are not "available offline" until the import commits.

Open items needing your decisions then: where files live (a private Supabase Storage bucket is the natural fit); how long they are kept and who can delete them (proposed: expiry of 30 days plus delete-now); size limits; whether the file is encrypted before upload; the exact retention wording shown to the learner; and the hosted migration, which I would write as additive SQL with row-level security for you to review and apply. Routes would be authenticated and owner-checked, never reachable by `?storage=local`.

## O5-C (detailed in a separate plan; decisions made, awaiting your review) — Cloud AI drafts through the local flow

**Detailed plan:** [cloud drafts](2026-11-14-cloud-drafts.md). The text below is the original outline.

**Starts only after** O5-A is verified and the decisions below are made; it then gets its own detailed plan. Existing server pieces I found and would reuse: `reserve_usage` and `settle_usage` with the `usage_ledger` and `plan_entitlements` tables (reservation and refund today for page and generation allowances), `ai_generation_runs`, and `lib/ai-engine.ts` with `services/ai/orchestrator.ts`. Today they generate whole study kits from uploads (`app/api/process-material`); there is no selected-source, quoted, draft-returning path, which is what O5-C would add.

Shape of the flow: choose a note or section and a task (flashcards first) and a count; the app shows **where it runs (cloud), what text will be sent, and an exact credit quote**; the learner confirms; the server reserves credits for that confirmed request under an idempotency key and returns drafts in batches of ten; completed batches are saved on the device as they arrive; the learner edits and accepts them in the draft list (reusing the O3.9 panel) and they become a flashcard set; completed work is settled, unused credits are refunded; cancel and failure keep finished batches. A failed reservation blocks only the cloud request. It never starts after an offline failure, never uploads the Library, and never falls back silently.

Decisions needed then: what a credit is and the price of a flashcard, quiz and summary draft (the current allowances count generations and pages, not credits); which provider and model per task; the retention statement (provider and job logs must be checked before any claim); free-plan limits; whether source text is stored server-side at all (proposed: no, only job metadata); and the hosted migration for quote, job and batch records. Local work needed: a persisted draft store (a new database version, with an upgrade test) so finished batches survive a closed app.

## Coverage and handoff

O5.1 to O5.6 deliver the roadmap's laptop-export, phone-import, offline-review proof, with every Review-focus item owned by a task. O5-B and O5-C are deliberately not detailed yet: B needs hosted storage and your retention choices; C needs credit pricing and provider decisions, which change the design. After O5.6, O6 (opt-in sync and real Progress) can reuse the package record model and the retry-key rules; O2 and O4 still wait for a physical reference phone.
