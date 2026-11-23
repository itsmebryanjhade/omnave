# Omnave User-Controlled Study Desk Design

**Date:** 2026-10-21
**Revised:** 2026-11-13
**Status:** Product direction confirmed through the current conversation; revised execution details await implementation and verification.
**Scope:** Product architecture, local working Library, platform distribution, ingestion, optional local/cloud generation, portable study materials, and delivery sequence.

This remains the architectural source of truth. [Offline platform requirements](2026-11-13-offline-platform-requirements.md) supply provisional hardware targets and qualification criteria. [The implementation roadmap](../../../tasks/plan.md) and [checklist](../../../tasks/todo.md) distinguish completed hosted foundations from pending offline work. Earlier slice plans retain their history; this revision governs subsequent work.

## 1. Purpose

Omnave is evolving into a user-controlled study workspace with a local working Library. Learners can create, edit, organize, and study without a model or an active cloud login. AnyDoc handles supported document conversion, regular application logic handles editing/review, and optional local AI generates requested drafts on qualified devices. Cloud AI remains an explicit choice; its results can be saved and reviewed offline.

Android targets an installed app with native local persistence. Apple devices and laptops use the PWA first with local browser storage and optional backup/sync. A learner can generate on a laptop, transfer accepted materials to a phone, and review without the phone running the generating model. These are target capabilities, not claims that the existing hosted implementation already provides them.

The product promise is:

> You stay in control. Omnave removes the repetitive work.

Success means:

- A learner can begin with a note, file, flashcard set, or quiz.
- Reading, editing, organizing, conversion, and manual study do not consume AI credits.
- No AI content is generated automatically after creating or uploading content.
- Every AI operation identifies its source/version, settings, execution location, and confirmation. Cloud operations show an exact credit quote; local operations use zero cloud AI credits.
- A learner can save accepted generated material and required assets locally, disconnect, cold-reopen the app, and study without another model call.
- Local storage, AI location, and optional cloud sync are independent choices. No automatic local-to-cloud fallback or Library upload occurs.
- Existing hosted work remains accessible; legacy/test-account backfill is not required and no content is deleted to implement this redesign.
- The restored Omnave visual identity and navigation motion remain recognizable while the information architecture becomes clearer.

## 2. Product Principles

1. **User control first.** AI never overwrites, regenerates, or publishes user content without confirmation.
2. **Manual work is complete work.** A manual note, flashcard set, or quiz is not an incomplete AI input.
3. **AI is an accelerator.** Each AI action is optional, visible, and independently configurable. Local inference consumes zero cloud credits; confirmed cloud operations are separately quoted and charged.
4. **Sources remain inspectable.** Learners can always return to the note or document behind generated content.
5. **Study activity drives progress.** Progress reflects reviews, quiz attempts, time studied, and demonstrated recall—not content-generation volume.
6. **Originals are preserved.** Uploaded files remain immutable; learners edit a derived Markdown working copy.
7. **One familiar workspace.** Notes, documents, summaries, flashcards, quizzes, and Tutor share a consistent Desk context.
8. **Save locally first.** Local saving must work without cloud authentication. Backup/sync is separately opt-in and does not define whether the Library is usable.
9. **Offline study is independent of inference.** Saved materials, supported scoring, and review need no model. A downloaded model adds only the offline generation tasks that pass evaluation.
10. **Quality bounds generation.** Rules support known transformations; models propose drafts. Do not fill a requested quantity with unsupported or duplicate content. Validate tasks and languages before claiming support.

## 3. Main Information Architecture

The permanent application navigation is:

`Home · Desk · Library · Progress · Profile`

### 3.1 Home

Home helps the learner decide what to do next. Its primary action resumes the exact last material, tool, and position. Secondary content includes quick creation actions, recent workspaces, and a restrained streak/progress summary.

Home must not become a generic feature-card dashboard.

Home resumes locally available work while offline. Cloud availability, model availability, and local save health are separate states.

### 3.2 Desk

Desk is the active working environment. Selecting Desk reopens the learner's last active workspace. If none exists, it offers:

- New note
- Upload material
- Create flashcard set
- Create quiz
- Choose from Library

Each workspace provides these tool tabs:

`Source/Note · Summary · Flashcards · Quiz · Tutor`

