# Omnave Study Desk Implementation Roadmap

**Latest completed workflow check:** [Save and transfer safely](../docs/superpowers/plans/2026-11-17-save-and-transfer-safely.md), ST1–ST3 ([evidence](../docs/verification/2026-11-17-save-and-transfer.md)). Native v2 export/import preserves reviewed work, source history, originals and study history. Repeat imports avoid duplicates; conflicts preserve newer receiver edits. Main Library file import passed. The user chose file transfer only; hosted O5B.7 remains pending. Next are live AI quality, deployed recovery, cold-offline and physical/browser release qualification. Optional local AI stays deferred.

**Latest completed slice:** [Regenerate selected content](../docs/superpowers/plans/2026-11-17-selected-regeneration.md), G1–G5 ([evidence](../docs/verification/2026-11-17-selected-regeneration.md)). Saved local artifacts support explicit selection/cost confirmation, editable replacement drafts and atomic apply with revision checks. Unselected content/history and original source records remain intact. Native v5 adds draft persistence; package v2 preserves replacement history while current readers accept v1. 780 tests passed, 1 existing skip; native/main UI checks, TypeScript/lint/build passed. Live/device gates remain open.

**Review and apply changes:** Already delivered within G2/G4/G5 of that slice. Learners can compare the previous selected content, edit and save proposed replacements, then explicitly apply them. Unsaved draft edits disable Apply; stale revisions preserve the current material and saved draft. Applied receipts prevent duplicate writes. This named milestone was reconciled against the implementation on 2026-11-17; it needs no second implementation.

**Previously completed:** [Track multiple source revisions](../docs/superpowers/plans/2026-11-17-multiple-source-revisions.md), R1–R4 ([evidence](../docs/verification/2026-11-17-multiple-source-revisions.md)). Per-item source revisions, snapshots and live change notices remain available. Saved content is never regenerated automatically.

**Previous completed slice:** [Choose generation sources](../docs/superpowers/plans/2026-11-17-generation-source-selection.md), S1–S5 ([evidence](../docs/verification/2026-11-17-generation-source-selection.md)). Existing cloud flashcard/quiz/summary flows support explicit source/excerpt selection with saved revisions and unchanged credit limits. Live provider and release gates remain open.

**Previous slice (2026-11-17):** [Multiple source attachments](../docs/superpowers/plans/2026-11-17-workspace-source-attachments.md), A1–A4 completed ([evidence](../docs/verification/2026-11-17-workspace-sources.md)). Optional local AI is deferred beyond the first release. Preserve the completed W implementation and its outstanding release gates below.

**Active workspace follow-up (2026-11-16):** [Workspace generation and recovery](../docs/superpowers/plans/2026-11-16-workspace-generation.md): W1–W4 are implemented and local/browser/build checks pass ([evidence](../docs/verification/2026-11-16-workspace-generation.md)). W5 still needs live quiz/summary quality, fresh production cold-offline review, deployed timeout/credit cleanup and device checks. Payment checkout remains Coming soon. This extends the implemented Desk rather than restarting O1/O3.

**Revised:** 2026-11-13
**Purpose:** Reconcile the implemented hosted Desk with the confirmed local-storage, optional-local-AI, optional-cloud-AI, and laptop-to-phone study direction before further product implementation.
**Product authority:** [Study Desk specification](../docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md).
**Platform appendix:** [Offline platform/device requirements](../docs/superpowers/specs/2026-11-13-offline-platform-requirements.md).
**Execution tracking:** [tasks/todo.md](todo.md). Keep completion here qualitative; the checklist owns task completion.
**Next executable work:** Finish the outstanding release checks in [workspace generation](../docs/superpowers/plans/2026-11-16-workspace-generation.md) and [save/transfer verification](../docs/verification/2026-11-17-save-and-transfer.md). Preserve completed O1/O3/O5 work; do not restart it.

## At a glance — where we are now

**Current position:** O1, O3, O5-A (portable packages), O5-C (cloud flashcard drafts), and the attachment/source-selection/revision/selected-regeneration workflow are implemented. File transfer passed its latest native and Library checks. O5-B is built but its live account-transfer check (O5B.7) is deferred by the user. Live quiz/summary/replacement quality, deployed recovery and browser/device qualification remain open. Optional local AI is deferred beyond the first release; O2/O4 are not established by hosted conversion or file-transfer checks.

The existing cloud Desk, manual notes, flashcards/review, quizzes, Library, and hosted AnyDoc conversion remain our implemented foundation. We are extending that work for local storage and offline use. Hosted AnyDoc release checks are still open; the offline transformation is not finished.

