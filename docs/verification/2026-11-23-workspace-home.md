# Workspace alignment, steps 1 and 2: shared kit and Home (2026-11-23)

Plan: docs/design/DESIGN_SYSTEM.md section 15. Tracked by `tests/workspace-alignment.test.mjs`, written before any change: 7 tests at first, 4 more added for Home.

## Step 1: shared kit (`components/ds/`)
- **New `buttons.ts`:** `PILL_PRIMARY`, `PILL_SECONDARY`, `PILL_GHOST`, `PILL_DANGER`, `PILL_LARGE` (rounded-full, 44 px, focus ring).
- **`PageHeader`:** brand-purple semibold eyebrow and a balanced `h1`.
- **Tiles:** `ActionTile` and `PlaceholderTile` corners go from 18 px to 24 px (`rounded-3xl`).
- **Filter chips:** the active chip is a lavender pill (`--ux-notes-bg` / `--ux-notes-ink`) instead of solid ink.
- **New `EmptyPreview`:** a faded, decorative sample labelled "Example", then a heading, one line of help and an optional action.
- Screenshots show Home, Library and Progress picking these up automatically.

## Step 2: Home (`DeskLanding.tsx`, `HomeStats.tsx`)
- **Buttons:** the main pills use `PILL_PRIMARY`. The "Start" button on the peach review card is a white `PILL_SECONDARY` instead of a solid black square, so brand purple stays the one main action.
- **Header depth:** one lavender glow behind the header, plus a faint dot grid from 768 px (it showed as stray dots on phones). Both are `aria-hidden` and sit only behind the header.
- **Empty Recent list:** an `EmptyPreview` with two ghost rows (Cell structure / Flashcards, Photosynthesis notes / Note). It has no button of its own, because the "Get started" card above already offers "Write a note"; two identical main buttons would break the one-main-action rule.
- **Entrance motion:** the overview, main row and Recent list rise in with `.ds-rise` (8 px, 320 ms, staggered 60 and 120 ms). It is off under reduced motion.

## Checks
- All kit and Home alignment tests pass. Two remain failing on purpose: leftover square buttons in other screens, and the Attached sources card.
- Full suite: only those 2 fail. `tsc` is clean, and eslint on the changed files is clean.
- **Browser** (fresh profiles, dev server on port 3001):
  - Home with data at 1440 and 390 px; no overflow.
  - Reduced motion: `.ds-rise` animation is `none`.
  - Empty Home at 1440 and 390 px: the Example label shows, and the only buttons in Recent are the filter chips. No console problems.

## Step 3: Library (`LocalLibraryView.tsx` and the backup and transfer panels)
- **Buttons:** every button in the Library, `PortableImportPanel`, `PortableExportControls`, `AccountTransferPanel`, `TransferSendPanel` and `TransferInboxPanel` uses the shared pills. "Select items to export" turns into a primary pill while you are selecting. The transfer toggle may wrap onto two lines on phones; on a 375 px screen it used to stick out of its card.
- **Empty Library:** an `EmptyPreview` with three ghost rows and "Go to Home". A search with no results stays a plain message with "Clear search and filters".
- **Back up or move:** two matching cream halves, "Import a package" and "Move between devices", each with an icon, a title and one line of help. They are equal height with their buttons on one line. When account transfer opens, Send and Fetch take a full-width row underneath, side by side and equal height. The import preview for a downloaded package gets its own row only while it shows.
  - `AccountTransferPanel` gains an optional `frame` prop that wraps its toggle. Behaviour is unchanged: no request until a button is used.
- **Spacing fix:** these panels used `space-y-*`, but the `m-0` on their headings and paragraphs cancelled it, so text and buttons touched. They now use flex gaps. Each heading sits 4 px above its description. The inbox's empty live region no longer adds space at the bottom.
- **Motion:** the overview, table and backup card rise in with `.ds-rise` like Home.
- `tests/transfer-ui.test.mjs` now accepts the shared pill as the 44 px tap target.

### Checks
- 4 new Library alignment tests pass.
- Full suite: 798/800. Only the 2 planned failures remain: square buttons in other screens, and Attached sources. `tsc` is clean.
- **Browser** (port 3001, empty Library):
  - 1420 px with the transfer section open: every visible button is a 44 px pill. Send and Fetch cards are equal height, with their buttons on the same line.
  - 375 px: no horizontal overflow, and both halves stay inside the card.

## Step 4: note workspace (`/desk/[workspaceId]`)
- **Attached sources:** one row instead of a tall card with three lines of mixed small print. It has an icon, the title, one line of help and the button.
  - With no sources the help line reads "None yet. Attach notes or documents from this device's Library as reference text; nothing is generated." With sources it reads "Text copies saved on this device for reference. Detaching keeps the original."
  - The button says "Add sources" or "Manage sources".
  - The save-status live region stays mounted, but it only takes space while it has something to say.
  - On phones the button drops below the text.
  - The card lost its extra `mb-5`, so the gap above the tabs matches the rest.
