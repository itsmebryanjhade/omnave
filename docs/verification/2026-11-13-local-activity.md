# O3.6 local activity ledger: verification

**Date:** 2026-11-13. **Automated:** 274/274 tests (6 new in `tests/local-activity.test.mjs`), `tsc` clean, `eslint` has no errors on `features/desk`. **Browser:** dev server (`localhost:3000`), headless Edge, fresh throwaway profile.

## What changed

- `features/desk/storage/localActivity.ts` (pure):
  - `buildActivity` merges flashcard review events and finished quiz attempts into one time-ordered list. A retry key counts once per kind (the earliest record wins), and records with no valid time are left out.
  - `listActivity` filters by range (`since` inclusive, `until` exclusive; an unreadable bound is ignored).
  - `dailyActivityCounts` groups by the device's local day (injectable for tests) into flashcard reviews, quiz attempts and a total, in date order, omitting empty days.
- `localStudy.ts`: `createLocalActivity(libraryId).load()` reads the two stores in one read-only transaction. It is attached to the local note store as `activity`.
- `package.json`: alias `#local-activity`.
- **No UI.** Progress (O6) consumes this. Nothing displays it yet.

## Design points

- The ledger is built **only** from event and attempt records, never from the current sets or quizzes. Events carry their own text snapshots and attempts carry their own results, so editing or removing a set or quiz does not change recorded history.
- Counting by retry key means a transfer, import or retry that replays the same records cannot inflate counts, time or streaks later.

## Results

| Check | Result |
| --- | --- |
| Real records | After a flashcard review (two ratings) and a quiz attempt in the browser, the module's `load()` returned 3 records: two `flashcard-review` and one `quiz-attempt`, in order |
| Repeat reads | Two loads were identical |
| Range and days | A one-hour range kept all three; the daily counts were `2026-11-13: 2 reviews, 1 attempt, total 3` |
| Edit an artifact | After a card in the reviewed set was edited (set version 2), the ledger returned the same records |
| Pure rules | Ordering, retry-key dedupe including replayed input, the range bounds, invalid times, day grouping and an empty ledger |

The browser check called the real `createLocalActivity` and `dailyActivityCounts` through the dev bundle's module cache, because no screen uses them.

## Not verified

- **Deleting** a set or quiz: the app has no delete operation for local flashcards or quizzes yet, so removal could not be exercised. By construction the ledger does not read those stores.
- **Day boundaries across time zones and daylight-saving changes:** the day function uses the device's local clock; only an injected fixed-day function was tested.
- **Large histories:** all records load at once; there is no paging or index.
- **Quota or storage-error behavior** of the read, and the production build, were not exercised.
- Summaries, notes and imports are not activity (reading and editing are deliberately excluded).
