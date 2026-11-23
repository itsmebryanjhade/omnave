# Home dashboard polish (2026-11-15)

## What changed
- **Header row:** date line and "What will you study today?" on the left; the On this device / Cloud Library switch moved here (compact, its explanation kept for screen readers).
- **Overview strip** (`features/desk/components/HomeStats.tsx`, replaces the right column): four cards with real numbers from this device: *On this device* (items, with notes, documents and quizzes), *Ready to review* (cards in the latest set, with Start), *This week* (study actions with a mini bar chart and a text alternative), *Streak* (days, hideable). Four across from 1280 px, two by two below that, including phones. Nothing is shown for Cloud Library mode.
- **Main row:** the Continue card (or a *Start your first note* card on a first visit) beside a compact *Create* card with four tinted actions in a 2 by 2 grid and the import privacy line.
- **Recent table:** one card with the filter chips in its header, column headings (Name, Type, Last edited), tinted type chips and a row per item; phones get a two-line list.
- **Removed from Home:** the profile card and the account card. The sidebar already shows your account, and the storage switch now sits in the header. The cloud study-kit count is no longer on Home.
- `libraryTotals` and `plural` added to `features/desk/homeModel.ts`.

## Evidence
- Tests first (`tests/home-dashboard.test.mjs` new; outdated right-column tests removed): 634 pass, `tsc` clean, 0 lint errors.
- Fresh-profile run with imported data at 1440, 1920, 900 and 390 px: overview reads 4 items / 12 cards ready / 7 study actions / 3 days; Recent table with 4 rows; no horizontal overflow; no console errors. A cut-off review line on phones was found in the screenshots and fixed.

## Not checked
Your own signed-in pane, Cloud Library mode, the Start review and Hide buttons by hand, keyboard order, reduced motion.

## Library on the kit (2026-11-16)
- `/desk/library` now uses the dashboard kit: `PageHeader` ("Library", with Select items to export and Select all shown), a `StatGrid` of Notes, Documents, Flashcards (cards in N sets) and Quizzes from `libraryTotals`, a `TableCard` with filter chips, a search field and Name / Contents / Last edited columns (kind icon and tinted content chips via new `libraryKind`), and a `Card` "Back up or move" holding import and account transfer. While selecting, the export controls open at the top of the table and rows show checkboxes.
- Copy change: the empty state's button now says "Go to Home".
- Evidence: tests first (`tests/library-dashboard.test.mjs`), 645 tests pass, `tsc` clean, no lint errors. Fresh-profile run with imported data at 1440, 1920, 900 and 390 px: no overflow; Notes filter showed 1 item; searching "tectonics" found the quiz; selection showed 4 checkboxes and the export panel; no console errors.
- Not checked: a real export or import from this layout, account transfer while signed in, keyboard order.