- **Editor header:** the title has its own full-width row, so it is no longer cut off at desktop width. Formatting sits on the left of the next row; save status and Edit/Preview sit on the right and stay together on phones.
- **Study tools:** every button is the same full-width white pill on its tint: Make flashcards, Open quiz, Generate quiz with AI, Open summary, Generate summary with AI, Export note backup and Restore from backup. The solid black "Open quiz" is gone.
- **Empty Flashcards tab:** an `EmptyPreview` with two ghost cards (Chlorophyll, Stomata), "No flashcard sets yet" and "Return to note", replacing a dashed box with one line of text.
- **Buttons everywhere else in the workspace use the shared pills:** flashcard drafts, cloud drafts, note backup, sources, source artifacts, the not-found and retry screens, the upload status row, the "Not created yet" fallback (was black) and the save Retry. Inner boxes and fields move from 8 px to 12 px and from 12 px to 16 px corners.
- **Not changed, on purpose:** the empty Summary still fills the workspace. `tests/summary-polish.test.mjs` records that as an earlier decision.
- **Tests:**
  - 3 new note tests, and the Attached sources test is rewritten to check layout instead of Codex's wording.
  - `tests/desk-ui-contract.test.mjs`: the old "title beside status at lg" check is now "the title row comes before the feedback row".

### Checks
- Full suite: 802/803. Only the planned square-button sweep still fails, on `ProgressView.tsx` and `UploadMaterialPreview.tsx`. `tsc` is clean.
- **Browser** (fresh profile with imported records, port 3001): Note, Summary, Flashcards and Quiz tabs at 1440 and 390 px. No overflow, no console problems.
- **Known gap:** on phones a long note title is still cut off in its single-line field.

## Step 5: study tools and generation flows
- **Problem:** an imported PowerPoint made "Make flashcards" expand inside the narrow study tools column. The source tracker, every draft card (each with its own "Recorded sources" dropdown), the AI options and the Create button all stacked into one very long column. The AI quiz and summary panel opened above the whole page with native `<select>` menus and `<details>` triangles.
- **Study tools column:** it only holds buttons now: Make flashcards, Open quiz, Generate quiz with AI, Open summary, Generate summary with AI, and backup.
- **Full-width flows:** each opens in its own tab inside a new `Studio` frame (icon, title, close, sticky action bar). The quiz and summary editors stay mounted underneath while the flow is open, so nothing unsaved is lost.
- **Flashcards:**
  - Two `ChoiceTiles`: "From your note" (free and offline) and "Write with AI" (online, uses credits).
  - "From your note" scans only when "Make flashcards from this note" is pressed.
  - Review is a two-column card grid with Include all, Leave all out and Start over. The cloze and skipped lines sit behind disclosures. Set title and Create sit in the sticky bar.
  - Source revisions show once at the top instead of on every card.