| Phase | Status | What the user gets |
| --- | --- | --- |
| Existing hosted foundation | Implemented; release checks remain | Account-based notes, cards, quizzes, Library, and document conversion |
| **O1 — Local notes and offline startup** | **In progress: 2 of 7 tasks complete** | Local notes that can eventually open without internet or cloud sign-in, with safe note backup/restore |
| O2 — Device/model feasibility | Planned | Measured phone requirements and a proven first local-AI/Android approach |
| O3 — Complete local manual study | Complete (see todo) | Local AnyDoc conversion, originals, cards/review, quizzes, summaries, and Library search |
| O4 — Android and optional local AI | Planned | Installed Android app, native storage, optional model download, and qualified local flashcard generation |
| O5 — Transfer and optional cloud AI | Planned | Laptop-to-phone material transfer; requested cloud generation saved for offline review |
| O6 — Optional sync and local Progress | Planned | Opt-in backup/sync, safe conflict handling, and Progress based on real local study |
| O7 — Qualification and release | Planned | Device, quality, accessibility, performance, offline/update, and release checks |

The **2 of 7** count applies only to O1's tasks. It is not an overall completion percentage; later phases contain different amounts of work.

### Finished inside O1

- [x] **O1.1 — Local note storage:** persistent notes, stable local identity, safe revision checks, and failure protection.
- [x] **O1.2 — Main-Desk integration:** On this device / Cloud Library selection, editable local notes, autosave, correct recent titles, and reopening after reload. Latest recorded verification: 190 automated tests passed, plus the signed-in main-browser flow.

### Still remaining inside O1

- [x] **O1.3 — Local notes no longer require cloud sign-in.** Cloud-account access stays protected; no-session browser check passed ([evidence](../docs/verification/2026-11-13-local-auth-boundary.md)); signed-in/expired-session cases remain for O1.7.
- [x] **O1.4 — Offline app entry and navigation.** Newly created local note links must open without depending on server-rendered pages.
- [x] **O1.5 — Complete offline assets and safe updates.** Save the required app files and report when offline preparation actually succeeds.
- [x] **O1.6 — Note export and restore.** Back up a note and restore it without overwriting conflicting work.
- [x] **O1.7 — Verify the complete offline journey.** Cold-open with networking disabled; check editing, reopening, backup/restore, and failure recovery.

**What works today:** local note create/edit/save/reopen in the main Desk after sign-in, alongside the existing cloud tools. **Still unverified or unbuilt:** signed-out local use, cold-offline startup, complete local import/study tools, local AI, Android packaging, and cross-device transfer. Keep [the execution checklist](todo.md) as the detailed completion record.

## What changed and what remains reusable

- The target working Library is local, rather than a hosted database with an offline cache. Ordinary study needs neither a downloaded model nor a valid cloud login.
- AnyDoc conversion and editing/review logic do not use an LLM. Qualify browser/WASM conversion separately from the existing Node package.
- Requested generation can use a qualified local model, explicit rules where suitable, or explicitly selected cloud AI. Only cloud AI participates in cloud-credit settlement; never fall back to cloud silently.
- Generated cards, quizzes, summaries, keys, and required assets must be saved locally before offline review is promised. A receiving phone needs the material, not the laptop's generating model.
- Cloud AI, selected-material transfer, and optional whole-Library backup/sync are separate permissions. Export/import proves portability before automatic synchronization is built.
- Reuse the existing navigation, editors, pure flashcard/quiz models, validation, hosted APIs/RLS, and Library presentation. Preserve completed work and existing hosted data. Do not backfill legacy/test accounts.
- Current device/memory/storage figures are qualification targets, not verified public minimums. Physical model accuracy/latency/thermal tests remain pending.
- No automatic commits, unprompted dependency installs, hosted SQL execution, deployment, or product-code work is included in this documentation revision.

## Recorded starting point

| Existing area | Evidence available | Meaning for the revised work |
| --- | --- | --- |
| Desk navigation and manual notes | Prior foundation plan and user-confirmed hosted create/edit/autosave | Reuse UI/domain behavior; offline creation/startup is still pending |
| Manual flashcards and review | Prior slice plan, persistence/review code, and user confirmation | Reuse editor/review/scoring; replace storage path in a local slice |
| Manual quizzes and attempts | Frontend/backend plans, saved editing flow, and user confirmation | Reuse question types/attempt logic; local durable attempts remain pending |
| Unified Library/search | Prior frontend/backend plans and user confirmation | Reuse normalized presentation; add local search/availability rather than claiming hosted search works offline |
| AnyDoc hosted upload | Recorded stages 1–5a completed; stage 5b remains unchecked | Keep the integration and its exact open release checks below; a WASM/on-device path is separate |
| Optional local AI, native Android, full offline Desk, portable packages | No completed implementation/physical benchmark in the current record | All remain unchecked; neither PWA registration nor local draft caching counts as completion |

