# Summary workspace polish: verification (2026-11-16)

## Changes
- **Empty state (`ManualSummaryPanel.tsx`):**
  - A summary-tinted, rounded-3xl panel fills the workspace height (`min-h-[calc(100vh-260px)]`).
  - It has an icon, "No summary yet", a line on why writing it yourself helps, and a pill "Write a summary" button.
  - It still says that nothing is generated and no AI credits are used.
- **Out of date:** a rounded-3xl amber banner with "Keep as is" beside the text.
- **Delete summary:** now a quiet red text button with an icon, in a right-aligned "Summary actions" row. Before, it was a full button under the editor. Errors show in the same row. It still asks for confirmation first.
- **Editor hint:** `MarkdownNoteEditor` takes an optional `placeholder` prop, and notes keep their default hint. The summary passes its own hint: "Sum up the main ideas in your own words. Tip: a few short bullet points…". Before, it showed the note's "Term :: Definition → flashcard" tip, which does not apply to summaries.
- The editor reuses the note card from the note polish: pill toolbar, live stats footer, full height.

## Checks
- `tests/summary-polish.test.mjs` was written first and failed 3/3. A 4th test for the placeholder was added later. It now passes 4/4.
- `local-summaries`, `note-polish`, `desk-ui-contract` and `retheme` still pass.
- Full suite: 674 pass, 0 fail. `tsc` is clean and eslint `features/desk` is clean.
- Fresh-profile CDP run on note `…2100`:
  - 1440px empty state: tinted panel and no overflow.
  - "Write a summary" opens the editor with the summary hint.
  - Typing with real keyboard input (`Input.insertText`) autosaved as "Saved on this device". The footer read "18 words · 1 min read · 1 heading", and the text was still there 4.5s later.
  - 390px empty state: fills the screen with no overflow. No console problems.
- **Not checked in the browser:** the out-of-date banner (it needs a note edited after its summary) and the delete confirmation.
