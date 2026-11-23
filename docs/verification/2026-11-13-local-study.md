# O3.10 integrated local study path: verification

**Date:** 2026-11-13. **Environment:** Windows 11, Node 26.12, Next.js (webpack), Microsoft Edge 157 headless with throwaway profiles. The production build was made in an isolated copy of the working tree (`npm run build`, so `postbuild` ran: `/desk/library` and `/offline/desk` are static, 109 offline assets including the converter `.wasm` and worker chunk). It was served with `next start`, a fresh browser installed the shell, then **the server was stopped** (connections refused) and the browser was fully restarted between phases. The project's own dev server was not used for the offline checks.

**Automated gates:** 321/321 tests, `tsc` clean, `eslint` has 0 errors over `features`, `app/desk`, `components`, `context`, `lib`, `scripts` and the tests (92 pre-existing style warnings).

**Fixtures** (`tests/fixtures/import/`, bytes): `lecture.docx` 2,225; `slides.pptx` 3,515; `lecture.pdf` 1,432; `scanned.pdf` 4,974; `encrypted.pdf` 1,740; `corrupt.pdf` 716; `corrupt.docx` 1,112; `notes.md` 44; `notes.txt` 32. The 10 MiB and heavy files were qualified in O3.7 and O3.8, not rerun here.

**Build coverage:** the first journey ran on a build with all O3 work through O3.9. The defects below were then fixed and the production build was rebuilt and rerun (see "Follow-up"). The only change not rerun in a browser is the 44 px minimum on the draft-panel inputs.

## The journey, offline, in a production install

| Step | Result |
| --- | --- |
| Cold start with no server | The local Desk loaded from the installed shell |
| Import `lecture.docx` | Converted in the worker from the cached wasm; "Ready to edit" |
| Edit the imported document | Added `Term :: Definition` lines; committed to the database |
| Make cards from it | Drafts proposed two cards; creating them made a flashcard set |
| Review the set | Both cards rated; "Review complete"; two review events stored |
| Make a quiz and attempt it | Two-question quiz saved; attempt finished and "Result saved on this device"; one attempt stored |
| Summary on the imported document | Written and saved |
| Manual note and its backup | Saved; the exported backup parsed as an `omnave-note` file |
| Library | Listed the four items; search found each by title or note text (`mitochondria` found the imported document through its converted text); the Documents, Flashcards, Quizzes and Notes chips each returned the right item |
| Full browser restart (still offline) | The Library listed all four items; search worked; the imported text, the summary and the quiz with "Attempts finished on this device: 1" were all intact; no import was left unfinished |
| Network | 234 and 114 requests in the two phases, **none to another host and none to `/api/` or Supabase** |

Note on filters: an imported document counts as a **Document**, not a **Note**, so the Notes chip shows only manual notes. That is how the Library model already worked; the first test run expected otherwise and was corrected.

## Storage full on each new store (production build, offline)

Each store was made to throw `QuotaExceededError` on write, then restored.

| Store | Observed |
| --- | --- |
| `flashcardSets` | Error shown; no set saved |
| `flashcardEvents` | Rating error with "Retry rating"; no event stored; after space was freed the same rating saved |
| `quizzes` | Error shown; no quiz saved |
| `quizAttempts` | "Retry saving" offered; nothing stored; after space was freed Retry saved exactly one attempt |
| `summaries` | Error shown; no summary saved |
| `originals` (import) | Error shown; **no workspace and no original left behind**; the same import succeeded once space was freed |

The message read "Your previous saved note is unchanged" for every store, which is wrong for cards and quizzes; it now reads "Your earlier saved work is unchanged; free some space and try again."

## Two tabs on one item

| Item | Result |
| --- | --- |
| Flashcard set | The second tab's save reported a conflict and kept its own text; the stored set was the first tab's (version 2) |
| Summary | The second tab showed "Conflict detected" with Retry and kept its text; the stored summary was the first tab's |
| Quiz | The second tab offered "Discard my edits and reload the saved quiz" and kept its text; the stored quiz was the first tab's |

## Schema upgrade