- **AI flashcards:** card count is a `Segmented` control (10 to 50, credits shown under each). Unreviewed AI drafts appear at the top. The confirm step shows the quote lines and the exact text behind a disclosure.
- **AI quiz and summary:** the question count, difficulty and summary style are `Segmented`; question types are `ToggleChip`s. The source picker shows selectable source cards with a character meter. Each card's text to send sits behind a disclosure that opens by itself when an excerpt is needed.
- **Quiz editor:** question type and difficulty are `Segmented` instead of native menus. This also applies to AI quiz review.
- **Regeneration panel:** both `<details>` become `Disclosure`s, and its buttons use the shared pills.
- **Unchanged:** credit checks and sending still happen only behind their buttons, the drafts-recovery paths are kept, and nothing is created until Create or Accept.
- **Tests:**
  - New `tests/study-studio.test.mjs` (8 tests: the 4 controls, the study tools column, the studio wiring, the flashcard flow, and no `<select>` or `<details>` in 7 flow files).
  - Updated: `tests/workspace-redesign.test.mjs` (study tools take `onMakeFlashcards`) and `tests/cloud-draft-ui.test.mjs` (the count control's label needle).

### Checks
- Full suite: 810/811. Only the planned square-button sweep still fails (`ProgressView`, `UploadMaterialPreview`). `tsc` and eslint on the changed files are clean.
- **Browser** (fresh profile, a note with 3 `Term :: Definition` lines, 1440 and 390 px):
  - Make flashcards switches to the Flashcards tab, and nothing is scanned first.
  - The scan finds 3 cards in the grid.
  - Write with AI shows the count pills; pressing "Write cards with cloud AI" while signed out shows "You are not signed in…" with a Sign in link.
  - Generate quiz and summary open in their tabs.
  - There are 0 `<select>` or `<details>` in the page, and the quiz editor has 2 radio groups.
  - No console problems.
- **Online:** the user ran an AI generation while signed in on 2026-11-23 and reported it working. I did not watch that run.

## Step 6: flashcard sets and quizzes
- **Audit:** the editor, review, done, question, feedback and result screens already used the kit tints, pills and cards. Two problems were left:
  - "Regenerate selected content" floated as a lone pill between the page header and the editor.
  - The Attached sources card stayed on top during a flashcard review and a quiz attempt.
- **Regenerate button:** it is now a small white pill inside the tinted header, next to the card count (flashcards) or the save and attempt chips (quizzes, via a new `headerAction` slot on `ManualQuizEditor`).
- **Attached sources:** `ManualFlashcardFlow` and `ManualQuizFlow` report their mode through `onModeChange`. The standalone set and quiz pages show Attached sources only while editing.
- **Tests:** 2 new tests in `tests/study-studio.test.mjs`.

### Checks
- Full suite: 812/813. Only the planned square-button sweep still fails. `tsc` is clean.
- **Browser** (the existing `flash.mjs` and `quiz.mjs` probes in fresh profiles, 1440 and 390 px):
  - Flashcards: a full review finishes (3 Again, 3 Hard, 3 Good, 3 Easy).
  - Quiz: an attempt finishes (67%, 2 of 3).
  - The sources card is absent during the attempt.
  - No console problems.

## Step 7: Progress (and the last square buttons)
- **Audit:** Progress already used the kit header, stats, cards and table. Three gaps:
  - The empty state was a plain card with a square button.
  - Nothing rose in like Home and Library.
  - The activity chart had no numbers to read.
- **Empty state:** an `EmptyPreview` with a faded sample week of bars and a `PILL_PRIMARY` "Go to Home".
- **Motion:** the overview, chart row and Study days table rise in with `.ds-rise` (staggered 60 and 120 ms; off under reduced motion).
- **Chart:** in the 7-day range each day with activity shows its count above the bar. The 30-day range stays unlabelled to avoid clutter. Bars scale to 124 px so the label fits.
- **Upload preview:** "Back to Desk" and "Upload and convert" use the shared pills.
- **Tests:** 2 new Progress tests. The planned "no square buttons left" sweep now passes.

### Checks
- Full suite: 815/815, the first fully green run of this alignment work. `tsc` is clean.
- **Browser:**
  - Progress with records at 1440, 900, 1920 and 390 px, plus the 30-day range: no overflow, and the counts show.
  - Empty Progress at 1440 and 390 px: the Example label shows, "Go to Home" is a pill, and there is no overflow.
  - No console problems.

## Step 8: regenerate selected content, review and apply (Codex feature)
- **Before:** one long bordered box held a checkbox list, the source picker, a "Load latest" button, the request field and a cost button, stacked in a single column. The review step was a second plain section. Both had only been given pills and disclosures in step 5.
- **Choose:** a `Studio` tinted by the material (peach cards, rose quiz, green summary) with three numbered steps:
  1. A two-column grid of selectable items with a running "N of 10 selected", or the summary passage to select.
  2. Sources, using the picker with its visible legend hidden because the step already has a heading.
  3. An optional change request.
  The sticky bar shows the count, "up to 1 AI credit" and "Review regeneration cost". Saved replacement drafts and any received-but-unsaved replacements show at the top.
- **Review:** a `Studio` titled "Review replacements". Each card or passage shows "Before" (struck through, read-only) beside an editable "Replacement" (stacked on phones). Save draft edits and Apply sit in the sticky bar. Quizzes keep the quiz editor, with the original questions behind a "Before" disclosure.
- **Unchanged:** attached sources still start unticked, so nothing is sent until the learner ticks one; otherwise the panel says "Choose one to five different saved sources". Credit check, generation, saving the received draft, version-checked edits and apply all keep their existing calls.

### Checks
- Full suite: 816/816. `tsc` and eslint are clean. A new test in `tests/study-studio.test.mjs` covers both studio views.
- **Browser:** a fresh profile with sample allowance and regeneration replies (the same approach as `tests/selected-regeneration.browser.html`; no provider and no credits), at 1440 and 390 px:
  - Attach the note to a 12-card set, pick 2 cards, tick the source, review the cost, then confirm. That made 1 sample request.
  - The review shows Before and Replacement. Apply changed card 1 to "Updated energy question" and left card 3 as "Term 3".
  - No console problems.
- **Not exercised:** the quiz and summary variants of regeneration in the browser. They share the same code, but I didn't click through them.
