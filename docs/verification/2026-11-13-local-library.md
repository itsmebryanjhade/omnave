# O3.5 local Library and search: verification

**Date:** 2026-11-13. **Automated:** 268/268 tests (8 new in `tests/local-library.test.mjs`, 1 added to `tests/offline-desk-routing.test.mjs`), `tsc` clean, `eslint` has no errors. **Browser:** dev server (`localhost:3000`), headless Edge, fresh throwaway profile.

## What changed

- `features/desk/storage/localLibrary.ts` (pure): `buildLocalLibraryEntries` (one item per stored workspace with note, document, card and quiz counts), `searchLocalLibrary` (filter chips, every query word must match in any order, case and diacritic insensitive, newest first with a stable tie-break), `normalizeSearchText`.
- `localStudy.ts`: `createLocalLibrary(libraryId).load()` reads workspaces, flashcard sets and quizzes in one read-only transaction. Attached to the local note store as `library`.
- `LocalLibraryView.tsx` and `app/desk/library/page.tsx`: the page at `/desk/library` (always local, no params, cookies or fetched data): search box, All / Notes / Documents / Flashcards / Quizzes chips, relationship badges (for example `3 cards`, `1 quiz`), an "Available on this device" badge, loading, error with Retry, empty and no-result states. Opening an item uses the Desk's local navigation.
- `offlineRoute.ts` and `OfflineDeskRuntime.tsx`: `/desk/library` is its own route, not a workspace ID, so the offline shell renders it from a cold start. The service worker already serves the shell for any local `/desk/...` path.
- `DeskLanding.tsx`: in local mode, "Choose from Library" now links to `/desk/library` instead of scrolling to the recent list. The cloud Library at `/library` is unchanged and is never linked from local mode.
- `package.json`: aliases `#library-model`, `#local-library`. `tests/desk-ui-contract.test.mjs` now expects the new link (it still asserts no link to the cloud Library).

## Results

| Check | Result |
| --- | --- |
| Reach it | The Desk landing link opened `/desk/library`, listing the four seeded items newest first |
| Search | `BIOLOGIA` found "Biología celular"; `covalent electrons` found "Chemistry" through its note text |
| Filter | Flashcards showed only the 25-card set with its `25 cards` badge |
| Empty results | A no-match query showed "No results found"; "Clear search and filters" restored all four |
| Open | Selecting "Chemistry" opened its workspace with the saved text |
| Cloud requests | None |
| Pure rules | Counts, filters, ordering, accent folding, all-words matching, and the search-text limit (a word past the first 50,000 characters is not found) |

The browser rows were created directly in the test profile's database using the real stored shapes, because the creation flows were verified in O3.2 to O3.4. Seeded: two notes, a flashcard-only workspace with 25 cards, and a quiz-only workspace.

## Limits and decisions

- **Search covers titles and the first 50,000 characters of each note.** This is a documented shortcut in `localLibrary.ts`. It does not index summaries or card and question text.
- The local record has one timestamp, so it is used for both "created" and "updated"; the local Library has no sort options yet.
- Everything is loaded at once, which suits a personal Library; a very large one would need paging.

## Not verified

- **Navigation entry points.** The sidebar, bottom navigation and header "Library" items still go to the cloud `/library`, which needs a sign-in. A local-first learner reaches the local Library from the Desk landing page only. Changing those belongs to the navigation components (Codex's area) and needs your decision.
- **Cold offline open of `/desk/library`** from the installed production shell was not run (the dev server was used); O3.10 covers it. The shell route logic is covered by a unit test.
- **Documents** are listed only once imports exist (O3.8); the document filter was tested with seeded data in unit tests, not in the browser.
- **Keyboard, screen-reader and mobile layout** pass on the new view, and quota or storage-error states, were not exercised.
- A signed-in hosted Library was not checked; only the unit suite covers the shared landing change.
