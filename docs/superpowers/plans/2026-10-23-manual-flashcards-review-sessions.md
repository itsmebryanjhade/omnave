# Implementation Plan: Manual Flashcards and Review Sessions

> **Scope update — 2026-11-13:** Historical hosted feature slice; preserve its task/evidence record. The [current roadmap](../../../tasks/plan.md) governs new local persistence, generation, transfer, and offline qualification. Reuse the editor/review model; authenticated saving does not prove offline availability.

**Date:** 2026-10-23  
**Status:** Historical hosted plan. Later conversation records hosted saving and review working; the original task checkboxes are retained without re-auditing them in this documentation revision. Local persistence remains pending in the current roadmap.  
**Source of truth:** [Omnave Study Desk design](../specs/2026-10-21-omnave-study-desk-design.md), especially Sections 5, 6.3, 8, 11, 12, 13, and 15.

## Objective

Let a learner create and manage a flashcard set in Desk without uploading a source or invoking AI, then review it and save real card ratings as review activity. This is the next independent feature slice after manual notes. It adds no generation, billing, Library redesign, or Progress dashboard.

## Product Decisions and Boundaries

- A set is a first-class manual artifact and may have no source attached. Creating a set creates a Desk workspace with the Flashcards tab active.
- Learners can create, edit, delete, reorder, and review individual front/back cards. Manual work costs zero AI credits and makes zero LLM calls.
- Reuse the existing Omnave card-flip feel and the familiar **Again · Hard · Good · Easy** self-ratings. Persist ratings as review events; do not claim a spaced-repetition schedule or reuse the old browser-only Leitner mapping as durable progress.
- Preserve the existing `/lesson/[id]` flow and `materials.flashcards` data. Do not delete or rewrite legacy content in this slice.
- Keep the established Desk identity, route/navigation motion, 44px mobile touch targets, visible focus, and reduced-motion behavior.
- No new dependency. No commit as part of this plan.

### Recommended deferral for review

The design spec mentions importing cards, but does not define an import source or format. Recommendation: ship direct manual entry first; defer bulk/legacy import until its input format and Library compatibility are planned. Existing legacy cards remain available through their current route in the meantime.

## Architecture and Delivery Order

This is one vertical feature slice with an explicit frontend-first checkpoint: define the shared contract, build and review the frontend against realistic mock data, then implement the required backend, and finally integrate. Do not build a frontend for the entire Study Desk ahead of its backend.

- **Frontend:** Use the existing Desk workspace tabs, landing actions, `SaveStatus`, card interaction conventions, and design tokens. Keep form state visible on save errors and provide a retry path.
- **Backend:** Extend the current user-owned Desk workspace model with normalized flashcard-set/card records and persisted review sessions/events. Use additive migrations, authenticated server routes, ownership checks, and RLS on every exposed user-owned table. Keep writes atomic where a set and its ordered cards must change together.
- **Compatibility:** Legacy study-kit arrays and the existing lesson flashcard engine remain untouched. No bulk data backfill in this slice.
- **Progress:** Persist review events needed for truthful session results. The global Progress page, streak calculations, and scheduling/due-date algorithms remain later work.

## Tasks

### Phase 1 — Frontend and interaction review (mock data only)

#### Task 1: Define the flashcard contract and interaction states

**Acceptance criteria:**
- [x] Define typed set/card/session shapes and the pure review-state transitions, including empty, active, flipped, complete, dirty, saving, saved, and error states.
- [x] Define validation and ordering behavior for cards; a learner can edit a set title and both sides of each card.
- [x] Add focused tests for the pure state transitions and invalid/incomplete card handling.

**Verification:** Focused Node test passes; types expose no dependency on legacy `materials.flashcards` JSON.

**Dependencies:** None.  
**Likely files:** `features/desk/types.ts`, a small `features/desk/flashcards/*` model module, `tests/flashcard-model.test.mjs`.  
**Scope:** Small.

#### Task 2: Build the manual set and card editor with mock persistence

**Acceptance criteria:**
- [x] Desk landing exposes a working **New flashcard set** action in the preview mock flow; no AI/generation wording or source requirement appears.
- [x] Learners can edit the set title, add/edit/delete/reorder cards, and see honest empty, validation, dirty/saving/saved/error states using mock data only.
- [x] Leaving with draft content asks for confirmation; the editor uses native keyboard-operable controls and responsive layouts.

**Verification:** Component/contract tests cover controls and states; review manually at 390px, 768px, 1024px, and 1440px before backend work begins.

**Dependencies:** Task 1.  
**Likely files:** `features/desk/components/DeskLanding.tsx`, new flashcard editor component(s), `features/desk/components/SaveStatus.tsx` only if existing states can be reused unchanged, focused UI tests.  
**Scope:** Medium; keep the editor component set within five files.

#### Task 3: Build the review experience with mock sessions

**Acceptance criteria:**
- [x] Show one card at a time, reveal the back, allow previous/next navigation, and show card position and completion.
- [x] After reveal, offer Again/Hard/Good/Easy; each rating records a mock review event and advances to the next unrated card.
- [x] Support keyboard/touch interaction, visible focus, screen-reader labels, and reduced-motion-safe transitions; show an honest empty-set and completed-session state.

**Verification:** Focused interaction tests cover reveal/rating/navigation/completion; manually check mobile and desktop motion and keyboard operation.

**Dependencies:** Task 1.  
**Likely files:** new Desk flashcard review component(s), review-state tests, and only shared styling needed for this flow.  
**Scope:** Medium.

#### Frontend checkpoint