A database created with the exact v1 schema and one note was opened by the app again: the note was listed and unchanged, the database was version 2 with all nine stores and indexes, and the unique retry-key index rejected a duplicate.

## Keyboard, touch, focus, reduced motion and mobile

At 375 px with reduced motion emulated (`prefers-reduced-motion: reduce` matched), across the landing page, Library, a note with the draft panel and backup controls, the Summary tab, an imported document, the flashcard editor and review, and the quiz editor and attempt:

- **No horizontal scrolling** in any of them.
- **Every control reached by Tab in the page content showed a visible focus indicator** (checked after the 150 ms transition settled).
- **Touch size:** everything measured 44 px or taller except the draft panel's text input (38 px, now fixed with a 44 px minimum, unverified in a browser) and two controls in the pre-existing quiz editor: the "Mark choice N as correct" radio buttons (16 px). The attempt screen's radios sit inside 48 px labels.

## Defects found

1. **Shell navigation mounted the page twice (fixed).** Inside the offline shell, navigating changes the path, and `app/template.tsx` re-keyed the page on the path, so the old page tree stayed for roughly 150 to 270 ms while a new one mounted. Text typed into the exiting tree in that window was lost (a scripted edit 110 ms after the editor appeared was discarded); stored data was never affected. The transition is now keyed on the route Next.js actually renders (`useSelectedLayoutSegments`, with the path as the fallback) instead of the address bar. See "Follow-up".
2. **Offline status reported failure when prepared (fixed).** `PWAProvider` marked the shell "failed", and logged a console error, whenever the manifest could not be fetched. A controlling worker only takes control after its whole shell was stored, so an unreachable manifest with a controlling worker now reports ready; with no worker it still reports failed and logs. This also covers a server that is unreachable while the browser still thinks it is online, which is how these runs were done.
3. **Misleading storage-full wording** (above): fixed.
4. **Pre-existing:** the quiz editor's correct-answer radios are 16 px. Not changed.
5. **The Desk's Library link did a routed page load (fixed).** Offline, Next tried to fetch the page from the server and fell back to a full reload, which would also interrupt a running import. The link now uses the Desk's own navigation, like the workspace cards.

## Not verified

- **Real devices.** Everything ran in desktop Edge. No phone, no Safari/iOS, no Firefox, no installed-PWA window, no physical touch, no screen reader.
- **Interrupted upgrade** (aborting an upgrade part-way) and the "close older tabs" message for a blocked upgrade, as in O3.1.
- **Large libraries and long histories** in the Library and the activity ledger (loaded in full).
- **Activity ledger in the production build:** its export names are mangled there; it was verified on the dev build in O3.6.
- **Closing a tab (not reloading) mid-conversion**, and starting two imports at once.
- **Hosted mode while signed in** for the shared flashcard, quiz and upload components; only the unit suite covers them.
- **Vercel:** whether the manifest written to `public/` during `postbuild` is deployed.
- **Real course documents** with complex layout, other languages and right-to-left text.
- The three late edits listed under "Build coverage".

## Follow-up: the shell navigation fixes, verified on a rebuilt production install

Rebuilt in the isolated copy, installed in a fresh profile, server stopped, same scripts:

| Check | Result |
| --- | --- |
| Edit typed 104 to 130 ms after the editor appears (the case that lost text) | Kept; saved as the next revision; one mount of the page, no removal of the page tree |
| Full journey (import, edit, cards, review, quiz, summary, backup, Library search and filters) | All steps passed; no page problems logged; 191 requests, none to another host or `/api/`, Supabase |
| Landing to Library, and Library to a workspace | A marker on `window` survived both, so neither reloaded the page; no "failed to fetch RSC payload" |
| Offline start | No "offline preparation failed" console error |
| Routed navigation online (dev server, `/desk` to `/desk/<id>`) | Still animates: the new page enters while the old one exits for about 250 ms, then is removed |
| Tests | 322/322; a source test asserts the template keys on the rendered route, not the path |

The header's "Back to Study Desk" button (shared component) still uses a routed navigation, so inside the offline shell it falls back to a page reload that the shell serves; that works but is not seamless.
