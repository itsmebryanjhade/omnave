# UX Shell Redesign (phase U)

**Status:** Direction approved by the user on 2026-11-15 from clickable mockups. No app code changed yet. The user delegated design decisions to the assistant.

**Mockups:** https://claude.ai/artifact/P8QcSTkXQpXq3PKToscdHg (private; boards: Desktop Home, Desktop Workspace, Phone Home, Phone Workspace, Tokens). Design rules are recorded in [DESIGN_SYSTEM.md](../../design/DESIGN_SYSTEM.md) section 12.

## Goal

Replace the purple frame and white rounded canvas with a calm cream canvas, rounded white cards, a slim icon rail on wide screens and a labelled bottom bar on phones. Same features, same routes, same data; only the look, navigation and page chrome change.

## Decisions (already made)

| Topic | Decision |
| --- | --- |
| Canvas | Cream `#F7F3EE`, white cards, border `#EDE7DE` |
| Colour | Brand purple `#6949a8` stays the only brand colour; each tool owns one pastel tint with a darker ink (see design system) |
| Wide screens | Slim 84 px icon-only rail attached to the left edge (no gap, square top-left, rounded bottom-right). Labels become tooltips and accessible names |
| Phones | Bottom bar, labelled: Home, Library, raised **New**, Progress, Profile |
| Home and Desk | Merged into one Home. `/desk` keeps working (redirect or alias) so saved links do not break |
| Header | One slim bar per page that each page fills (title, back, status); no per-route branches in a shared file |
| Motion | Subtle icon motion only (lift, flip, twinkle on cloud AI, check on saved/offline); all off under reduced motion |
| Theme | Light only, as today |
| Logo | Existing assets only |

## Psychology principles (added 2026-11-15 at the user's request)

Used to make studying feel easier and more rewarding. Hard rule: no manipulation. No guilt copy, fake urgency, loss-aversion streak threats, or hidden costs; the user stays in control (see PRODUCT_RULES.md).

