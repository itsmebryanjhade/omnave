# Omnave User-Controlled Study Desk Design

**Date:** 2026-10-21
**Status:** Approved conversational design; awaiting written-spec review
**Scope:** Product architecture, information architecture, content model, ingestion, optional AI generation, migration, and delivery sequence

## 1. Purpose

Omnave will evolve from an upload-first, automatically generated study-kit app into a user-controlled study workspace. Learners can create, edit, organize, and review notes, flashcards, and quizzes manually. Omnave accelerates work only after the learner explicitly asks for AI assistance.

The product promise is:

> You stay in control. Omnave removes the repetitive work.

Success means:

- A learner can begin with a note, file, flashcard set, or quiz.
- Reading, editing, organizing, conversion, and manual study do not consume AI credits.
- No AI content is generated automatically after creating or uploading content.
- Every AI operation identifies its source, settings, and exact estimated cost before confirmation.
- Existing users keep their files, generated study kits, scores, and access during migration.
- The restored Omnave visual identity and navigation motion remain recognizable while the information architecture becomes clearer.

## 2. Product Principles

1. **User control first.** AI never overwrites, regenerates, or publishes user content without confirmation.
2. **Manual work is complete work.** A manual note, flashcard set, or quiz is not an incomplete AI input.
3. **AI is an accelerator.** Each AI action is optional, visible, independently configurable, and separately charged.
4. **Sources remain inspectable.** Learners can always return to the note or document behind generated content.
5. **Study activity drives progress.** Progress reflects reviews, quiz attempts, time studied, and demonstrated recall—not content-generation volume.
6. **Originals are preserved.** Uploaded files remain immutable; learners edit a derived Markdown working copy.
7. **One familiar workspace.** Notes, documents, summaries, flashcards, quizzes, and Tutor share a consistent Desk context.

## 3. Main Information Architecture

The permanent application navigation is:

`Home · Desk · Library · Progress · Profile`

### 3.1 Home

Home helps the learner decide what to do next. Its primary action resumes the exact last material, tool, and position. Secondary content includes quick creation actions, recent workspaces, and a restrained streak/progress summary.

Home must not become a generic feature-card dashboard.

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

### 3.4 Progress

Progress reports real learning behavior:

- Study time and active study days
- Streaks
- Flashcard review and confidence history
- Quiz attempts, accuracy, and difficult concepts
- Recent sessions and resumable activity

Manual and AI-assisted study activities count equally.

### 3.5 Profile

Profile contains account details, study preferences, accessibility and notification settings, default generation preferences, and AI-credit usage.

## 4. Navigation and Routes

- Desktop will gain a floating sidebar as a target improvement. It is not present in the currently restored Omnave build.
- Mobile retains bottom navigation and the familiar transition behavior.
- Existing page-transition personality should be preserved unless it causes accessibility or performance problems.
- Upload is no longer a permanent navigation destination.
- Upload remains available from Home, Desk, Library, and a global Add action.
- Existing `/upload` links redirect into the Desk upload flow.
- Existing `/lesson/[id]` links resolve to the corresponding migrated Desk workspace.
- Canonical workspace routes should use `/desk/[workspaceId]`, with `/desk` resolving the last active workspace or its empty state.

## 5. Creation Model

The global Add action offers:

- New note
- Upload material
- New flashcard set
- New quiz

Manual flashcard sets and quizzes can exist without a source. A learner may attach one or more notes or documents later.

The governing rule is:

- **Manual creation:** a source is optional.
- **AI generation:** at least one explicit source or selected source section is required.

Opening any item enters its Desk context. A standalone item displays **No source attached** with an optional **Add source** action; it is not shown as broken or incomplete.

## 6. Desk Behavior

### 6.1 Source and notes

- Manual notes open directly in an editable rich-text experience backed by Markdown.
- Notes autosave and expose a clear saved/saving/error state.
- Uploaded documents expose the editable Markdown working copy and a link to the original file.
- Uploaded-document workspaces may also contain personal notes separate from the converted source.
- Reading and editing never trigger AI generation.

### 6.2 Summary