The first label adapts to the active source. A manual note shows **Note**; an uploaded file shows **Source**.

Desktop uses a clear workspace tab bar. Mobile uses a compact, accessible tab row without replacing the application's bottom navigation.

### 3.3 Library

Library is the unified place to find and organize content. Initial filters are:

`All · Notes · Documents · Flashcards · Quizzes`

Search covers titles and indexed source text. Items expose their relationships, such as `25 cards · 2 quizzes · 1 note`. Folders and advanced collections are deliberately deferred until the core model is proven.

Search covers the current local Library without a network requirement. Hosted search remains useful for explicitly accessed cloud content. Items expose local-download availability separately from processing or cloud-sync status.

### 3.4 Progress

Progress reports real learning behavior:

- Study time and active study days
- Streaks
- Flashcard review and confidence history
- Quiz attempts, accuracy, and difficult concepts
- Recent sessions and resumable activity

Manual and AI-assisted study activities count equally.

### 3.5 Profile

Profile contains account details, study preferences, accessibility/notification settings, generation preferences, model download/removal, device storage/export, optional backup/sync, and cloud AI-credit usage. Local study must remain available when cloud sign-in expires.

## 4. Navigation and Routes

- Preserve the implemented floating desktop sidebar and the familiar mobile navigation.
- Mobile retains bottom navigation and the familiar transition behavior.
- Existing page-transition personality should be preserved unless it causes accessibility or performance problems.
- Upload is no longer a permanent navigation destination.
- Upload remains available from Home, Desk, Library, and a global Add action.
- Existing `/upload` links redirect into the Desk upload flow.
- Existing `/lesson/[id]` links retain their readable legacy destination; do not require bulk legacy migration to establish the new Desk.
- Canonical workspace routes should use `/desk/[workspaceId]`, with `/desk` resolving the last active workspace or its empty state.
- Local workspace IDs are resolved on the device. A locally installed shell must cold-open those routes without authenticated server rendering or a Supabase session. Any packaged/static entry must explicitly handle runtime-created IDs; do not assume the entire server app can be statically exported.
- Offline preparation caches/bundles the actual client shell and required assets. A generic offline-information page is not the completed Desk experience.

## 5. Creation Model

The global Add action offers:

- New note
- Upload material
- New flashcard set
- New quiz

Manual flashcard sets and quizzes can exist without a source. A learner may attach one or more notes or documents later.

**First-release sequencing, confirmed 2026-11-17:** Optional local AI is deferred. The local attachment slice stores explicit text copies of up to five existing Library sources, preserving originals and requiring an explicit refresh when a source changes. Attachments do not silently expand generation inputs. The existing cloud flashcard, quiz and summary offers include a separate picker for one to five sources/excerpts, with frozen text/revisions and cost confirmation. Selected regeneration extends saved local artifacts with a separate selection, cost confirmation, editable draft and explicit apply step; it never runs after a source edit alone.

The governing rule is:

- **Manual creation:** a source is optional.
- **AI generation:** at least one explicit source or selected source section is required.
- **Rules-based drafts:** use explicit supported source structures or selected terms; run only after the learner asks and keep the results editable.

Opening any item enters its Desk context. A standalone item displays **No source attached** with an optional **Add source** action; it is not shown as broken or incomplete.

## 6. Desk Behavior

### 6.1 Source and notes

- Manual notes open directly in an editable rich-text experience backed by Markdown.
- Notes autosave locally and expose saved/saving/error states. Optional synchronization has a distinct status; network loss is not a failed save if the local write succeeds.
- Uploaded documents expose the editable Markdown working copy and a link to the original file.
- Uploaded-document workspaces may also contain personal notes separate from the converted source.
- Reading and editing never trigger AI generation.

### 6.2 Summary

The learner may write a summary manually or request a qualified local/cloud AI draft. An extractive rules-based view, if offered, is labeled as source excerpts rather than a rewritten explanation. Drafts never overwrite an existing summary and require explicit acceptance. Stored summaries remain readable offline.

### 6.3 Flashcards

The learner may create, edit, delete, reorder, import, and review cards manually offline. Supported rules can transform explicit term/definition pairs or selected clozes. Qualified local AI or selected cloud AI can propose a new set or additional cards. Proposed cards enter a review draft where each card can be edited, accepted, or rejected. Saved review needs no model.

