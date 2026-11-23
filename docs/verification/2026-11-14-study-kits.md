# Study-kit generation after the Gemini changes: verification

**Date:** 2026-11-14. **Gates:** 518/518 tests, `tsc` clean, eslint with no errors. **Method:** a temporary authenticated route (since deleted) called the same engine functions a study kit uses, `generateOverview` and `generateAssessments` (25 flashcards and 25 questions, the free-plan size), on a sample text of about 3,500 characters with the real providers. The full path (upload, job queue, credits, database writes) was **not** run, so no study-kit credits were used and no files or materials were created. Run records were read back read-only.

## Why this was checked

The Gemini fix switched the engine to `gemini-2.5-flash` with a real timeout. Study kits share that engine, so they changed too.

## Results before the fixes made in this task

| Call | Outcome |
| --- | --- |
| Overview | Gemini 2.5-flash succeeded in 11 s (2,552-character summary) |
| 25 + 25, first try | Gemini failed after 33 s with a "retryable HTTP error", then Groq failed |
| 8 + 8 | Gemini answered, but the app's own quality check threw the answer away: `QUALITY_INVALID_QUIZ_EXPLANATION_3`, then Groq failed |
| 25 + 25 with a 120 s limit | Succeeded in 32 s (25 cards, 25 questions, difficulty 7 / 12 / 6) |
| 25 + 25 again | Gemini answered after 48 s, thrown away: `QUALITY_INVALID_QUIZ_EXPLANATION_6`, then Groq failed |

Of four calls where Gemini returned an answer, two were rejected by the app, and one was cut off by a deadline the previous change had introduced.

## Two causes, both fixed

1. **My earlier timeout change.** The Gemini SDK sends its timeout to the server as a deadline. With the 35 s default, the server stopped a 50-item answer at about 33 s, just short of the time it needed. `generateAssessments` now allows 90 s (`lib/ai-engine.ts`); the overview keeps the default because it answers in about 11 s.
2. **A false positive in the quality check.** The check treated the words "option a" to "option d" as a sign of a template left in place, and applied that to every field, including the explanation. The prompt asks explanations to say why a tempting wrong answer is wrong, so models write "Option B is incorrect because…", and one such sentence rejected all 50 items. The "Option A"-style test now applies only to an answer choice that is nothing but a label; real placeholders ("placeholder", "description not generated", "correct answer explanation") are still refused everywhere. The checks moved unchanged except for this rule into `lib/ai-validation.ts` (re-exported from the engine) so they can be tested: 7 tests in `tests/ai-validation.test.mjs`, plus one more in `tests/ai-engine-gemini.test.mjs`.

## Results after the fixes

Three 25 + 25 calls started together all succeeded with Gemini 2.5-flash on the first attempt, in 47 to 57 s (single calls earlier: 32 to 48 s), each with 25 flashcards and 25 questions and a sensible difficulty mix (6 to 8 easy, 12 to 13 moderate, 5 to 7 hard; the prompt asks for about 25 / 50 / 25). The run records show Gemini `SUCCEEDED` at attempt 1 with about 4,800 to 5,900 output tokens and no fallback.

## Still open

- ~~**The Groq fallback never works for these calls.**~~ **Fixed in the Groq investigation below.** Original note: Every Groq attempt for the overview and the quiz calls failed with `json_validate_failed` ("Failed to validate JSON", empty generation), here and in the October history. So when Gemini fails, study kits fail; there is no real second provider. This needs its own investigation (probably the strict JSON schema with `openai/gpt-oss-20b`).
- **A study kit takes up to about a minute** for its quiz call (the overview adds about 11 s). The job-queue step and the host must allow a function that long; that limit is not known here.
- **Not tested:** the whole pipeline with a real PDF and database, the Pro path (several chunks in parallel, 80 + 80 items), a 60,000-character overview, and answer quality beyond a spot check of the counts and difficulty mix.
- **A silent gap noticed on the way:** the engine ignores a failed run-record insert. A non-UUID correlation ID made my first runs unrecorded without any error. Production code uses real IDs, so this only matters for ad hoc calls.

## Follow-up: the Groq fallback investigated and fixed (same day)

**What the real calls showed.** Groq accepted the app's exact strict JSON schemas in simple tests (3 + 3 items, and the overview), so the schema was not the problem. With the app's real prompts, the overview worked but every quiz call (8 + 8 and 25 + 25) failed with `json_validate_failed` and an **empty** generation. The same 25 + 25 prompt with `reasoning_effort: "low"` **succeeded in 5 s** (25 flashcards, 27 questions, 18 reasoning tokens); with the default depth it failed again, so the model's default thinking was ending in an empty answer.

**Fix:** the Groq call in `lib/ai-engine.ts` now sets `reasoning_effort: "low"` (the task is extraction, not reasoning). One source-contract test added; 519 tests in total, `tsc` clean, no lint errors.

**Proved inside the app:** with Gemini switched off for the call (temporary route, since deleted), the engine used Groq alone: the overview returned in 1.6 s, and the study-kit quiz call returned valid output in 3.3 s.

**Limits that remain:**
- **Groq may return fewer items than asked.** Here the quiz call returned 26 flashcards but only 10 questions (all easy or moderate, none hard) when 25 were requested, from a shorter text. The checks do not count items, and the study-kit pipeline requires at least 60 percent of the target (15 of 25), so in that case the kit would still be rejected. So Groq is now a real second chance, not a full substitute for Gemini.
- **Your Groq plan allows 8,000 tokens a minute and 1,000 requests a day** for the two models you can reach (`gpt-oss-20b` and `gpt-oss-120b`; the Llama models returned 404). A 25 + 25 call uses about 5,000 tokens, so two such calls in the same minute will be refused with a rate-limit error. The Pro path (several chunks in parallel) cannot fall back to Groq under that limit.
- The 120b model, other Groq settings, and a count-aware retry were not tried.
