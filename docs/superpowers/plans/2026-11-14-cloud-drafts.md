# Cloud-Generated Flashcard Drafts Implementation Plan (O5-C)

> **For agentic workers:** REQUIRED: `incremental-implementation`, `test-driven-development`, `security-and-hardening` (the learner's text leaves the device; model output is untrusted), `api-and-interface-design` (routes), `frontend-ui-engineering` for UI tasks. Do not install dependencies, commit, deploy, apply hosted SQL, or spend real provider credits without the user's authorization. **Nothing below is implemented.** The decisions were delegated to the assistant on 2026-11-14 and are recorded as decisions below; the user can change any of them.

**Goal:** The pattern that works on every device: **generate in the cloud while online, save the result on the device, study offline.** A learner picks text from their own note, sees exactly what will be sent and what it costs, confirms, and receives flashcard drafts in small batches. Each batch is saved on the device as it arrives. The learner edits and accepts drafts in the existing draft panel, and accepted drafts become an ordinary local flashcard set that works offline, exports in packages, and needs no account afterwards.

**What does not change:** manual and rules-based tools still use no AI and no credits; local review, quizzes, search, export and import never call the cloud; nothing generates unless the learner presses the button; a failure of the cloud path never blocks local work.

**Spec and context:** [Study Desk spec](../specs/2026-10-21-omnave-study-desk-design.md), [Product rules](../../product/PRODUCT_RULES.md) (no unprompted generation), [Engineering rules](../../engineering/ENGINEERING_RULES.md) §3 (zero AI footprint for core tools), [O5 plan](2026-11-14-portable-packages.md) outline, the rules-based draft panel from O3.9 (`features/desk/components/FlashcardDraftPanel.tsx`, `features/desk/templates/drafts.ts`).

## What I found in the code

- **Credit ledger exists.** `reserve_usage` and `settle_usage` (migration `20261004121308_phase4_usage_entitlements_progress.sql`) reserve units under an idempotency key (`mutation_key`), then mark them `CONSUMED` or `REFUNDED`. The resources are `generation`, `pages` and `chat_message`, with monthly, weekly and daily windows from `plan_entitlements` (free: 3 generations a month, pro: 100).
- **AI engine exists.** `lib/ai-engine.ts` `generateStructured` tries Gemini then Groq (a paid OpenAI fallback only for pro with a flag), validates the model's JSON, and logs each call to `ai_generation_runs` with provider, model, token counts, duration and error code. **It does not store the prompt or the source text.** Its `stage` column only allows `overview`, `assessments` and `chat`.
- **Output validators exist** (`validateAssessmentBatch`): they clean text, reject empty or duplicate cards. They are tied to whole study kits, so a flashcards-only validator has to be added.
- **The local draft flow exists.** `DraftCard` proposals are edited and accepted in the panel, and creating a set never changes an existing one. Cloud drafts should enter this same flow.
- **Not there:** a path that takes selected text, quotes the cost first, returns small batches, and a place on the device to keep drafts that arrive before the learner reviews them.

## Decisions (made on your delegation; change any of them)

1. **Credits.** A new usage resource, `draft`, separate from `generation`, so the "3 study kits a month" promise on the landing page is not consumed by small card batches. **One credit = one batch of up to 10 flashcard drafts from up to 12,000 characters of source text.** Provisional allowances, to be reviewed against the ₱149 Pro price: **free 10 credits a month (about 100 cards), pro 200 a month.** With the engine's current providers the cost per credit is a fraction of a cent, so these are cheap to give. The quote is computed on the server by a fixed rule, never by the model.
2. **Providers.** Keep the existing order (Gemini, then Groq; the paid fallback stays pro-only and off by default). No new provider in O5-C. Model names stay in the engine's single `MODELS` table.
3. **Reservation per batch, not up front.** Each batch call reserves one credit, calls the provider, and settles (`CONSUMED` on success, `REFUNDED` on failure) inside one request. This avoids reservations stuck for a month if a tab is closed. The learner sees "up to N credits; you are charged only for batches that finish". If the allowance runs out mid-job, the job stops at a batch boundary and finished batches are kept.
4. **No job table; nothing stored server-side except the ledger and run details.** Idempotency uses the ledger key `<jobId>:<batchIndex>:<attempt>`. The source text is sent with each batch request and never stored by Omnave; `ai_generation_runs` already records only metadata, and the new path must not add text to any log. The stage `assessments` is reused with a distinct prompt version `draft-cards-v1`, so no table or constraint is changed.
5. **Scope of the first release: flashcards only.** Quiz and summary drafts reuse the same pipeline later.
6. **Privacy wording.** The app will say what is true and verified: "This text is sent to an AI provider to write the drafts; Omnave does not keep it." It will **not** claim the provider keeps nothing until the provider terms for the keys in use are checked. Gate: some free provider tiers allow inputs to be used to improve their products; check the current terms for the Gemini and Groq keys before launch, and use a paid or no-training tier if needed.
7. **Source limit.** At most 12,000 characters per batch request, enforced by the server; a longer selection is cut at a clear boundary and the learner is told how much will be used.
8. **Local persistence.** A new local store for unreviewed drafts (IndexedDB version 3, additive, with an upgrade test), so drafts that arrived survive a closed app until accepted or discarded.

## Global constraints

- **Explicit.** A button the learner presses, then a confirm that names where it runs (cloud), shows the exact text that will be sent, and the credit quote. No generation on open, on save, on reconnect or after an offline failure; no silent fallback.
- **Untrusted output.** The model's reply is parsed with a strict schema, every field is length-limited to the editor limits (4,000 characters a side), empty or duplicate cards are dropped, and the text is only ever shown as plain text in an editable field, never as HTML.
- **Source text is the learner's own and can contain instructions.** The model has no tools, no network and no way to act; the schema is the only output channel; the learner reviews every draft.
- **No source text in logs or error messages.** Run records keep counts only; provider error text is truncated and must not echo the prompt.
- **Owner-checked, authenticated routes**, never reachable from local-only code paths unless the learner pressed the button; a per-user rate limit.
- **Additive migration only**, written for you to review and apply.
- **Offline:** the button is disabled with an explanation; drafts already on the device stay usable.

## Design

```
Learner selects text in a note  ──▶  Quote (server rule): credits = ceil(cards / 10), text length shown
        │ confirm (cloud, text, credits)
        ▼
for each batch i (10 cards):  POST /api/drafts/flashcards { jobId, batchIndex, text, taken fronts }
        server: auth → rate limit → reserve 1 credit → generateStructured → validate → settle → return cards
        client: save batch on the device (aiDrafts store) as it arrives
        │ cancel / failure → stop at the boundary, keep finished batches, refund the rest
        ▼
Draft panel: edit, accept or discard each card → "Create flashcard set" → ordinary local set
```

## File responsibilities

| Boundary | Existing code to reuse | Scoped additions |
| --- | --- | --- |
| Rules | `normalizeFlashcardSet` limits | `features/desk/drafts/cloudDraftRules.ts` (credits, quote, limits, wording; pure) |
| Prompt and validation | `lib/ai-engine.ts` helpers (`clean`, `ensureUseful`) | `lib/ai-drafts.ts` (prompt builder, flashcards-only validator) |
| Schema | `plan_entitlements`, `usage_ledger` | migration: `draft` resource value, `draft_limit` per plan |
| Server | `generateStructured`, `reserve_usage`, `settle_usage`, route-handler pattern | `features/desk/server/draftRouteHandlers.ts`, `draftService.ts`, `app/api/drafts/flashcards/route.ts`, usage summary field |
| Local store | `localDb`, `studyModel` store specs | `aiDrafts` store (database version 3), `features/desk/storage/localDrafts.ts` |
| Client | `fetch`, the draft panel | `features/desk/drafts/cloudDraftClient.ts` (batching, cancel, offline) |
| UI | `FlashcardDraftPanel` | "Generate with cloud AI" section, confirm, progress, unreviewed-drafts list |

## Tasks

### O5C.1 — Schema for the new allowance
**Description:** Add the `draft` usage resource and a `draft_limit` per plan, with the provisional defaults; you review and apply.
**Acceptance criteria:**
- [x] Only additive statements (`alter type … add value`, `add column if not exists`, one update of the pro entitlement row); 5 static tests in `tests/cloud-draft-schema.test.mjs`.
- [x] `get_usage_summary` reports the draft allowance (`drafts`) without changing existing fields (the test compares the reservation function with the original, apart from the one added branch).
**Verification:** schema tests; you apply the SQL and run a database test (reserve, settle, refund, limit exceeded). **Dependencies:** your approval of the numbers. **Scope:** S.

  Status: **applied by you and verified 2026-11-14: the database test passed 13 of 13** (new resource, free 10 / pro 200, the draft limit refuses the 11th credit, refund, idempotency, monthly renewal, the summary block, and the study-kit and chat allowances unchanged). Original note: written, not applied. Files: `supabase/migrations/20261114140000_cloud_draft_allowance.sql` and `supabase/tests/cloud_draft_allowance_test.sql`. Finding while writing it: a new resource would have fallen through to the *daily chat limit* in `reserve_usage`, so that function is replaced with one added `when 'draft'` branch (monthly renewal already applies to any resource that is not chat or pages). Run the migration first on its own (a new enum value cannot be used in the transaction that adds it), then the database test, which ends with an expected `ERROR: REPORT`.

### O5C.2 — Pure rules and wording
**Acceptance criteria:**
- [x] `quote(cards)` = `ceil(cards / 10)` credits, cards limited to 10 to 50 per job, text limited to 12,000 characters per batch with a clear cut.
- [x] Wording states cloud, what is sent, what is kept (nothing by Omnave), that unfinished batches are not charged, and that nothing is available offline until accepted.
**Verification:** `tests/cloud-draft-rules.test.mjs`. **Dependencies:** none. **Scope:** S.

  Status: done. `features/desk/drafts/cloudDraftRules.ts`, 11 tests in `tests/cloud-draft-rules.test.mjs`. The quote is a fixed rule (1 credit per 10 cards, 10 to 50 cards a job). Text over 12,000 characters is cut at a paragraph, then a sentence, then a word (never inside an emoji), and the quote says how much will be sent. **The notice wording (`CLOUD_DRAFT_NOTICE`) is for your review.** It says the text is sent to an AI provider and that Omnave does not keep it; it deliberately does not claim anything about the provider's own retention (decision 6).

### O5C.3 — Prompt and output validation
**Acceptance criteria:**
- [x] The prompt asks for cards grounded in the supplied text only and returns a strict schema; earlier fronts are passed so a later batch avoids repeats.
- [x] Hostile outputs (wrong shape, empty sides, over 4,000 characters, HTML or script text, duplicates, more cards than asked) are refused or trimmed with a specific code; none reaches the learner unchecked.
**Verification:** `tests/cloud-draft-validation.test.mjs`. **Dependencies:** O5C.2. **Scope:** S.

  Status: done. `features/desk/drafts/cloudDraftValidation.ts`, 13 tests in `tests/cloud-draft-validation.test.mjs`. Differs from the existing study-kit engine on purpose: a bad card is dropped on its own (the learner reviews every card), and the batch only fails (and is refunded) if no card survives. Markup is stripped so a card can only be plain text, the source cannot close its own block, the model's other fields are never read, and the quality record holds counts only. The pure parts live in `features/desk/drafts` (not `lib/`) so they can be tested without server imports; the engine call itself comes in O5C.4.

### O5C.4 — Server batch route
**Description:** `POST /api/drafts/flashcards`: authenticate, validate size and rate, reserve one credit, generate, validate, settle, return the cards.
**Acceptance criteria:**
- [x] 401 unauthenticated; limit exceeded gives a clear message and generates nothing; provider failure refunds the credit and returns a retryable error; success consumes exactly one credit.
- [x] A repeated request with the same key never charges twice.
- [x] No source text is written to any log, table or error message.
**Verification:** `tests/cloud-draft-routes.test.mjs` with fakes for the ledger and the engine. **Dependencies:** O5C.1 to O5C.3, a small engine change to accept a prompt-version override. **Scope:** M.

  Status: done against fakes. 14 tests in `tests/cloud-draft-routes.test.mjs`; 480 in total, `tsc` and eslint clean. Files: `draftService.ts` (rules), `draftRouteHandlers.ts`, `draftLedgerStore.ts` (reserve and settle through the existing ledger functions with the service role and the verified session's user ID), `draftEngine.ts` (the existing Gemini-then-Groq engine, with the reply checked inside its provider loop), `draftServerDeps.ts`, `sweepJobs.ts`, and routes `POST /api/drafts/flashcards` and `GET /api/drafts/allowance`.
  **Engine change:** `lib/ai-engine.ts` now allows no material or attempt on a run and a `promptVersion` override (default unchanged), so draft runs are recorded as stage `assessments` with prompt version `draft-cards-v1`.
  **Behavior worth knowing:** a repeated batch key is never generated or charged twice (the reservation carries a one-time marker, so even a concurrent duplicate is refused); a refund that fails never hides the original error; if recording the charge fails after cards were produced, the learner keeps the cards and the sweep refunds the stale reservation after 15 minutes (so that is the one case where a batch can end up free). The scheduled sweep now also refunds draft reservations left by a crash. The per-minute limit (12 requests) is per server instance, best effort; credits are the real limit.
  **Not run against the hosted project or a real provider yet:** the ledger calls, `get_usage_summary`, and the engine are type-checked only. They are first exercised in O5C.8.

### Checkpoint: after O5C.1 to O5C.4
- [x] Rules, validation and the route tested; you applied the SQL (database test 13 of 13); no UI and no real provider call yet; `tsc`, eslint and the suite pass.

### O5C.5 — Local persisted drafts
**Acceptance criteria:**
- [x] A new `aiDrafts` store (database version 3) keyed by library, job and batch; an upgrade from version 2 keeps every existing record; a failed upgrade never resets data.
- [x] Drafts survive a restart and can be accepted, edited or discarded; discarding a job removes it.
**Verification:** pure tests for the store spec and upgrade rule; browser check of the upgrade on a real version 2 database. **Dependencies:** none. **Scope:** M.

  Status: done. 8 tests in `tests/cloud-draft-store.test.mjs` (487 in total, `tsc` and eslint clean). Files: `features/desk/drafts/draftBatch.ts` (batch rules and grouping), `features/desk/storage/localDrafts.ts` (receive once, save edits, list jobs, discard a job), the `aiDrafts` store in `studyModel.ts` (database version 3), attached to the local store as `drafts`.
  **Verified in a real browser:** with the old production build I made a genuine version 2 database (4 items, a set with 2 ratings, a quiz with an attempt, a summary and an original document); the new production build, same profile, upgraded it to version 3: the drafts store appeared empty and every existing store held exactly the same records, with the Library listing the same four items. Against the dev server (production builds rename exported functions, so the test hook only works there): the first batch is received, the same batch arriving again is ignored, the learner's edit survives a repeated arrival, a bad batch is refused, and after a full browser restart the drafts and the edit are still there; discarding a job removes only its batches. Drafts are not listed in the Library and are not part of a study package (a test checks the export's store list). No network request was made.
  **Not verified:** a failed or blocked upgrade (an old tab holding the database open) was not observed; the existing handling returns a clear message and keeps data, as in O3. Edits are saved per batch by the caller (the UI, O5C.7).

### O5C.6 — Client batching
**Acceptance criteria:**
- [x] Runs batches one at a time, saves each on arrival, stops at the first failure or on cancel and keeps finished batches.
- [x] Offline or signed out: refuses before any request. A lost response is retried once with a new attempt suffix.
**Verification:** `tests/cloud-draft-client.test.mjs` with a fake `fetch`. **Dependencies:** O5C.4, O5C.5. **Scope:** S.

  Status: done against a fake server and store. 12 tests in `tests/cloud-draft-client.test.mjs`; 499 in total, `tsc` and eslint clean. File: `features/desk/drafts/cloudDraftClient.ts` (`runCloudDraftJob`, `fetchAllowance`, `browserDraftDeps`).
  **Behavior:** batches run one at a time and each is saved on the device before the next is requested, with the earlier card fronts passed along to avoid repeats; cancel between batches stops before the next request; cancel during a request stops at once and says that batch may still be charged; out of credits (402), signed out (401), rate limiting and provider failures stop the job with the server's message and keep every batch already received; a lost response is retried once under a new attempt key, and a batch the server says it already handled moves to the next attempt (at most three); a batch that cannot be saved (device storage full, or a reply that does not pass the local rules) stops the job and says it was still charged. It refuses to start offline and never starts on its own. The one honest gap: a response lost twice, or a cancel mid-request, can cost a credit for cards the learner never sees.
  **Not exercised until O5C.8:** the real routes and a real provider; this task never calls the network.

### O5C.7 — UI in the draft panel
**Acceptance criteria:**
- [x] "Generate with cloud AI" shows the quote, the exact text, the remaining allowance and the cloud notice; nothing runs before the confirm; progress with Cancel; finished batches appear as editable drafts; an "Unreviewed AI drafts" list after a restart.
- [x] Out of credits or offline: a clear message, and the rules-based tools stay available. Keyboard, 44 px, reduced motion.
**Verification:** source-contract tests and a browser check without a provider call. **Dependencies:** O5C.6. **Scope:** M.

  Status: done for everything that needs no provider. 5 contract tests in `tests/cloud-draft-ui.test.mjs`; 504 tests in total, `tsc` and eslint clean. New: `features/desk/components/CloudDraftSection.tsx`, wired into `FlashcardDraftPanel` (only in the local library, where drafts can be stored). AI cards join the same review list as the rules-based ones (source `AI draft`), are editable, are saved on the device when a field loses focus, and the saved job is removed once the learner creates the set. `groupDraftJobs` now carries each card's batch number so an edit is saved to the right batch.
  **Verified in a real browser (dev server, signed out, no provider):** opening the panel makes no draft request; the card-count choices name their credit cost; pressing "Write cards with cloud AI" requested only the allowance and, signed out, showed a clear "not signed in" message and sent no text; unreviewed AI drafts for the note were listed after a reload with no request; reviewing them added the cards marked as AI drafts; an edit was saved on the device when the field lost focus; creating the set produced one set holding the edited card and removed the saved drafts; at 375 px there is no sideways scroll and every control in the section is at least 44 px tall; no request left the app.
  **Differences from the plan:** the source is the whole note (cut at the limit, with the quote saying how much is sent), not a selected section; selecting part of a note is a possible later addition. One existing test helper (`tests/helpers/render-component.mjs`) now stands in for the cloud section when it renders the closed panel.
  **Not verified until O5C.8:** the confirm screen with a real quote (needs a signed-in session), progress and Cancel during a real run, a real provider reply, and offline behavior on an iPhone. Reduced motion is checked in source only.

### O5C.8 — Verify end to end
**Needs from you:** permission to spend a small amount of provider quota, and the current provider terms checked (decision 6).
- [x] A real note produces drafts in batches; credits are consumed per finished batch and refunded for a failed one (check the usage summary and ledger); cancel keeps finished batches; the allowance running out stops cleanly.
- [x] Accepted drafts become a local set that reviews offline with the server stopped; the drafts survive a browser restart; no request is made when nothing was pressed.
- [x] Draft quality checked on a few real notes (faithful to the text, no outside facts); evidence recorded with every gate not covered; nothing committed.
**Dependencies:** O5C.1 to O5C.7. **Scope:** M.

  Status: done with the gaps below. Evidence: [cloud drafts verification](../../verification/2026-11-14-cloud-drafts.md). Real Gemini/Groq calls with harmless sample text; credits, refunds, records, quality, cancel, offline, accepting the cards and reviewing them were all checked, and **no note or card text is stored in any ledger or run record**.
  **A real cancel exposed a flaw, now fixed:** the server charged the credit for cards the learner never received. The route now refunds when the browser has gone (status 499), covered by two new tests and confirmed live.
  **Open for you:** (1) ~~Gemini timed out after 35 s on every real call~~ fixed the same day: the model was overloaded (503 "high demand"); the engine now uses `gemini-2.5-flash` with a real timeout, and a live 10-card job took 8 s; (2) the provider terms for the keys in use are still unchecked (decision 6 gate); (3) running out of credits and a full multi-batch job were not run live (covered by tests and the database test); iPhone untested.

## Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Learner text goes to a provider whose terms allow training use | High | Decision 6: verified wording only, check the key's terms before launch, paid or no-training tier if needed |
| A crash leaves one reserved credit | Low | Reserve, call and settle in one request; the sweep refunds reserved `draft` rows older than 15 minutes; a learner who cancels is refunded by the route (verified live) |
| A lost response costs a credit | Low | One retry with a new attempt suffix; documented |
| Model returns bad or hostile text | Medium | Strict schema, limits, plain-text display, learner review |
| Provider free-tier limits or outages | Medium | Existing Gemini then Groq order; clear retryable error; local tools unaffected |
| Allowances too generous or too tight | Medium | Provisional numbers, easy to change in one table row; review against Pro pricing |
| Cost of heavy use | Low | Per-batch charge, 12,000-character cap, rate limit, pro-only paid fallback |

## Open questions

- Are the provisional allowances (free 10, pro 200 credits a month) acceptable, or should they match your pricing review?
- Which provider keys are configured for production, so the terms in decision 6 can be checked?