### 6.4 Quiz

The learner may manually create and edit questions, answers, explanations, difficulty, and ordering. Supported question types include multiple choice, true/false, and identification/short answer; qualify generation separately for each. Generated questions enter a review draft before becoming playable. Save answer keys and supported scoring locally. Use explicit self-grading for free-text answers that cannot be deterministically checked; do not silently require cloud inference to finish a saved quiz.

### 6.5 Tutor

The learner explicitly selects the sources grounding a Tutor conversation. Tutor does not silently include unrelated Library content. Conversations remain attached to their Desk workspace. General local Tutor behavior requires separate model/task qualification; the first offline generation release does not promise it. Existing saved conversations may be read offline, while new cloud messages require an explicit online request.

## 7. Source and Artifact Versioning

Every editable source has a monotonically increasing revision within its local history. Each generated artifact records the source version/snapshot and sections used. Stable IDs and origin/library identity travel with exported material. A transferred or synchronized competing revision must not overwrite newer local work; keep a conflict copy or require an explicit resolution rather than relying on timestamps alone.

**Implemented 2026-11-17:** New generated cards/questions may carry up to five validated source revision references resolving to their artifact's stored snapshots. Questions record sources matching their validated quote; cards record supplied generation inputs, which do not constitute verified factual support. Manual edits retain these creation records. Older items keep their existing artifact-level provenance without inferred backfill. Changed versions/text, unavailable originals and failed checks are distinct. Committed local workspace changes recheck open material in the same/other tabs; focus and an explicit retry provide rechecks too. Notices never replace content, keys or study history. Portable conflict copies remap matching references and snapshots together. Selective regeneration remains separate.

Editing a source does not delete or regenerate dependent content. Affected artifacts receive an **Out of date** label and remain usable. The learner may:

- Keep the existing artifact
- Generate a new draft
- Update selected items only
- Delete the artifact

Manual edits to an artifact are never replaced automatically. Regeneration stages new output separately; only content explicitly selected and approved in review may be replaced. Unselected items/text, artifact titles, stable item IDs/order and completed study history stay intact. One request replaces 1–10 cards/questions or one selected summary passage, using one existing cloud credit and the same explicit source envelope. A committed peer edit blocks stale application and keeps the draft. Retried application uses a saved receipt rather than generating or applying again.

Replaced cards/questions retain their own frozen source bundles, allowing newer revisions to coexist with original artifact-level snapshots. Summary passages retain their applied text and source creation records; later manual edits do not claim fresh support. Accepted metadata travels in package format v2; current importers remain compatible with v1, while older readers reject v2 with an update prompt. Regeneration drafts/receipts are local work in progress and are not exported.

## 8. Content and Data Model

The current `materials` record bundles a source, summary, flashcards, and quizzes. The new architecture separates these responsibilities.

### 8.1 Study workspace

The Desk container that groups related sources and study tools. It stores ownership, title, timestamps, last-opened tab, and resumable position.

### 8.2 Sources

A source is a manual note or uploaded document. It stores source type, original-file metadata, editable Markdown, current version, conversion state, and conversion diagnostics.

### 8.3 Study artifacts

An artifact represents a summary, flashcard set, or quiz. It stores creation method (`manual`, `rules`, `ai`, or `mixed`), optional AI execution location (`local` or `cloud`), lifecycle state, linked source/version, settings/model identity, and timestamps. These are target domain fields; changing this specification does not apply hosted migrations.

### 8.4 Artifact content

Flashcards and quiz questions become individual ordered records instead of opaque JSON arrays. This enables granular editing, review, progress, and regeneration. Summary content remains Markdown associated with its artifact.

### 8.5 Study activity

Sessions and review events record actual activity, including workspace, tool, duration, completion, flashcard confidence, and quiz results.

The working Library is local: dedicated IndexedDB storage for PWAs; native SQLite plus app-owned assets for the Android target. Keep it separate from disposable legacy caches and synchronous draft recovery keys. Related changes require atomic commits and revision checks. A successful save means the device has durably stored the change.

Server-exposed user-owned tables retain Supabase RLS and independent server ownership checks. Local-only work uses isolated library/profile identity without a network auth check. Cloud AI, selected-content transfer, and optional backup/sync are distinct services; using one does not opt into another. Expired login, sign-out, or model removal must not erase the authoritative local Library.

