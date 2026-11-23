# Unified Library Frontend Implementation Plan

> **Scope update — 2026-11-13:** Historical hosted Library slice. Preserve recorded completion and reuse the normalized UI; [the current roadmap](../../../tasks/plan.md) adds local search, local-save/asset availability, and explicit transfer/sync. Hosted source search is not the offline search implementation.

> **For implementation:** Follow the repository workflow rules and complete each task with its tests. This plan covers only the Library UI; it does not authorize commits or hosted database changes.

**Goal:** Make Library a unified, user-controlled place to find existing uploaded materials and Study Desk workspaces, with type filters, search, and visible relationships.

**Architecture:** Keep the current `/library` route and navigation. Replace the lesson-only presentation with a small UI over a typed Library-item contract. A Library item represents either a legacy uploaded material or a Desk workspace; Desk workspace rows expose the note/document, flashcard, and quiz relationships rather than duplicating those records. The backend plan at `2026-10-23-library-backend.md` defines the API contract and data source.

**Scope constraints:** Preserve existing lesson-opening and deletion behavior for uploaded materials. Read legacy materials in place; do not copy, backfill, clean up, or move existing rows. Open Desk items at their existing `/desk/[workspaceId]` route and select the relevant tab when a type-filtered item is opened. Do not add folders, collections, automatic generation, replacement data models, or changes to Home/Desk/Progress.

## Task 1: Define the Library item contract and UI fixtures

**Files:**
- Create: `features/library/types.ts`
- Create: `features/library/fixtures.ts` (only if component tests need fixtures)
- Test: `tests/library-model.test.mjs`

- [x] Define the minimum normalized item shape shared with the backend: stable ID, kind (`material` or `workspace`), title, timestamps, and relationship counts/types.
- [x] Add small test fixtures covering a legacy uploaded material, note-only workspace, note with flashcards and quiz, and flashcard-only workspace.
- [x] Test type-filter matching and relationship-label formatting; avoid adding a general data abstraction.

## Task 2: Add unified filters and search controls

**Files:**
- Modify: `app/library/page.tsx`
- Create: `features/library/LibraryFilters.tsx` only if separation materially simplifies the page
- Test: `tests/library-ui-contract.test.mjs`

- [x] Replace the current `All · Recent · Ready` filters with `All · Notes · Documents · Flashcards · Quizzes` filters.
- [x] Preserve the existing `q` and `sort` URL behavior; keep the selected type local to avoid changing global header search links.
- [x] Keep title/source-text search delegated to the backend; do not fetch source bodies into the browser.
- [x] Cover keyboard access, focus visibility, loading, empty, search-no-results, and request-error states.

## Task 3: Render related content and preserve old destinations

**Files:**
- Modify: `app/library/page.tsx`
- Test: `tests/library-ui-contract.test.mjs`

- [x] Show a workspace once with compact relationship counts; filtering by type includes workspaces that contain that type.
- [x] Show legacy uploaded materials under Documents and preserve their existing lesson links and delete confirmation.
- [ ] Validate with new test content created in the developer's own account; do not import data from other or dummy accounts.
- [x] Link workspace rows to `/desk/[workspaceId]`; type-specific filters open the corresponding Desk tab without changing or generating data.
- [x] Keep backend errors recoverable with retry rather than presenting them as an empty Library. Do not reuse the legacy offline list because its device-wide cache is not account-scoped; show a reconnect message instead.

## Task 4: Verify the frontend slice

- [x] Run Library model and UI contract tests.
- [x] Run targeted ESLint and TypeScript checks for this slice.
- [ ] Manually verify All, each type filter, search, legacy material open/delete, workspace open-to-tab behavior, empty/error states, and mobile layout using the developer's own account.
- [x] Do not commit; report the remaining manual checks and database migration step.

**Implementation note:** The browser could not connect to the local app from this workspace, and the local Supabase status check did not complete. No user account content was created or modified; complete the manual UI checks after restarting the local app, and apply the additive search index to hosted Supabase only after reviewing its SQL.
