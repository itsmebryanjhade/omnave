# O3.4 local manual summaries: verification

**Date:** 2026-11-13. **Automated:** 259/259 tests (6 new in `tests/local-summaries.test.mjs`), `tsc` clean, `eslint` has no errors on `features/desk`. **Browser:** dev server (`localhost:3000`), headless Edge, fresh throwaway profile.

## What changed

- `features/desk/storage/summaryLogic.ts` (pure): `normalizeSummaryInput` (same title and text limits as notes, blank title becomes "Summary"), `buildSummary`, `isSummaryOutOfDate`, `markSummaryCurrent`.
- `features/desk/storage/summaryStorage.ts` and `localStudy.ts` (`createLocalSummaries`): one summary per workspace; `getForWorkspace` (computes `outOfDate` in the same transaction), `create`, revision-checked `save`, `keepAsIs`, `remove`. Each is one IndexedDB transaction.
- `types.ts`: `ManualSummary` and `ManualSummaryView`. A summary records the note ID and note revision it was written against; the `summaries` store was already created in schema v2.
- `ManualSummaryPanel.tsx`: empty state, the existing Markdown editor driven by the existing autosave (a summary is presented to it as a note-shaped record), an "Out of date" banner with **Keep as is**, and **Delete summary** (confirmed).
- `DeskWorkspace.tsx` gains an optional `summary` slot; `NoteWorkspaceController.tsx` fills it in local mode. `MarkdownNoteEditor.tsx` gains optional `titleLabel` and `contentLabel` (defaults unchanged) so the summary fields are announced as "Summary title" and "Summary text".
- `tests/desk-ui-contract.test.mjs`: its label assertions now check the default labels and that they are bound.

## Behavior decisions

- **Out of date means the note moved past the revision the summary was written against.** Editing the summary does not clear the label; only **Keep as is** (or deleting) does, so fixing a typo cannot silently hide that the note changed.
- A summary is never regenerated or overwritten. There is no AI, rules, or extraction in this task, and it spends no credits.

## Results

| Check | Result |
| --- | --- |
| Empty state | Summary tab on a note showed "No summary yet" and a "Write a summary" button |
| Write and save | Typed a summary; "Saved on this device"; stored with the note revision it was written against |
| Note edited afterwards | "Out of date" banner appeared; the summary text and revision in the database were unchanged |
| Keep as is | Banner gone; the stored linked-note revision moved, the summary text and revision stayed the same |
| Cold restart | Summary text reopened intact, not out of date |
| Edit note again, then Delete summary | Out of date again, then deleted; the empty state returned and the store held 0 summaries |
| Cloud requests | None |

## Not verified

- **Quota failure** on the summaries store, **two tabs** editing one summary, and a failed save with Retry were not exercised in a browser.
- **Keyboard and screen-reader pass** on the new panel, and the browser `confirm` dialog used by Delete (it was stubbed in the test; the real dialog was not clicked).
- **Offline production build** with this code (the run used the dev server); O3.10 repeats the cold-offline check.
- **Summaries for flashcard-only or quiz-only workspaces:** the Summary tab only exists on note workspaces, and uploaded documents arrive in O3.8.
- **Hosted mode** has no summary storage and is unchanged; only the unit suite covers the shared-component changes.