## 9. Document Ingestion

The ingestion pipeline is:

`Create/import → retain local original → convert locally → validate → review/edit Markdown → save locally → available offline`

The supported-format target is:

- PDF
- Word formats
- PowerPoint formats
- Excel and CSV
- OpenDocument formats
- RTF
- EPUB
- Plain text and Markdown

AnyDoc is the preferred conversion engine and does not use an LLM. The existing Node/Supabase/Inngest path is a hosted foundation, not proof of offline import. Qualify and pin AnyDoc's browser/WASM package separately, bundle/cache it, and run local conversion off the UI thread. Start the local fixture envelope with text PDF, DOCX, and PPTX up to 10 MiB before broadening formats/limits. The existing hosted 50 MiB limit does not establish a safe phone limit.

Retain the hosted conversion code for compatibility and explicitly selected online processing where useful; never use it silently when local conversion fails. Its pending Vercel bundle check remains relevant only if that hosted path is released.

Required behavior:

- Validate file type, size, resource limits, and local storage before import; cloud plan limits apply only to cloud operations.
- Store the original securely on the device and never mutate it. Upload it only as part of an explicitly chosen cloud operation or transfer.
- Create the local workspace immediately, then run conversion asynchronously without blocking editing/navigation.
- Never execute macros or embedded document code.
- Preserve headings, lists, tables, speaker notes, and other supported structure.
- Expose `Uploading`, `Converting`, `Ready`, and `Needs attention` states.
- Preserve the original and allow retry if conversion fails.
- Reject corrupt, encrypted, unsupported, or oversized files with specific guidance.
- Mark image-only PDFs as **Needs OCR** rather than producing misleading text.
- Do not introduce hosted OCR in the first release.
- Only mark content available offline after records and all required assets are committed locally; an interrupted download or signed cloud URL does not qualify.

Manual notes bypass ingestion and are immediately editable.

## 10. Optional Local/Cloud Generation and Credits

Every AI action follows:

`Choose tool → choose source/version/sections → choose qualified local or cloud execution → configure → review resources/cloud cost → confirm → generate draft → edit/accept → save locally`

Local execution is preferred when the learner selects an installed model qualified for that task. Model installation is optional. Cloud execution remains an explicit choice and never starts automatically after an offline failure. Rules-based transformations are also explicit actions, not upload side effects.

### 10.1 Configurable generation

The target flashcard controls are source selection, quantity, difficulty, and creating/extending a set. The overall target allows requests up to 100 cards in bounded batches, subject to the selected engine's qualified limits and sufficient source content. The first local proof is ten flashcards from short clean text/Markdown. Do not advertise the full target until its quality and device gates pass.

Quiz generation supports question count, difficulty, question types, and source sections. Summary generation supports concise, detailed, outline, and custom modes.

Qualify local flashcards first, then quiz types and short summaries separately. Full-book reasoning, scanned/visual content, and general local Tutor are separate evaluation tasks. Test every advertised language rather than inferring multilingual quality from an English benchmark.

### 10.2 Credit rules

These actions consume no AI credits:

- Creating and editing notes
- Creating and editing flashcards or quizzes manually
- Reading and reviewing
- Uploading and converting supported documents
- Organizing Library content
- Supported rules-based transformations
- Local-model generation and reading its saved results

Only selected cloud AI generation, transformations, and Tutor requests consume cloud AI credits. Cloud pricing remains server-configured with an exact quote before confirmation. Local inference still uses device storage, memory, energy, and time; show model requirements without presenting it as cloud-billed work.

### 10.3 Reliable generation jobs

- Cloud credits are reserved only after confirmation; local/rules jobs never reserve or settle cloud credits.
- Each job snapshots the selected source version and settings.
- Long jobs expose progress and cancellation. Persist completed draft batches before proceeding; do not assume a phone/PWA can keep inference running after OS suspension or termination.
- Batch results are saved incrementally and deduplicated.
- Only completed work is settled; unused reserved credits return after failure or cancellation.
- Jobs are idempotent so retries cannot duplicate charges or accepted content.
- Generated results remain drafts until the learner accepts them.
- Validate item shape, duplicates, answer keys, and supporting source spans. These checks do not prove semantic correctness; use reviewed fixtures and user draft review.
- Download models separately with version/integrity checks, recover interrupted installation, and allow removal without deleting materials. Compare candidate models/runtime early on a physical reference device before full integration.
- A phone without a model can generate through cloud AI, finish the local save, disconnect, and review. A laptop can generate with a qualified local or cloud model, export/transfer accepted materials, and let the phone study offline without that model.