The learner may write a summary manually or request an AI draft. An AI draft never overwrites an existing manual summary. The learner reviews and accepts it explicitly.

### 6.3 Flashcards

The learner may create, edit, delete, reorder, import, and review cards manually. AI can create a new set or propose additional cards for an existing set. Proposed cards enter a review draft where each card can be edited, accepted, or rejected.

### 6.4 Quiz

The learner may manually create and edit questions, answers, explanations, difficulty, and ordering. AI-generated questions enter a review draft before becoming a playable quiz.

### 6.5 Tutor

The learner explicitly selects the notes or documents grounding a Tutor conversation. Tutor does not silently include unrelated Library content. Conversations remain attached to their Desk workspace.

## 7. Source and Artifact Versioning

Every editable source has a monotonically increasing version. Each AI artifact records the source version and selected sections used to generate it.

Editing a source does not delete or regenerate dependent content. Affected artifacts receive an **Out of date** label and remain usable. The learner may:

- Keep the existing artifact
- Generate a new draft
- Update selected items only
- Delete the artifact

Manual edits to an artifact are never replaced by regeneration. New AI output is staged separately for review.

## 8. Content and Data Model

The current `materials` record bundles a source, summary, flashcards, and quizzes. The new architecture separates these responsibilities.

### 8.1 Study workspace

The Desk container that groups related sources and study tools. It stores ownership, title, timestamps, last-opened tab, and resumable position.

### 8.2 Sources

A source is a manual note or uploaded document. It stores source type, original-file metadata, editable Markdown, current version, conversion state, and conversion diagnostics.

### 8.3 Study artifacts

An artifact represents a summary, flashcard set, or quiz. It stores creation method (`manual`, `ai`, or `mixed`), lifecycle state, linked source/version, generation settings, and timestamps.

### 8.4 Artifact content

Flashcards and quiz questions become individual ordered records instead of opaque JSON arrays. This enables granular editing, review, progress, and regeneration. Summary content remains Markdown associated with its artifact.

### 8.5 Study activity

Sessions and review events record actual activity, including workspace, tool, duration, completion, flashcard confidence, and quiz results.

All user-owned tables require Supabase row-level security. Server operations must verify ownership independently of client input.

## 9. Document Ingestion

The ingestion pipeline is:

`Create/upload → retain original → convert → validate → review/edit Markdown → ready`

The first release targets:

- PDF
- Word formats
- PowerPoint formats
- Excel and CSV
- OpenDocument formats
- RTF
- EPUB
- Plain text and Markdown

AnyDoc is the preferred conversion engine, subject to a Vercel deployment compatibility spike. Conversion runs in the server-side Node environment and does not use an LLM.

Required behavior:

- Validate file type, size, and plan limits before transfer.
- Store the original file securely and never mutate it.
- Create the workspace immediately, then run conversion asynchronously.
- Never execute macros or embedded document code.
- Preserve headings, lists, tables, speaker notes, and other supported structure.
- Expose `Uploading`, `Converting`, `Ready`, and `Needs attention` states.
- Preserve the original and allow retry if conversion fails.
- Reject corrupt, encrypted, unsupported, or oversized files with specific guidance.
- Mark image-only PDFs as **Needs OCR** rather than producing misleading text.
- Do not introduce hosted OCR in the first release.

Manual notes bypass ingestion and are immediately editable.

## 10. AI Generation and Credits

Every AI action follows:

`Choose tool → choose source/sections → configure → review exact cost → confirm → generate → review results`

### 10.1 Configurable generation

Flashcard generation supports source selection, quantity, difficulty, and whether results create a new set or extend an existing one. The interface offers common quantities and a custom option. Up to 100 cards may be requested in one operation, processed in smaller batches for reliability.

Quiz generation supports question count, difficulty, question types, and source sections. Summary generation supports concise, detailed, outline, and custom modes.

### 10.2 Credit rules

These actions consume no AI credits:

- Creating and editing notes
- Creating and editing flashcards or quizzes manually
- Reading and reviewing
- Uploading and converting supported documents
- Organizing Library content

AI generation, AI transformations, and Tutor messages consume credits. Credit pricing remains server-configured, but the interface must show an exact quote before confirmation.

