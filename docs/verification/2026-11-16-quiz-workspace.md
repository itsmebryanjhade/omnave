# Practice quiz workspace polish: verification (2026-11-16)

## Changes
- **Editor (`ManualQuizEditor.tsx`):**
  - The header is a quiz-tinted card. It has an icon, a "Saved on this device" or "Unsaved changes" pill, and an "N attempts finished" pill. The attempt count used to be a loose line in `ManualQuizFlow`.
  - Questions are rounded-3xl cards with a numbered badge.
  - Save and Start quiz sit in a sticky pill bar that stays in reach while you scroll. On phones it sits above the bottom nav.
  - Start quiz is now the primary button.
- **Attempt (`ManualQuizAttempt.tsx`):**
  - A progress bar (`role="progressbar"`, "Quiz progress") shows how far through the quiz you are.
  - Choices use lettered A/B/C badges. The native radio is visually hidden but keyboard-usable.
  - After checking, the correct answer gets a check and a wrong pick turns amber.
  - Buttons are pills.
  - The result is a quiz-tinted card with a large percentage, a score bar, and the existing saved/temporary wording.
- **Shell fix found while verifying:**
  - `html`, `body` and `.pwa-safe-root` used `overflow-x: hidden`, and `<body>` had `overflow-y-auto`. Together these made non-scrolling scroll boxes, so `position: sticky` never stuck on phones.
  - Now `overflow-x: clip` (same visual clipping) and the body class is removed. Page scrolling is unchanged: the window still scrolls on phones and `#app-scroll` on desktop.

## Checks
- `tests/quiz-polish.test.mjs` was written first and failed 3/3. It now passes 3/3. `manual-quizzes` and `retheme` still pass.
- `tsc --noEmit` is clean. eslint shows 0 errors; the one warning (unused `BottomNav` in `app/layout.tsx`) was already there.
- Fresh-profile CDP run with an imported package holding a 3-question quiz (multiple choice, true/false, short answer):
  - 1440px: the header reads "Saved on this device | 1 attempt finished" and the footer is sticky.
  - Full attempt at 1440px: A on Q1 (wrong, shown amber, with Divergent checked), then False, then a self-graded "I got it". The result reads "67% | 2 correct out of 3 | Result saved on this device". Afterwards the count reads "2 attempts finished".
  - 390px: same flow and the same result. The sticky bar sits at y=686 of 844, one line high, above the bottom nav. No horizontal overflow and no console problems.
- After the shell change: the note workspace (390px, no overflow) and Home (390/900/1440/1920, no overflow) still pass.

## Follow-up: full width and one way back
- I removed the `max-w-3xl`/`max-w-5xl` caps and centring from the quiz editor, attempt and flow, so they fill the canvas like the other tabs.
- In the note workspace's Quiz tab, the "Return to note" link is gone. Use the tab strip, as with every other tab.
- The standalone quiz page now uses the round header back button instead of its own "Back to Study Desk" link.
- The attempt no longer repeats the quiz title under the page header. The heading stays for screen readers, and Edit quiz now sits on the progress row.
- A new test checks for no caps, no "Return to note", and the quiz page keeping the header back button. The quiz tests pass 10/10. A fresh-profile rerun at 1440 and 390 px got the same result (67%), with no overflow and no problems.
