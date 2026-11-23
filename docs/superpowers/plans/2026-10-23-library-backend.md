# Unified Library Backend Implementation Plan

> **Scope update — 2026-11-13:** Historical authenticated-hosted search slice. Retain ownership/RLS and existing records; [the current roadmap](../../../tasks/plan.md) governs local Library search and separately opt-in cloud transfer/sync. No legacy backfill or automatic whole-Library upload is added.

> **For implementation:** Follow the repository workflow rules and complete each task with tests. This plan follows the frontend plan at `2026-10-23-library-frontend.md`; it does not authorize applying SQL to hosted Supabase or making commits.

**Goal:** Provide the authenticated, owner-scoped Library data needed to list and filter existing uploaded materials and Desk workspaces, search titles and indexed source text, and report relationships.

**Architecture:** Add a thin authenticated `GET /api/library` route and a testable service that reads existing `materials`, `study_workspaces`, `study_sources`, `manual_flashcard_sets`/`manual_flashcards`, and `manual_quizzes` data. Normalize those records into the frontend plan's item contract. Use the current authenticated Supabase server client and explicit user scoping in addition to RLS. Keep legacy `materials` and Desk tables intact; do not introduce a replacement Library table.

**Scope constraints:** Read-only listing/search only. Keep existing mutation routes for material deletion and Desk editing. Existing legacy materials are read directly from their current table, never copied into Desk tables or moved between accounts. Test with fresh content in the developer's own account; do not import, clean up, or backfill dummy-account rows. Prefer current schema; any search index must be a small additive schema migration with RLS unchanged. No hosted database execution, destructive DDL, or commits.

## Task 1: Define and test the normalized Library contract

**Files:**
- Reuse: `features/library/types.ts`
- Create: `features/library/server/libraryService.ts`
- Test: `tests/library-service.test.mjs`

- [x] Define response fields with the frontend plan: legacy material vs. workspace, kind membership, title, timestamps, destination, and relationship counts.
- [x] Map a workspace's sources and manual artifacts to a single row; represent manual notes/uploads as Note/Document and report flashcard count and quiz presence/count without returning note Markdown or quiz answers.
- [x] Read legacy material rows in place as Documents; do not copy/backfill rows or alter their ownership.
- [x] Test mixed records, empty optional relations, stable ordering, and no accidental exposure of content or answer payloads.

## Task 2: Add authenticated listing and filter/search behavior

**Files:**
- Create: `app/api/library/route.ts`
- Create: `features/library/server/libraryRouteHandlers.ts`
- Modify: `features/library/server/libraryService.ts`
- Test: `tests/library-routes.test.mjs`

- [x] Support bounded `q`; content-type filters are applied in the normalized client list so filtering does not trigger redundant API requests.
- [x] Apply `user_id` scoping to every source query and verify the API returns `401` without an authenticated user.
- [x] Search titles and source Markdown through database-side matching; do not download complete source bodies into the client.
- [x] Return workspace relationships and match a workspace when its title or source text matches; keep material title search intact. Content-type matching stays in the client model.
- [x] Keep route handlers thin and inject service/auth dependencies so route behavior can be tested without a live database.

## Task 3: Add only the needed database search support

**Files:**
- Create a migration only if the implementation needs a PostgreSQL full-text expression index on `study_sources.markdown`.
- Create/update: `supabase/tests/library_search_test.sql` only if a migration is added.
- Test: `tests/library-schema.test.mjs` only if a migration is added.

- [x] Add only an additive GIN expression index using the `simple` text-search configuration; no tables, extensions, or duplicate content columns.
- [x] Keep existing RLS policies and ownership constraints authoritative; use direct authenticated queries.
- [x] Add database tests for matching source text and owner isolation.
- [x] Prepare a schema-only migration for review; hosted application remains with the user. It does not move or rewrite user materials.

## Task 4: Verify and hand off

- [x] Run Library service, route, schema-contract, model, and UI tests.
- [x] Run Desk workspace route tests; no separate legacy lesson route test exists in `tests/`.
- [x] Run targeted ESLint and TypeScript checks; the local Supabase status command did not return, so pgTAP execution is pending Docker/database availability.
- [x] Verify owner scoping in service tests and verify response payloads exclude Markdown and answer fields; pgTAP includes an RLS owner-isolation assertion for when the local database is available.
- [x] Do not commit or apply SQL to hosted Supabase. Migration: `20261023101539_library_source_search.sql`; user may apply the index statement manually after review.