- [ ] Bryan reviews the mock create/edit/review flow on mobile and laptop before backend implementation.
- [ ] Empty, validation, saving/error, and completed states are clear; no visible control is a dead end.

### Phase 2 — Backend for this feature slice

#### Task 4: Add normalized flashcard and review schema

**Acceptance criteria:**
- [ ] Add tables for manual flashcard artifacts, ordered cards, review sessions, and per-card review events, reusing `study_workspaces` and allowing a set workspace with no source.
- [ ] Add ownership-safe foreign keys, indexes, checks, and explicit RLS policies for select/insert/update/delete. No table is exposed without RLS and appropriate grants.
- [ ] Keep migration additive; do not rewrite/delete `materials`, legacy flashcard arrays, or existing review state. Add migration/security tests.

**Verification:** Local migration applies cleanly; database lint and SQL tests pass; a second user cannot read or mutate another user's set, cards, sessions, or events.

**Dependencies:** Frontend checkpoint and Task 1 contract.  
**Likely files:** one new migration, generated database types, focused migration/RLS tests.  
**Scope:** Medium.

#### Task 5: Implement authenticated set/card operations

**Acceptance criteria:**
- [ ] Create a workspace and manual set atomically, with `last_opened_tab='flashcards'`; create does not require a source.
- [ ] Authenticated APIs list/get/update/delete sets and save ordered card changes; validate IDs, field sizes, non-empty saved cards, and ownership on the server.
- [ ] Concurrent or failed saves cannot silently overwrite a newer set or leave card ordering half-updated; return the Desk API's typed error shape.

**Verification:** Service and route tests cover create/read/update/delete, invalid input, unauthenticated requests, cross-user access, ordering, and conflict/error behavior.

**Dependencies:** Task 4.  
**Likely files:** `features/desk/types.ts`, new `features/desk/server/flashcardService.ts`, route handlers, focused `app/api/flashcard-sets/*` routes, service/route tests.  
**Scope:** Medium; split service and route handlers if either exceeds five files.

#### Task 6: Persist review sessions and ratings

**Acceptance criteria:**
- [ ] Start and complete a review session for an owned set; persist each card's selected rating and completion time.
- [ ] Retried event writes are idempotent and cannot create duplicate ratings or affect another user's card/session.
- [ ] Session results report only events actually saved; no scheduling/due-date behavior or Progress-page claims are introduced.

**Verification:** Tests cover partial/complete sessions, rating validation, retries, and ownership/RLS boundaries.

**Dependencies:** Task 4; session route uses Task 5 ownership/error conventions.  
**Likely files:** review service/route, one database function only if atomicity requires it, and focused service/route/SQL tests.  
**Scope:** Medium.

#### Backend checkpoint

- [ ] Local schema, RLS, service, and route checks pass before connecting the mock UI.
- [ ] Production migration/deployment is a separate approval step; do not push it as part of local implementation.

### Phase 3 — Integrate and verify

#### Task 7: Connect Desk creation, recent workspaces, editor, and review

**Acceptance criteria:**
- [ ] New flashcard sets open in their Desk workspace with the Flashcards tab active; recent workspaces show the saved set title even with no note/source.
- [ ] Reloading preserves saved cards and order; review ratings reach the authenticated session API and the UI reflects saved/error status truthfully.
- [ ] Note workspaces and their existing autosave flow still work; the legacy lesson flashcard route remains unchanged.

**Verification:** Focused Desk/client tests cover new set creation, recent listing, direct open/reload, and review save failure/retry.

**Dependencies:** Tasks 2–6.  
**Likely files:** Desk client/controller, workspace query/type only where required, landing/editor/review components, integration tests.  
**Scope:** Medium; keep changes limited to Desk and flashcard boundaries.

#### Task 8: Final slice verification and handoff

**Acceptance criteria:**
- [ ] A signed-in learner can create a source-free manual set, edit/reorder cards, reload, review, and see an accurate completion summary without any LLM call or AI-credit usage.
- [ ] Authentication/ownership checks pass; manual-note, navigation, and legacy lesson behavior remain intact.
- [ ] Record test/build/lint results, responsive checks, migration status, and explicit import/Progress/scheduling deferrals in a verification note.

**Verification:** `npm test`, `npm run lint`, `npm run build`, local Supabase database tests/lint, and one manual desktop/mobile end-to-end pass.

**Dependencies:** Task 7.  
**Likely files:** verification note and only bug fixes uncovered in this slice.  
**Scope:** Small unless verification finds defects.

## Risks and Mitigations

| Risk | Impact | Mitigation |
|---|---|---|
| The old engine stores a simplified Leitner rating in browser storage. | Confusing or losing historical confidence data. | Keep the legacy route untouched; new Desk reviews persist actual selected ratings; do not imply that old local state migrated. |
| A standalone set has no source row. | Existing workspace queries may assume every workspace has a note. | Cover source-free workspaces in service, API, and recent-list tests before integration. |
| Multi-card saves or review retries partially/duplicate writes. | Lost edits or inaccurate review counts. | Use atomic ordered-card persistence and an idempotency key for each review event. |
| The Data API does not expose new tables by default. | Authenticated calls fail after migration. | Confirm grants and project Data API exposure during local/linked verification; keep RLS enabled. |

## Resolved Decision

- **Card import:** deferred bulk/legacy import until its source and format are defined. Existing legacy cards remain accessible through their current route.

## Explicitly Out of Scope

- AI-generated cards, generation settings/credits, source linking UI, external/bulk import, legacy card backfill, Library relationships/search, global Progress dashboards/streaks, spaced-repetition scheduling, and unrelated navigation/design changes.
- Any production migration application, deployment, or commit without separate authorization.