### 10.3 Reliable generation jobs

- Credits are reserved only after confirmation.
- Each job snapshots the selected source version and settings.
- Long jobs expose progress and can be left in the background.
- Batch results are saved incrementally and deduplicated.
- Only completed work is settled; unused reserved credits return after failure or cancellation.
- Jobs are idempotent so retries cannot duplicate charges or accepted content.
- Generated results remain drafts until the learner accepts them.

## 11. Failure and Recovery Behavior

- Autosave failure keeps the local edit visible and offers retry.
- Offline manual edits queue safely and synchronize when connectivity returns where supported.
- Conversion failure does not delete the original upload.
- AI failure preserves manual content and any successfully completed draft batches.
- A failed credit reservation creates no generation job.
- A cancelled job stops future batches and settles only completed work.
- Source-version conflicts never overwrite newer edits.
- Empty and partial states explain the next available action in familiar language.

## 12. Migration and Compatibility

Migration is additive and reversible during rollout:

- Existing PDF/material → source
- Existing summary → summary artifact
- Existing flashcard array → flashcard set and card records
- Existing quiz array → quiz and question records
- Existing quiz scores → activity/attempt records
- Existing uploaded file remains at its current storage path

The current fields remain readable through a compatibility layer while migrated data is verified. Obsolete bundled fields are removed only in a later, separately reviewed migration after production validation.

No existing user's study content may be deleted as part of this redesign.

## 13. Frontend-Led Vertical Delivery

Work proceeds in vertical slices rather than completing the entire frontend before beginning the backend. Each slice follows:

1. Design all visible, empty, loading, error, and responsive states.
2. Define a small typed data contract.
3. Build the frontend with realistic mock data.
4. Review desktop and mobile behavior.
5. Implement only the backend required by that slice.
6. Integrate and test before starting the next slice.

The planned slices are:

1. Navigation and Desk shell
2. Manual notes
3. Manual flashcards
4. Manual quizzes
5. Library relationships and search
6. AnyDoc conversion and editable Markdown
7. Optional AI generation and credit settlement
8. Real progress tracking
9. Responsive, motion, accessibility, and performance polish

## 14. Documentation Foundation

Before product-code implementation, the repository will establish five authoritative documents:

- `AGENTS.md` — concise mandatory repository and workflow rules
- `docs/product/PRODUCT_RULES.md` — product purpose, user-control principles, terminology, and experience rules
- `docs/design/DESIGN_SYSTEM.md` — identity, typography, color, spacing, components, responsiveness, accessibility, and motion
- `docs/engineering/ENGINEERING_RULES.md` — architecture boundaries, security, migrations, testing, performance, and operational rules
- This design specification — the approved architecture for the Study Desk initiative

Each topic has one source of truth. Temporary audits and overlapping rule documents should not be created.

## 15. Verification Strategy

Required coverage includes:

- Migration fixtures containing current study kits, partial jobs, and quiz history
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

## 16. Explicitly Deferred

The initial initiative does not include:

- Hosted OCR for scanned documents
- Collaborative or shared editing
- Marketplace/community decks
- Advanced folders, tagging automation, or knowledge graphs
- Automatic background generation
- Automatic regeneration after source edits
- Dark mode redesign

These may be evaluated after the core user-controlled Desk workflow is stable.

## 17. Acceptance Criteria

The initiative is successful when:

1. A learner can create and study a note, flashcard set, or quiz without uploading a file or invoking AI.
2. A learner can upload any supported format, inspect and edit its Markdown, and retain the original.
3. No upload or edit automatically generates AI content.
4. Every AI request has explicit sources, settings, an exact cost, and confirmation.
5. AI output is reviewable and cannot overwrite manual content.
6. Standalone tools can later attach sources without data loss.
7. Editing a source marks dependent artifacts out of date without deleting them.
8. Existing study kits remain accessible throughout migration.
9. Home resumes the last exact study context; Desk performs the work; Library organizes it; Progress reflects real study activity.
10. The experience works accessibly across mobile and desktop while preserving Omnave's recognizable identity and motion.