| Principle | Where it shows up |
| --- | --- |
| Reduce decisions (Hick's law) | Home offers one primary action ("Continue" card); Create has four tiles; New menu has four items |
| Next step is obvious (goal gradient) | Continue card shows what is next; due-cards card shows an exact count and a single Start button |
| Immediate feedback (peak-end, variable reward off) | A saved check draws within 300 ms of an edit; finishing a review or quiz ends on a calm summary with what improved, not a score shaming |
| Progress that is real (endowed progress, honest) | Streak and weekly bars from the local ledger only; a missed day shows "Pick up where you left off", never a broken-streak warning; streak can be hidden |
| Safety lowers anxiety | "Saved on this device" and "Works offline" always visible; Undo after deleting; backup reminder is gentle and dismissible |
| Chunking and short sessions | Review sessions offer "5 cards" quick start next to the full due set |
| Friendly empty states | First visit shows one illustrated next step (write a note or import), not empty charts |
| Colour coding (consistent meaning) | Each tool keeps its tint everywhere, so location is recognised without reading |
| Delight sparingly | Small icon motions and a short check animation on completing a review; no confetti loops, no sounds by default, off under reduced motion |
| Autonomy | Cloud AI always shows its credit cost, is never the default, and can be cancelled; nothing is generated unprompted |

Check in each slice: the screen has one clear primary action, every state has a plain-language message, and completion moments are acknowledged without pressure.

## What stays out of scope

Dark mode, landing page, onboarding and the main workspace internals (slices U6 to U8 are planned after the shell is accepted). No new dependencies. No commits until the user says so.

## Slices

Each slice: failing test first where logic or markup contracts exist, implement, run `node --test --experimental-strip-types tests/*.test.mjs`, `tsc`, eslint on touched files, check in a real browser at 375 px, 768 px and 1280 px with reduced motion on and off, record evidence in `docs/verification/`.

- [x] **U1 Tokens.** Done 2026-11-15 (`tests/ux-tokens.test.mjs`). Add canvas, ink, muted, border and the five tints as CSS variables in `app/globals.css`; keep old tokens until the last slice removes their users. Test: a source-contract test pins the new variable names and values.
- [x] **U2 Shell frame and navigation.** Done 2026-11-15; evidence in docs/verification/2026-11-15-ux-shell-u2.md. New opens `/desk` (a plain link, no menu) until Home's Create tiles exist in U5. Rewrite `components/layout/WorkspaceShell.tsx`, `components/navigation/DesktopSidebar.tsx` and `components/BottomNav.tsx`: rail with tooltips at 768 px and up, bottom bar below; items Home, Library, Progress, Profile plus New (opens a small create menu: Note, Flashcards, Quiz, Import). Keep: hiding the shell in an active quiz, flat routes, offline banner, 44 px targets, `aria-current`. Update the tests that pin the old nav markup and copy.
- [x] **U3 Page header (revised: restyle in place; slot rewrite deferred, see verification note).** Replace the 657-line `components/Header.tsx` per-route branches with a small header component each page renders (title, optional back, optional status). Migrate route by route; delete branches as each moves. Fixes the open "Back button reloads inside the shell" item.
- [x] **U4 Top bar tools (done without the account menu; see verification note).** Search field opening the existing `CommandPalette`, an "Offline ready" / "Saved on this device" pill driven by real state (not decoration), account menu (plan, sign out). Hide anything that would imply a cloud request when signed out.
- [x] **U5 Home (done 2026-11-15 without the due count, weekly activity or streak; see verification note).** Merge Desk landing into Home: continue card (latest local note), due-for-review count from real local data, Create tiles, recent list, optional right column on wide screens. Remove stale copy ("Local import, flashcards, and quizzes are coming next") and hide the tutor tab. Home shows only data that exists; empty states instead of sample numbers.
- [ ] **U5b Home fidelity pass (planned 2026-11-15; no code yet).** The built Home departs a lot from the approved mockup. Cause and fix are below.
- [x] **U6 Workspace (done 2026-11-15; decisions and gaps in docs/verification/2026-11-15-ux-shell-u6.md).** Tool tabs, note card, study-tools column, phone tool tiles.
- [x] **U7 Library, Progress, Profile (done 2026-11-15, plus Settings and the study-tool bodies; see docs/verification/2026-11-15-ux-shell-u7.md).** Restyle with the same tokens.
- [ ] **U8 Landing and onboarding (later).**

## U5b: Home fidelity pass

### Why the built Home differs from the mockup
1. **U5 restyled `DeskLanding` inside the old wrappers instead of rebuilding the page.** The wrappers kept their old widths and colours: `app/desk/page.tsx` (`bg-neutral-50` panel inside the cream canvas), `DeskStorageProvider` (centred `max-w-5xl`, its own toggle and note), `DeskLandingController` (`max-w-5xl`, backup controls underneath) and the shell's content area. Result: a narrow centred column with a grey box, not the full-width two-column layout.
2. **I verified against my own checklist (tests, rail size, no overflow), never against the mockup.** No side-by-side comparison was made, so the drift was not caught. That was a process miss.
3. **Mockup content was invented sample data** (12 due cards, 3.5 hours, 3-day streak). Real equivalents either do not exist or were not wired, so I left them out rather than show made-up numbers.

### Gap list (mockup, then built)
| Area | Mockup | Built now |
| --- | --- | --- |
| Page width | Fills the space beside the rail; main column plus 280 px right column | Centred 1024 px column, wide empty margins |
| Page background | One cream surface | Grey `neutral-50` panel inside the cream canvas |
| Top bar | Search with Ctrl K, status pill, bell; no page title | "Study Desk" title, search, pill, bell and settings |
| Above the heading | Small date line, then the question | Storage toggle (On this device / Cloud Library) and a note line |
| Filter chips | All, Notes, Documents, Flashcards, Quizzes | Missing |
| Hero | Compact Continue card beside a Due card | Full-width tall Continue card, no Due card |
| Create tiles | Compact horizontal tiles (icon and title, about 70 px) | Tall vertical tiles with descriptions (about 240 px) |
| Recent | Rows with icon, type, age and chevron | Card grid with "Tab: flashcards" wording |
| Right column | Profile, this week, streak, account card | Missing |
| Rail | Offline status icon and avatar at the bottom | Neither (the status lives in the top bar) |

### Decisions needed (recommended default first)
1. **Due for review.** No scheduling exists (reviews are recorded, but nothing says a card is due). Recommended: show "Ready to review: N cards" for the most recent flashcard set with a Start button, labelled honestly, and plan real spaced scheduling as its own later task. Alternative: build a simple scheduler first.
2. **This week.** The activity read model counts flashcard reviews and quiz attempts per day, not time. Recommended: the bar chart shows "study actions per day" (text alternative included), not hours.
3. **Streak.** Derive from consecutive days with any activity. Recommended: show it, with a hide option and the gentle missed-day wording from the psychology table.
4. **Storage toggle and the account card.** Recommended: move the On this device / Cloud Library switch into the right column's "From your account" card (signed-out shows "Sign in to see your account items"), freeing the top of the page.
5. **Right column on phones.** Recommended: hidden below 1024 px, with the due card and streak as full-width cards under the hero.

### Slices
- [x] **U5b.1 Visual-diff gate first (done as measurements; screenshots compared in-session, not stored).** Render the mockup boards and the real page at the same viewports (1440 x 960 and 390 x 844) and save both screenshots in `docs/verification/` as the acceptance reference. Every later slice is judged against them, side by side, before I report it done.
- [x] **U5b.2 One canvas (done; the aside is 320 px, not 280; root cause, confirmed by the user 2026-11-15).** The app currently paints several separate backgrounds: the shell wrapper, `Header` (its own cream, full width), the shell's content area (its own cream, centred and `max-w-7xl`), and a grey `bg-neutral-50 min-h-screen` panel on `app/desk/page.tsx`, `app/desk/library/page.tsx`, `app/desk/[workspaceId]/page.tsx` and `OfflineDeskRuntime`. The header and the body therefore look like two canvases. Fix at the source:
  - **The shell is the only thing that paints the background** (`WorkspaceShell` outer wrapper, cream). `Header`, the content area and every page under the shell are transparent.
  - **Header and body share one container** (same max width, same gutters), so titles and content line up.
  - Remove `bg-neutral-50`, `min-h-screen` and the nested `max-w-5xl` wrappers from the four desk entry points and the storage provider; the page fills the width beside the rail with a 20 px gutter; two-column grid (main plus 280 px aside from `lg`).
  - **Guard test:** a source test fails if a file mounted inside the shell paints a full-bleed background (`bg-neutral-*`, `bg-white`, `min-h-screen` with a background) so the split cannot return in later slices. Outside the shell (landing, welcome, legal, offline fallback) keep their own pages until U8.
  - Keep the offline `/offline/desk` runtime working (it mounts the same controller).
- [x] **U5b.3 Top bar and heading block (done 2026-11-15).** Home shows no "Study Desk" title; date eyebrow plus the question; the storage toggle moves per decision 4; the settings button stays.
- [x] **U5b.4 Cards and rows (done 2026-11-15).** Compact horizontal Create tiles (descriptions move to a tooltip/title and the import privacy line becomes a short caption under the tile row); Recent as rows with a chevron and human wording ("Note", "Flashcards", "edited yesterday"); filter chips that filter Recent by type.
- [x] **U5b.5 Hero and data cards (done 2026-11-15).** Continue card beside the review card (decision 1); right column: profile card, This week, streak, account card (decisions 2, 3, 4), all from the local activity read model and user context, hidden when there is no data. New pure functions with tests (week bars, streak, relative age).
- [x] **U5b.6 Rail footer (done 2026-11-15).** Offline status icon (same real state as the pill) and avatar linking to Profile.
- [x] **U5b.7 Verify (done 2026-11-15 with the gaps listed in the verification note).** Tests, `tsc`, eslint; side-by-side screenshots at both viewports against U5b.1; keyboard, reduced motion, 768 px, offline cold start of `/offline/desk`, hosted variant.

Exit: the built page and the mockup differ only where the table above records a decision, and each difference is listed in the verification note.

## Risks and checks

- Existing tests assert old class names and copy; list and update them in the slice that changes them, not before.
- The rail removes visible labels: every item needs `aria-label`, a tooltip on hover and focus, and a visible focus ring.
- Weekly activity and streak on Home must come from the local activity ledger (O3.6) or be hidden; no placeholder numbers.
- Tint ink colours were chosen for 4.5:1 or better; re-measure in the real build.
- Offline: shell changes must not add network calls or uncached assets (Poppins is bundled; check the offline manifest after U2).

## Approval checkpoints

1. After U2: user reviews the shell in the running app before U3 starts.
2. After U5: user reviews Home, then decides the order of U6 to U8.