### 10.4 Transfer and optional sync

First provide validated export/import containing stable IDs, revisions, source references, accepted content, keys, and required assets. Validate before committing; reject corrupt/unsupported packages without changing existing work, deduplicate retries, and preserve conflicting edits. Selected-material cloud transfer/sync is a later explicit option, with receiving-device offline availability shown only after complete download/local saving. No automatic whole-Library upload occurs merely because cloud AI is used.

## 11. Failure and Recovery Behavior

- Autosave failure keeps the local edit visible and offers retry.
- Offline work commits locally. Queue synchronization only for libraries/materials whose sync the learner enabled; connectivity restoration alone does not grant upload permission.
- Conversion failure does not delete the original upload.
- AI failure preserves manual content and any successfully completed draft batches.
- A failed cloud credit reservation creates no cloud generation job; it does not block local study or local generation.
- A cancelled job stops future batches and retains completed drafts; cloud jobs settle only completed work.
- Source-version conflicts never overwrite newer edits.
- Empty and partial states explain the next available action in familiar language.
- Storage-full errors retain the last committed data and the current visible draft; never display a false saved state. Export/restore and interrupted schema-upgrade recovery are part of the local foundation.
- PWA storage may be denied or evicted. Request persistence, show preparation/quota status, and provide export and optional backup rather than promising permanent browser storage.

## 12. Migration and Compatibility

The user explicitly deferred bulk migration/backfill of legacy/test-account materials. Retain readable legacy routes and hosted records in place; test the new experience with fresh content. No cleanup/deletion or forced import is part of this initiative.

Existing hosted Desk work remains a reusable foundation. A user may explicitly download/copy selected hosted content into their local Library with validation; adopting local storage must not silently claim that hosted-only assets are already offline. Local database/schema upgrades are versioned and recoverable; hosted schema changes remain additive and separately reviewed.

## 13. Frontend-Led Vertical Delivery

Work proceeds in vertical slices rather than completing the entire frontend before beginning the backend. Each slice follows:

1. Design all visible, empty, loading, error, and responsive states.
2. Define a small typed data contract.
3. Build the frontend with realistic mock data.
4. Review desktop and mobile behavior.
5. Implement only the backend required by that slice.
6. Integrate and test before starting the next slice.

The current delivery sequence is:

| Phase | Result | Recorded state |
| --- | --- | --- |
| H | Reusable hosted navigation, notes, manual flashcards/quizzes, Library, and AnyDoc integration | Implemented/reported in prior slices; AnyDoc release checks remain open. This revision does not rerun or recertify them. |
| O1 | Local notes, durable saves, restore, and an installed shell that cold-opens the main Desk offline | Pending; next executable slice |
| O2 | Small physical-device model benchmark and runtime/package feasibility checks | Pending; run early before a broad generation/native rewrite |
| O3 | Local AnyDoc import and local manual cards/quizzes/summary/review activity | Pending; reuse hosted UI/domain logic |
| O4 | Android bundled entry/native persistence and qualified local flashcard drafts, followed by separately qualified quizzes/summaries | Pending; device/model gates apply |
| O5 | Laptop-to-phone export/import and optional cloud generation saved for offline review | Pending; can proceed without local-model success |
| O6 | Explicit selected-material sync/backup, conflict recovery, and real local Progress integration | Pending |
| O7 | Platform/device/format/language qualification, accessibility, performance, packaging, and release | Pending; no blanket all-features-offline promise |

Every phase is broken into small tasks in the current roadmap, with the first slice detailed before code changes. Do not repeat historical hosted tasks as though they were unimplemented, or mark offline tasks complete because a hosted equivalent exists. Later platform/generation phases require their own concrete implementation plan once preceding feasibility decisions are measured.

## 14. Documentation Foundation

Before product-code implementation, the repository will establish five authoritative documents:

