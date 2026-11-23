# Flashcards workspace polish: verification (2026-11-16)

## Changes (`ManualFlashcardPreview.tsx`, `NoteWorkspaceController.tsx`)
- **Full width:** the `max-w-4xl` and `max-w-5xl` caps are removed, so the editor and review fill the canvas.
- **One way back:** the flashcard workspace shows the round header back button. The flow's own "Back to Desk" link renders only when `onBack` is passed, which is now optional. It is still passed on the Desk create flow and the preview page.
- **Editor:**
  - The header is a cards-tinted card with an icon and a card-count pill.
  - Each card is a rounded-3xl surface with a numbered badge and icon move/delete buttons; the labels show from `sm` up.
  - Save changes and Start review sit in a sticky pill bar, above the bottom nav on phones. Start review is the primary button.
  - The save badge shows in the bar from `sm` up, and on every width when the save failed or conflicted.
- **Review:**
  - One row holds the progress bar, "N of M rated" and Edit set. The set title stays for screen readers only.
  - The front of the card is white with a "Question · card N of M" chip; the back is the cards tint with an "Answer" chip. Text is larger.
  - Rating buttons are pills.
  - On phones the hint text moves under the Previous/Next row.
- **Finished review:** a cards-tinted card shows a "Rating breakdown" with how many cards were rated Again, Hard, Good and Easy. These come from the session's real events.
- Save, review and rating logic is unchanged.

## Checks
- `tests/flashcard-polish.test.mjs` was written first and failed 3/3. It now passes 3/3.
- `desk-flashcard-workspace`, `desk-preview-route` and `retheme` still pass.
- Full suite: 671 pass, 0 fail. `tsc` is clean and eslint `features/desk` is clean.
- Fresh-profile CDP run with an imported 12-card set, at 1440px and 390px:
  - The header back button is present and the old link is gone.
  - The footer is sticky: at 1440px its top is at 882 of 960, at 390px at 686 of 844, and it is one line (62px) high.
  - A full review rated the cards Good, Easy, Hard, Again in turn. The breakdown read "3 Again 3 Hard 3 Good 3 Easy".
  - No overflow and no console problems.
