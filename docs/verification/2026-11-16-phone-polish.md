# Phone layout audit and fixes: verification (2026-11-16)

## Audit (390×844, fresh profile with a 1-note / 12-card / 1-quiz package)
I took full-page captures of Home, Library, Progress, the note workspace (Note, Summary and Quiz tabs), the flashcard set, the quiz editor, the quiz attempt and Settings. For each page an automated pass checked three things: horizontal overflow, controls off-screen, and tap targets under 40px.

| # | Where | Problem |
|---|---|---|
| 1 | Note editor header | Four stacked rows (title, Saved badge, Edit/Preview, toolbar); title cut off |
| 2 | Home, Create tiles | Labels wrapped to 3 lines ("New / practice / quiz") |
| 3 | Home and Library filter chips | Ran off the right edge ("Flashc"); flagged off-screen at 288–486px |
| 4 | Library "Back up or move" | Title and caption squeezed side by side ("Back up or / move") |
| 5 | Home stat cards | Captions cut with an ellipsis ("1 note, 0 documents, …") |
| 6 | Quiz and flashcard save bars | Fixed `bottom-24` ignored the bottom nav's safe area, so they floated with a gap on real phones (user screenshot) |
| 7 | Flashcard editor | About 400px per card, so the page was very long |

No horizontal overflow and no small tap targets inside the app pages. The Settings flags came from the public landing page, which a signed-out fresh profile is redirected to.

## Fixes
- **`components/ds/dashboard.tsx`** (shared, so Home, Library and Progress all benefit):
  - `ActionTile`: icon above the label on phones, side by side from 640px.
  - `FilterChips`: wrap instead of scrolling off-screen.
  - `StatCard` captions: `line-clamp-2` instead of `truncate`.
  - `Card` header: wraps, so actions and captions go under the title.
- **`MarkdownNoteEditor.tsx`:**
  - Title is `text-xl` on phones and `text-2xl` from 640px.
  - The save status and Edit/Preview share one row that doesn't wrap. Edit/Preview show only their icons on phones; the aria-labels are unchanged.
- **`ManualQuizEditor.tsx` and `ManualFlashcardPreview.tsx`:** sticky bars at `bottom-[calc(100px+env(safe-area-inset-bottom))]`, which is just above the 88px bottom nav plus the safe area. `md:bottom-4` is unchanged.
- **Flashcard textareas:** `min-h-[80px]` on phones, 104px from 640px.

## Checks
- `tests/phone-polish.test.mjs` was written first and failed 7/7. It now passes 7/7. One check was widened after the tile gained a comment line.
- Full suite: 693 pass, 0 fail. `tsc` is clean.
- Re-capture of the same pages at 390px:
  - No off-screen controls.
  - Create tiles form a clean 2×2 grid.
  - Chips wrap.
  - Stat captions show in full.
  - "Back up or move" has its title on its own line.
  - The note header has one row fewer.
- **Not covered:** a real iPhone with a home-indicator safe area. The calc uses `env(safe-area-inset-bottom)`, which is 0 in the emulator. Also not covered: Settings and Profile while signed in.