These are recorded statuses, not fresh test results. Do not reset historical checkboxes or present past successful tests as verification of a new offline path.

## Ordered delivery phases

Each implementation task must have a focused behavior test, a small code boundary, an integration check in the main Desk, and a recorded handoff. Use native execution when implementation is requested; do not delegate or commit without the user's instruction. Later phase descriptions below are the full roadmap, not authorization to skip their detailed slice planning.

### H — Preserve and reconcile the hosted baseline

**Dependency:** None. **Boundaries:** Current `features/desk/server/`, `features/library/`, and historical slice plans.

- Preserve the hosted features and exact open AnyDoc release checks. Complete relevant hosted checks when releasing that path; a Vercel result cannot certify local import.
- Keep cloud endpoints authenticated/RLS-protected while adding local alternatives. No mass migration, cleanup, or whole-app static export.
- **Pass:** Historical work is reachable/readable, documented assumptions are consistent, and offline work is not mislabeled complete.

### O1 — Durable local notes and cold offline startup

**Dependency:** Reconciled specification. **Detailed tasks:** [Offline Notes and Startup](../docs/superpowers/plans/2026-11-13-offline-notes-and-startup.md).

**Current status:** O1.1's native local-note store and O1.2's main-Desk editor integration are verified. The [main-browser check](../docs/verification/2026-11-13-local-note-editor.md) passed creation, rename/edit, save, full reload, recent-title reopening, and local/cloud switching; 190 automated tests pass. O1.3's local/cloud auth separation is verified without a session ([evidence](../docs/verification/2026-11-13-local-auth-boundary.md)). O1.4/O1.5's offline shell and cold offline startup are verified in a production-like build ([evidence](../docs/verification/2026-11-13-offline-shell.md)). Next is O1.6 (notes export/restore).

- Add a versioned local notes store with atomic revision checks, main-Desk storage selection, safe local profile behavior, and notes-only export/restore.
- Prepare a public, data-free client shell and its full asset set; cold-open runtime-created local workspace IDs without RSC/API/auth dependencies.
- **Pass:** In a prepared/installed production-like build, disable networking, create/rename/edit a note, close/reopen, export/restore, and preserve work after quota/conflict failures. No cloud request or login is needed for that path.

### O2 — Early feasibility checks before broad integration

**Dependency:** Current source contracts; model experiments need the physical reference phone, not completion of all later phases.

- Use one runtime to compare two compact existing instruction models on the same short-source/ten-card fixtures. Record the exact model/build, source support/ambiguity, latency, memory, and repeated-run heat/cancellation. Do not fine-tune or download a model catalog.
- Separately prove a shared client entry can be bundled for Android without exporting the entire Next server app. Pin runtime/model/package choices only after measured compatibility and distribution review.
- **Pass:** A measured go/no-go identifies one viable first local task and runtime, or records a narrowed scope. Failure preserves the no-model offline-study/cloud-option path; it does not authorize a silent fallback.
- **Next detail:** Write the bounded benchmark/packaging slice plan using the actual selected runtime and available device before downloading assets or scaffolding Android.

### O3 — Local import and complete local manual study

**Dependency:** O1. **Detailed tasks:** [Local Manual Study and Import](../docs/superpowers/plans/2026-11-13-local-manual-study-and-import.md) (written, not started; three decisions listed there need your answer first). **Boundaries:** AnyDoc worker/import UI, Desk storage contracts, current flashcard/quiz models, Library, and activity records.

- Qualify local WASM conversion on PDF/DOCX/PPTX fixtures up to 10 MiB; preserve originals, diagnostics, assets, and cancellation. Expand formats/limits only after testing.
- In separate small tasks, persist manual card sets/review events, manual quizzes/attempts, and manual summaries locally. Reuse pure question/scoring logic and add local Library title/source search.
- Add only explicit, tested template operations such as term/definition or selected-cloze drafts. Do not build a universal rules-based document generator.
- **Pass:** Fresh local material is editable, searchable, playable, and recoverable offline after restart; imported originals and prior accepted work remain intact. No AI or credit request occurs.

### O4 — Android local storage and first local generation task

**Dependency:** O1/O3 plus the applicable O2 runtime/packaging gates.

