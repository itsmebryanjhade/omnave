# Sidebar frame and new logo (2026-11-15)

## Your choices
From the options shown in chat: **A. labelled sidebar that wraps the canvas** and **logo 1, ring and spark**.

## What changed
- `components/brand/OmnaveLogo.tsx` (new): `OmnaveMark` (rounded `#6949a8` tile, white ring, mint `#7FD8A9` spark; decorative by default, named when given a `title`) and `OmnaveLogo` (mark plus "omnave"). `public/omnave-mark.svg` is a static copy.
- `components/navigation/DesktopSidebar.tsx`: 232 px from 1024 px with the logo and wordmark, a full-width New button, links grouped under "Study" (Home, Library) and "You" (Progress, Profile), an offline-status card ("Needs internet / Your notes stay on this device", same real state as the top bar) and the account row (avatar, name, plan or "Sign in"). From 768 to 1023 px it collapses to an 88 px icon column with tooltips and small dividers between the groups.
- `components/layout/WorkspaceShell.tsx`: from 768 px the app background is white and the cream canvas is a rounded 28 px panel inset 12 px at the top, right and bottom, so the white sidebar wraps around it like your reference. Phones are unchanged (one cream canvas, bottom bar).
- `components/Header.tsx`: the phone top bar uses the new mark.
- `docs/design/DESIGN_SYSTEM.md`: the logo rule and the navigation section record the new mark and frame.

## Evidence
- Tests first (`tests/sidebar-redesign.test.mjs` new; shell, rail and canvas tests updated): 628 pass, `tsc` clean, eslint 0 errors in `components`.
- Real browser, 1440 x 960: white frame, rounded canvas, labelled sidebar with both groups, offline card and account row; content unchanged inside the canvas. 900 px: 88 px icon column, all links 44 to 52 px tall, no horizontal overflow.

## Not changed yet
Favicon, install (PWA) icons, landing page, splash screen and sign-in modal still use the old `/icon.png` and `/omnave.png`; they need PNG exports of the new mark and belong with U8. Phones were not re-checked in a browser (only the header logo changed there).

## Noticed, not caused here
On `/desk` the account row and Home's profile card show "This device / Sign in" in your pane, while `/profile` shows your signed-in account. The user context is not reporting the signed-in user on the Desk pages; worth a look separately.

## Revision after your feedback (same day)
- **Canvas shape:** the canvas no longer floats inside a white border. From 768 px it runs to the top, bottom and right edges of the window and curves only on its left side (36 px), where it meets the white sidebar, like the reference.
- **Logo:** switched to concept 2, rebuilt as three stacked books ("patong-patong") in strong colours so it stands out: purple `#6949a8` at the bottom, rose `#E35D7A` and orange `#F59E4B` above, each slightly turned with a white page edge. No pale fills, so it reads at 24 px. `public/omnave-mark.svg` matches.
- A governance test still required the old "use the existing logo" rule; it now checks that the design system names the one logo component and forbids any other.
- 628 tests pass, `tsc` clean, no lint errors in `components`. Checked in the browser at 1440 x 960. Phones and 768 to 1023 px were not re-checked after this revision.

## Recent in the sidebar and a canvas that stays put (same day)
- **Recent:** below Profile the sidebar lists up to four materials saved on this device (notes, documents, flashcard sets, quizzes), each with its tinted icon; the one you have open is highlighted. Shown only where the sidebar has labels (1024 px and up) and only when there is something to list. Source: `components/navigation/SidebarRecent.tsx`, pure `recentNav` in `features/desk/homeModel.ts` (tested). The list is ordered by **last change**, not last opened: the app does not record when something was opened. Cloud Library items are not listed.
- **Scrolling:** from 768 px the canvas fills the window beside the sidebar and stays put; only its content scrolls (`#app-scroll`), so the curved left edge is always visible. The sidebar's links and Recent scroll on their own if the window is short, with the offline card and account pinned at the bottom. Phones keep normal page scrolling. `TabScrollRestorer` now remembers positions in the canvas on wide screens.
- **Evidence:** 631 tests pass, `tsc` clean, no lint errors in `components`. Your pane at 1440 x 800: scrolling moved the canvas content (window stayed at 0, canvas top stayed at 0). Fresh-profile run with imported data: Recent showed the 4 items with the open quiz highlighted; clicking the note opened it and moved the highlight; no console errors.
- **Not checked:** 768 to 1023 px, phones, keyboard scrolling inside the canvas, and pages with their own scroll logic (the old cloud lesson pages).
