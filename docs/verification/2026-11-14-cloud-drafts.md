# O5-C cloud flashcard drafts: verification (O5C.8)

**Date:** 2026-11-14. **Gates:** 506/506 tests, `tsc` and `eslint` clean. **Environment:** the dev server (`localhost:3000`) against the hosted Supabase project (marked PRODUCTION), the in-app browser pane signed in as the project owner, and headless Edge profiles for the signed-out and offline checks. **Real provider calls were made** (Gemini, then Groq) with harmless sample text about photosynthesis, never private notes. The paid fallback (OpenAI) is disabled by the unset `AI_ALLOW_PAID_FALLBACK` flag and was not used.

## Results

| Check | Result |
| --- | --- |
| The allowance on the hosted project | `get_usage_summary` reports `drafts` (limit 10, consumed 0, reserved 0) |
| The confirm screen, signed in | Shows the cloud notice, "up to 1 credit and write up to 10 cards", "You are charged only for batches that finish", "You have 10 credits left", and the exact text behind a disclosure |
| A real 10-card job | 10 cards saved on the device in one batch; 43 s end to end (see Findings) |
| Credit accounting | Ledger: one `draft` row, `CONSUMED`, 1 unit, key `<job>:0:1`; the allowance then read consumed 1, remaining 9 |
| Server records | Two run records, stage `assessments`, prompt version `draft-cards-v1`: Gemini `PROVIDER_TIMEOUT` after 35 s, then Groq `SUCCEEDED` in 2.1 s (486 input tokens, 1,257 output tokens, estimated cost about $0.0004). Quality record: requested 10, returned 10, kept 10, dropped none. **No note or card text appears in any ledger or run record** (searched for the sample's distinctive words) |
| Draft quality | All 10 cards were faithful to the supplied text: definitions, the two stages and where each happens, the equation, limiting factors, stomata. No outside facts, no duplicates, plain text |
| Cancel during a real batch (before the fix) | The UI stopped at once with the right message, but the server finished the batch and **charged the credit for cards the learner never received** |
| Cancel during a real batch (after the fix) | Same UI; the server saw the disconnect, **refunded** the credit (`REFUNDED`, no `consumed_at`) and returned no cards |
| Offline | A clear message ("You are offline. Go online…") and **no request at all**; the note and the rules-based drafts stayed usable |
| Signed out (O5C.7) | A clear "not signed in" message; only the allowance was requested; no text sent |
| Accepting AI drafts | The 10 saved cards loaded into the review list, became one local set, and the saved job was removed |
| Reviewing that set | 10 of 10 cards reviewed, ratings stored, **0 requests to the account or the AI service** |
| Final allowance | 2 credits consumed (the good job and the pre-fix cancel), 1 refunded, 8 remaining |

## Fix made during this task

The first real cancel showed the weakness predicted in the plan: the server did not notice the learner had gone and charged for undelivered cards. `generateDraftBatch` now takes the request's abort signal: a request cancelled before reserving reserves nothing, and one cancelled while the batch is written is refunded and returns no cards (status 499). Two new tests cover both; the live check above confirms it. The client message now says the batch was stopped and "may still be charged if it had already finished", because a cancel that arrives after the server has already settled cannot be undone.

## Findings that need your attention

1. **FIXED (see the follow-up below).** Gemini timed out on every real call (2 of 2, 35 s each), so every batch waited about 35 seconds before Groq answered in about 2. The engine's fallback worked, but a 10-card job takes about 40 s and a 50-card job about 3.5 minutes. Check the Gemini key, tier and the model name in `lib/ai-engine.ts` (`gemini-3.7-flash`), or lower the timeout or put Groq first for drafts. I did not change the engine's provider order.
2. **Provider terms are still unchecked.** Free tiers of some providers allow inputs to be used to improve their products. Until you have checked the current terms for the Gemini and Groq keys in use, the app only claims that the text is sent to an AI provider and that Omnave does not keep it. Use a paid or no-training tier if the terms require it.
3. **Test data left on your project:** three `draft` ledger rows (two consumed, one refunded) and the run records, all counts only, for the signed-in account.

## Not verified

- **Running out of credits live.** It would need 8 more provider calls. It is covered by the database test (the 11th credit is refused by the draft limit), the route tests (402, nothing generated) and the client tests (the job stops and keeps finished batches); the confirm screen already disables Send when no credits remain.
- **A multi-batch job to the end** (only one batch completed; a second was cancelled), and partial-job behavior with a real provider failure.
- **A provider returning bad cards.** Only the hostile cases in the unit tests; the real replies were clean.
- **iPhone Safari and any real phone,** a very slow network, and the Free-versus-Pro difference in providers (only the free path ran).
- Reduced motion for the progress bar (checked in source only).

## Follow-up: Gemini timeouts fixed (same day)

**Cause, measured with minimal real calls to the same key:** the key and the model list were fine (the list answered in 0.4 s and includes `gemini-3.7-flash`), but the model the engine used did not answer: `gemini-3.7-flash`, `gemini-3.8-flash` and `gemini-flash-latest` gave no answer in 25 s, and 3.7 with thinking switched off returned **503 "high demand"** after 2.7 s. `gemini-3.5-flash` took 20 s. **`gemini-2.5-flash` answered in 1.6 s.** The Gemini SDK retries 503s on its own, so the overloaded model looked like a hang until the engine's own 35 s timer gave up; that timer only stopped waiting and did not cancel the request.

**Changes (`lib/ai-engine.ts`, `features/desk/server/draftEngine.ts`):** Gemini now uses `gemini-2.5-flash`; its client has a real, cancelling timeout and a single attempt, so a busy model hands over to Groq at once; every provider call honours a per-request `timeoutMs` (default unchanged at 35 s); flashcard drafts allow 20 s. Four source-contract tests in `tests/ai-engine-gemini.test.mjs`; 510 tests in total, `tsc` and eslint clean.

**Live check afterwards:** a real 10-card job took **8.1 s end to end (was 43 s)**; the run record shows Gemini `gemini-2.5-flash` succeeded on the first attempt in 5.2 s (302 input and 277 output tokens, 9 cards kept of the 10 requested, none dropped by validation), with no fallback and no note or card text in the record.

**Side effect to know about:** the same engine writes the study-kit overview and quiz generation, so those now also use `gemini-2.5-flash` with one attempt per provider before falling back to Groq. That should make them faster too, but their output was not re-checked here.