- Bundle the shared client entry and core assets in an Android app; add a native SQLite/app-file implementation of the proven local contracts. Verify upgrades, offline first launch, and local profile isolation without a cloud session.
- Add one optional, verified model download and local generation adapter. Support bounded source snapshots, progress/cancel, completed-draft recovery, and model removal that leaves materials intact.
- Integrate local flashcard drafts into existing edit/accept/review behavior. Qualify quiz types and short summaries individually afterward; local Tutor/OCR/full-book/visual tasks remain separate.
- **Pass:** A qualified physical phone completes source → ten-card draft → accept → save → offline review with zero network/credits and no lost edits. A 4 GB reference phone retains ordinary study with no model installed.

### O5 — Portable material and optional cloud generation

**Dependency:** O3 for complete local records/assets. Local-model success is not required. **Detailed tasks:** [Portable Study Packages and Cloud-Assisted Drafts](../docs/superpowers/plans/2026-11-14-portable-packages.md) (written, not started; six decisions listed there need your answer first).

- Define and validate one versioned export/import package for selected workspaces: stable IDs, revisions, source snapshots, accepted artifacts/keys, activity needed for continuity, and required assets. Deduplicate retries; preserve conflicting revisions. Reuse O1 notes backup validation where it applies.
- Prove laptop export → phone import → offline review. Only then add selected-material account transfer/download as an explicit online alternative.
- Route confirmed cloud assistance through the same local draft/accept/save flow. Retain server auth and exact credit quotes/reservation/idempotency/partial settlement; document selected-source transmission and retention.
- **Pass:** A no-model phone studies complete generated material offline after restart, whether generated on the laptop or through cloud AI on the phone. Interrupted transfers are never labeled available offline; cloud AI does not synchronize the whole Library.

### O6 — Optional sync/backup and real local Progress

**Dependency:** O3/O5 stable IDs, revision and package semantics.

- Build selected-material sync, durable offline event queues only for opted-in content, and explicit conflict recovery; do not equate a local revision counter with a globally ordered server revision.
- Derive Progress from real local review/quiz activity. Deduplicate activity after transfer/sync so retries do not multiply scores, time, or streaks. Provide backup/export visibility across platforms.
- **Pass:** Reconnection uploads only opted-in work; conflicting edits remain recoverable; local/AI/manual study counts equally; sign-out/model removal does not destroy the local Library.

### O7 — Qualification and release

**Dependency:** Gates for each capability being shipped, rather than an all-features requirement.

- Qualify Android core/local-AI separately, Apple Home Screen PWA on iOS 17+ and current supported WebKit, and desktop browser/core versus qualified desktop local AI. Use the platform appendix's reference devices and provisional budgets.
- Exercise keyboard/touch/reduced motion, quota/persistence denial, update/asset-version behavior, schema upgrade/export recovery, corrupt/encrypted/scanned files, model downloads, permissions, and offline cold starts. Evaluate each advertised task/language.
- **Pass:** Focused tests, lint/typecheck, production builds, real-browser checks, relevant hosted preview checks, and physical device/model reports support every advertised capability. Store submission/deployment remain explicit later actions; no blanket claim that all online features work offline.

### U — UX shell redesign

**Dependency:** none on devices; touches shell, navigation and page chrome only. Can run beside O2/O4. Plan: [ux-shell-redesign.md](../docs/superpowers/plans/2026-11-15-ux-shell-redesign.md); direction approved 2026-11-15.

- Slices U1 to U5 (tokens, shell and navigation, page header slot, top bar tools, merged Home) first; workspace, Library/Progress/Profile, landing and onboarding follow after review.
- **Pass:** No new network requests or uncached assets, status pills show only real state, keyboard/44 px/reduced-motion checks pass at 375, 768 and 1280 px, tests updated with each slice.

## Checkpoints and current next action

1. Reconciliation and O1.1/O1.2's storage/editor implementation are recorded; preserve the hosted baseline and the remaining open gates.
2. Answer the decisions in the O5 plan, then start O5.1; O2's benchmark plan waits for a phone. Keep the current hosted path readable while local behavior is introduced.
3. Run O2 early when the required hardware/runtime is available; do not use an emulator to certify phone memory, GPU, heat, or generation speed.
4. Write each later phase's concrete frontend/persistence/integration tasks before executing it; retain the frontend-first vertical slice approach and main-Desk testing.

## Historical hosted AnyDoc plan and remaining release scope

The text below records the existing hosted slice. Its Node/Vercel/Supabase assumptions govern that path only, not O3's offline import. Its original completion evidence and open checklist remain preserved in `tasks/todo.md`.

### Recorded goal

