# O3.3 local manual quizzes and durable attempts: verification

**Date:** 2026-11-13. **Automated:** 253/253 tests (7 new in `tests/local-quizzes.test.mjs`), `tsc` clean, `eslint` has no errors on `features/desk`. **Browser:** dev server (`localhost:3000`), headless Edge, fresh throwaway profile.

## What changed

- `features/desk/storage/quizLogic.ts` (pure): `normalizeQuiz` (the hosted service's rules: unique valid question IDs, up to 500 questions, 4,000-character limits, per-type option rules) and `buildQuizAttempt` (the score is computed from the saved quiz rather than trusted from the caller, records the attempted quiz version, requires every question answered and every short answer self-graded, idempotent by key).
- `features/desk/storage/quizStorage.ts`: the `QuizStorage` interface and `hostedQuizStorage`. Only the local store has `recordAttempt` and `countAttempts`.
- `features/desk/storage/localStudy.ts`: `createLocalQuizzes(libraryId)`; create (standalone or attached to a workspace, one quiz per workspace), get, revision-checked save (a quiz-only workspace is renamed with its quiz), attempts, attempt count. Each write is one IndexedDB transaction.
- `types.ts`: `QuizAttemptRecord`. `package.json`: `#quiz-logic` alias.
- `ManualQuizFlow`, `ManualQuizAttempt`, `ManualQuizEditor`: optional `storage` (default hosted), local wording ("Saved on this device"), attempt saving with retry, and an attempts counter. In hosted mode the result stays temporary, exactly as before.
- Landing and workspace controllers enable the quiz actions and hydrate saved quizzes in local mode, including the Quiz tab of a note workspace.
- `tests/manual-quizzes.test.mjs`: its source-text assertions updated to the new wiring (hosted default asserted).

## Results

| Check | Result |
| --- | --- |
| Create a quiz locally | "New practice quiz" in local mode: a multiple-choice and a short-answer question saved; one quiz row, version 1, and a quiz workspace named "Cell quiz" |
| Attempt | Answered both questions; "2 correct out of 2" with "Result saved on this device." |
| Double click on the last answer | One attempt stored, not two (one idempotency key per finished attempt; the save is started when the attempt finishes, not from an effect) |
| Cold restart | The quiz reopened with its title and "Attempts finished on this device: 1" |
| Edit after an attempt | Quiz went to version 2 and the workspace was renamed; the earlier attempt stayed unchanged with its original quiz version |
| Cloud requests | None |
| Rules | Invalid quiz shapes, stale revision, retry with the same and with different data, incomplete or unknown answers: covered by the pure tests |

## Defect caught on the way

An `onClick={advance}` handler would have received the click event as its new `grades` argument; TypeScript caught it and it was changed to `() => advance()`. Saving the finished attempt from a `useEffect` also tripped the project's lint rule and was moved into the finish handler.

## Not verified

- **Quota failure** on the quiz stores, **two tabs** editing one quiz, and a **failed attempt save followed by Retry** were not run in a browser.
- **Attaching a quiz to a note workspace** (the Quiz tab) is implemented and typed but was not exercised in a browser.
- **Offline production build** with this code (the run used the dev server); O3.10 repeats the cold-offline check.
- **Hosted mode** was checked only through the unit suite; no signed-in hosted quiz run.
- The Library does not list local quizzes yet (O3.5).