- `AGENTS.md` — concise mandatory repository and workflow rules
- `docs/product/PRODUCT_RULES.md` — product purpose, user-control principles, terminology, and experience rules
- `docs/design/DESIGN_SYSTEM.md` — identity, typography, color, spacing, components, responsiveness, accessibility, and motion
- `docs/engineering/ENGINEERING_RULES.md` — architecture boundaries, security, migrations, testing, performance, and operational rules
- This design specification — the approved architecture for the Study Desk initiative

Each topic has one source of truth. Temporary audits and overlapping rule documents should not be created.

The offline platform document is a subordinate requirements appendix with hardware/model qualification targets; it does not replace this specification. `tasks/plan.md` is the current roadmap, `tasks/todo.md` records progress, and dated slice plans supply implementation detail. Historical plans carry a scope notice so old hosted-only assumptions cannot override the current target.

## 15. Verification Strategy

Required coverage includes:

- Fresh local-library fixtures, selected-content import/export, and preserved readable hosted data; no bulk legacy migration fixture requirement
- Row-level-security and ownership tests for every new user-owned table
- Autosave, version-conflict, and offline-recovery tests
- Conversion fixtures for every supported format
- Corrupt, encrypted, oversized, unsupported, and OCR-required files
- Generation idempotency, batching, cancellation, and credit settlement
- Manual-content protection and out-of-date artifact behavior
- Route compatibility for `/upload` and `/lesson/[id]`
- Keyboard navigation, focus visibility, screen-reader labels, reduced motion, and responsive layouts
- End-to-end flows for manual-only study and optional AI-assisted study
- Production build and performance checks for each slice
- Installed-shell cold starts with the network disabled, new locally created IDs, expired sessions, and zero unexpected cloud requests
- Durable local writes, schema upgrades, quota failure, profile isolation, backup/restore, interrupted/duplicate transfers, and concurrent revisions
- Complete local content/answer-key/asset availability after cloud generation and laptop-to-phone transfer
- No-model offline study, optional-model installation/removal, physical memory/thermal/latency measurements, and task/language accuracy review
- Separate local zero-credit behavior from cloud reservation/settlement, cancellation, and provider/job retention checks

## 16. Explicitly Deferred

The initial initiative does not include:

- Hosted OCR for scanned documents
- Collaborative or shared editing
- Marketplace/community decks
- Advanced folders, tagging automation, or knowledge graphs
- Automatic background generation
- Automatic regeneration after source edits
- Dark mode redesign
- General local Tutor, full-book/visual generation, local OCR, and large on-device batches until separately scoped and qualified
- Custom model training/fine-tuning and a catalog of multiple user-selectable models in the first local-AI release

These may be evaluated after the core user-controlled Desk workflow is stable.

## 17. Acceptance Criteria

The initiative is successful when:

1. A learner can create and study a note, flashcard set, or quiz without uploading a file or invoking AI.
2. A learner can upload any supported format, inspect and edit its Markdown, and retain the original.
3. No upload or edit automatically generates AI content.
4. Every AI request has explicit sources/version, settings, execution location, and confirmation; cloud requests include an exact credit quote and local requests consume zero cloud credits.
5. AI output is reviewable and cannot overwrite manual content.
6. Standalone tools can later attach sources without data loss.
7. Editing a source marks dependent artifacts out of date without deleting them.
8. Existing hosted study kits remain accessible without requiring bulk legacy migration or data deletion.
9. Home resumes the last exact study context; Desk performs the work; Library organizes it; Progress reflects real study activity.
10. The experience works accessibly across mobile and desktop while preserving Omnave's recognizable identity and motion.
11. A learner can cold-open the installed/prepared Desk, create/edit manual material, and save/review it offline without a model or active cloud login.
12. Accepted generated materials and all required assets are saved locally before being labeled available offline; saved review/scoring requires no model or network call.
13. Qualified local generation is an optional download with supported tasks and tested limits; failure never silently sends content to cloud or erases completed work.
14. A learner can generate on a laptop, transfer selected accepted material, and review on a phone without the generating model.
15. Cloud AI, cloud sync/backup, and working storage remain independent choices with explicit transmission and conflict handling.
16. Advertised devices, formats, languages, and generation tasks have passed the applicable release gates; provisional targets are not marketed as verified minimum requirements.