Let a user upload a supported study document from the main Study Desk, keep the original file, convert it to editable Markdown on Omnave's Node server with AnyDoc, and let the user review/edit it before using it. Upload and conversion must not trigger an LLM call or spend AI credits.

## Product and technical decisions

- AnyDoc is a self-hosted library inside Omnave's server runtime, not a call to an AnyDoc API.
- Use the existing Desk `study_sources` model and private `study_materials` Storage bucket where possible; add only the missing upload permissions/schema behavior.
- Preserve the original upload. Conversion creates a Markdown draft that the user can review and edit; it never silently generates summaries, flashcards, or quizzes.
- Keep the existing PDF/AI processing flow separate. Do not route Desk conversion through `/api/process-material`.
- No hosted OCR or Firecrawl credentials in this slice. Scanned/image-only PDFs get a clear “OCR required/not supported yet” state.
- Support the formats in the Study Desk spec. Verify `.txt` and `.md` handling; if AnyDoc does not accept them, pass them through as plain text without the converter.
- Do not migrate legacy/test users' materials.
- Do not commit changes automatically.

## Ordered implementation slices

### 1. Compatibility spike — stop/go gate

Add the smallest pinned AnyDoc dependency change and a server-only smoke test. Verify the native binding on the project's supported Node version, including Linux x64 to match Vercel, and run the Next production build. The actual Vercel function-bundle check moves to the release gate, after the real conversion route exists; this checkout currently has no Vercel project link or CLI, and a package-only deployment would not exercise route tracing.

**Pass when:** the native binding converts a representative supported format on Node 24 Windows and Linux, and local tests/build succeed. If native loading or the build fails, stop and choose a compatible strategy before building the feature.

### 2. Main Desk upload/review experience (mock-backed)

Add upload/select-file, supported-format/size guidance, conversion status, retry, and Markdown review/edit states to the real `/desk` flow. Include accessible keyboard/focus behavior and responsive layout. Use mocked conversion responses until the server contract is ready.

**Pass when:** users can understand the flow and its pending/processing/ready/failed/OCR-required states on desktop and mobile; the Markdown is editable; no study aid is generated automatically.

### 3. Secure upload and persistence contract

Reuse the private Storage bucket and `study_sources` record. Add only an additive Supabase migration/RPC or narrowly scoped policy needed to create and update upload-source records. Enforce signed-in ownership, file size/type checks, and safe object paths; keep original files immutable. Add idempotency so retrying does not create duplicate workspaces/sources.

**Pass when:** an authenticated owner can create an upload source and another user cannot read, update, or attach to it; existing note creation/save behavior remains unchanged. Review the SQL locally first; provide the exact migration SQL for the user to apply to hosted Supabase, then verify the schema before hosted integration.

### 4. Conversion worker

Use the existing Inngest setup for asynchronous conversion. Read the stored original, call AnyDoc locally in the Node runtime, and persist Markdown plus status (`pending` → `processing` → `completed`/`failed`). Keep retries idempotent, cap input size/resource use, preserve useful errors, and map scanned PDFs to OCR-required. No LLM, hosted OCR, or AI-credit changes.

**Pass when:** repeated delivery/retry does not duplicate or corrupt output; original bytes remain unchanged; failure leaves the original available and gives the user a retryable, understandable state.

### 5. Wire, verify, and release gate

Connect the Desk UI to the upload and conversion contract. Verify editing/autosave through existing Desk behavior and ensure converted sources appear in the Desk/Library as designed. Run focused tests, lint, typecheck, production build, and manual local + Vercel preview checks.

**Pass when:** a user can upload → wait → review/edit Markdown → save, with failures recoverable and no automatic study-aid generation. Verify RLS/ownership, all supported formats, invalid/oversized/corrupt/encrypted inputs, scanned PDF messaging, and mobile/keyboard behavior. Confirm the actual AnyDoc route is traced and converts a representative office document and PDF in a Vercel preview before considering release.

## Risks and explicit out-of-scope items

- The main go/no-go risk is AnyDoc's native binary packaging/tracing and resource behavior on Vercel; source-level compatibility is not enough.
- Formats can vary in fidelity. Define a small fixture set and check headings, tables, and reading order before claiming support.
- OCR for scanned PDFs, hosted AnyDoc/Firecrawl conversion, LLM cleanup, automatic summaries/flashcards/quizzes, legacy data migration, and broader upload redesign are out of scope for this slice.

## Approval checkpoints

1. Approve the compatibility spike before dependency installation.
2. Review the Desk experience before connecting real uploads.
3. Review/apply the additive hosted Supabase SQL before hosted integration.
4. Approve the Vercel preview after format and security checks before release.
