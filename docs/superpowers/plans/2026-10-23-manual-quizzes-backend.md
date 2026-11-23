# Manual Quiz Persistence Implementation Plan

> **Scope update — 2026-11-13:** Historical authenticated-hosted persistence slice. Its schema, routes, and completed work remain reusable and protected; the [current roadmap](../../../tasks/plan.md) adds local persistence and offline attempts without requiring cloud login or bulk migration. Do not replace this task history with offline completion claims.

> **For agentic workers:** REQUIRED SUB-SKILL: Use `superpowers:executing-plans` to implement this plan one task at a time. Keep the user-facing changes small and verify each task before continuing.

**Goal:** Make manually authored quizzes persist in the signed-in user's Study Desk, so a saved quiz can be reopened and edited from the Desk or its associated note workspace.

**Architecture:** Follow the existing manual-flashcard persistence pattern: additive Supabase tables, authenticated server routes, owner-scoped atomic saves, and optimistic version checks. Store each ordered question as a row, while keeping the existing quiz validation and presentation model. Do not add AI generation or attempt-history persistence in this slice.

**Tech Stack:** Next.js App Router, TypeScript, Supabase Postgres/RLS, existing Node test runner and ESLint.

**Source of truth:** [Manual quiz design spec](../specs/2026-10-23-manual-quizzes-design.md), [Study Desk spec](../specs/2026-10-21-omnave-study-desk-design.md), [Product rules](../../product/PRODUCT_RULES.md), [Engineering rules](../../engineering/ENGINEERING_RULES.md).

## Scope and boundaries

- Persist quiz definitions and their ordered multiple-choice, true/false, and short-answer questions.
- Support the existing two entry points: standalone quiz creation from the Desk and a quiz attached to a note workspace.
- Preserve workspace ownership, recent-workspace discovery, current quiz editor behavior, and legacy quiz/progress APIs.
- Keep quiz attempts/results temporary and label them honestly as unsaved. Attempt history and Progress integration belong to the later Progress slice.
- Do not modify `materials.quizzes`, legacy lesson quiz behavior, authentication, navigation, or unrelated workspace flows.
- Do not apply migrations to hosted Supabase or commit changes as part of this plan.

## Implementation tasks

### Task 1: Add the quiz persistence schema and atomic database operations

**Files:** Add a migration under `supabase/migrations/` using `supabase migration new manual_quiz_persistence`; add focused SQL/database tests alongside the existing Supabase migration tests.

- Add `public.manual_quizzes` linked to an owned workspace, with title, version, timestamps, and one quiz per workspace for the current UI.
- Add `public.manual_quiz_questions` with one row per question and an explicit position; store prompt, type, difficulty, choices, and answer in validated columns rather than an opaque whole-quiz JSON document.
- Enforce workspace/user ownership, unique question positions, supported question types, and valid payload constraints.
- Enable RLS and deny direct client writes. Expose only the minimum authenticated operations, following the existing private-function/public-RPC pattern used by manual flashcards.
- Implement atomic create/save/delete operations. Saving replaces the ordered question rows in one transaction and rejects stale versions without losing the newer saved quiz.
- Keep schema changes additive; leave legacy quiz columns and data untouched.

**Acceptance checks:** migration applies to the local Supabase stack; unauthenticated access and cross-user reads/writes fail; a valid quiz round-trips with order intact; invalid quiz data and stale versions are rejected; legacy quiz tables/data remain unchanged.

### Task 2: Add authenticated quiz service and API routes

**Files:** Add quiz service and route handlers under `features/desk/server/`; add routes under `app/api/manual-quizzes/`; add service/handler tests.

- Implement create, load, save, and delete through the new atomic database operations.
- Derive identity from the authenticated server session; never accept a user ID from the request body as authority.
- Validate request bodies with the existing quiz model rules and return the repository's standard API error shape.
- Return a clear conflict response for stale versions so the UI can preserve edits and offer reload/retry rather than silently overwriting.
- Keep `app/api/progress/quiz/` and its legacy callers unchanged.

**Acceptance checks:** route tests cover signed-out requests, foreign workspace/quiz IDs, malformed questions, successful ordered round-trip, stale-version conflict, and delete ownership.

### Task 3: Connect the standalone Desk quiz flow to persistence

**Files:** Update `features/desk/components/ManualQuizFlow.tsx` and its caller `features/desk/components/DeskLandingController.tsx`; update workspace loading/recent-list code only where required; add focused tests.

- Replace the local-only “saved” state with create/save/load behavior through the API.
- After creation, retain a stable quiz/workspace URL or identifier so the saved quiz can be reopened from Recent Workspaces.
- Show saving, saved, validation, offline, conflict, and retryable error states using existing Desk status/error patterns.
- Preserve question editing and on-demand-only product behavior: saving a manual quiz must not invoke an AI or generation endpoint.

**Acceptance checks:** create, edit, refresh, and reopen a standalone quiz; verify question order and edits persist; failed saves retain the draft and can be retried; no-generation behavior is asserted in tests.

### Task 4: Connect note-workspace Quiz tab to persistence

**Files:** Update `features/desk/components/NoteWorkspaceController.tsx`, workspace data types/loading, and `ManualQuizFlow.tsx` only as required; add focused tests.

- Load the workspace's saved quiz when opening its Quiz tab.
- Save edits against the same workspace-owned quiz, preserving note contents and the other artifact tabs.
- Support first-time quiz creation for a note workspace without changing the note's title/content unexpectedly.
- Keep attempt results temporary and separate from quiz-definition saves.

**Acceptance checks:** create and edit a quiz in a note workspace, navigate away and back, then refresh; quiz content remains while the note and other workspace artifacts remain unchanged.

### Task 5: Verify the slice locally

- Run the focused quiz model, API, service, and Desk tests, then the repository test suite and lint.
- Apply and verify the migration against local Supabase only; inspect RLS behavior with two test users if the existing test setup supports it.
- Manually test standalone and note-attached quiz creation, editing, reload, deletion, offline/error recovery, and a stale-version conflict at desktop and mobile widths.
- Confirm existing flashcard, note autosave, and legacy lesson quiz tests still pass.
- Report any checks blocked by unavailable local services rather than substituting hosted database changes.

## Review decisions before implementation

1. This plan uses **one manual quiz per workspace**, matching the current one-quiz-per-workspace UI and flashcard precedent. Multiple quiz artifacts per workspace are outside this slice.
2. Quiz attempts and scores remain temporary until the Progress slice; this slice persists only the authored quiz definition.
3. Database work is local and additive. Applying/deploying the migration to hosted Supabase requires a separate explicit go-ahead.

No commits are included; keep all changes uncommitted for the user's review.
