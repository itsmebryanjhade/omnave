# O5 portable packages: laptop to phone to offline review (O5.6)

**Date:** 2026-11-14. **Gates:** 393/393 tests, `tsc` clean, `eslint` clean on every file O5 touched (the repo-wide run still reports one pre-existing error in `app/profile/page.tsx` and warnings elsewhere, none from O5). **Build:** an isolated production copy (`npm run build`, `next start -p 3100`), headless Edge 157 on this Windows machine.

## Method

Two separate browser profiles stand in for the laptop and the phone. Both installed the offline shell from the production build. The laptop profile created its material through the UI, then exported it through the Library UI. The server was then **stopped** (process killed, requests confirmed refused) and the phone profile imported the file through the Library UI with no server running, was **closed completely and reopened as a new browser process**, and reviewed the material. Seeded data was not used for this run.

## Laptop (profile A)

An imported DOCX (with its original), edited and turned into a flashcard set by the existing draft flow, a flashcard review (2 ratings), a quiz with one attempt, a summary on the document, and a manual note. Exported all four items with history through "Select items to export": **6,449 bytes**, "Saved 4 items".

## Phone (profile B), server stopped

| Check | Result |
| --- | --- |
| Library opens with no server | Yes; empty before import |
| Preview | "4 new items"; nothing stored while it was open |
| Import | "Imported 4 new items. 4 study records added." 4 workspaces, 1 set, 2 ratings, 1 quiz, 1 attempt, 1 summary, 1 original |
| Original document | Byte-identical to the source `lecture.docx` (SHA-256) |
| After a full browser restart | Library lists all 4; search finds the document by its text and the quiz by title |
| Flashcards | Reviewed the imported set offline; 2 new ratings added to the 2 imported (4 in total) |
| Quiz | The imported attempt was listed; took the quiz offline; second attempt saved |
| Summary and document | The summary reads back; the document text is in the editor |
| Network | 0 requests outside the app origin, no cloud-looking request, no page errors |

## Interruptions and conflicts (phone profile)

| Case | Result |
| --- | --- |
| Truncated file | "not a complete Omnave package (its end is missing) … nothing was imported"; database unchanged |
| Package from a newer version | "made by a newer version of Omnave. Update Omnave on this device…"; unchanged |
| Original with a wrong hash | Names the file and says it does not match its checksum; unchanged |
| Set whose workspace is absent; bad workspace ID | Specific messages naming the item; unchanged |
| The same package twice | "Nothing to import"; unchanged |
| Edit on the phone, then import the laptop's package | The phone's edit intact; the laptop's note arrived as "Plain manual note (imported copy)"; 5 workspaces |
| Storage full, interrupted tab, a clash inside a write | Verified in O5.4 against real IndexedDB (injected quota error; one genuine browser quota failure was not produced) |
| **96 MiB package** (4 documents of 24 MiB each) | Previewed in 0.9 s, imported in 0.6 s, all 4 originals stored at the exact size; JS heap about 103 MiB; browser storage 110 MiB used |

## What was found

- **A flaky check, not a defect:** the Library journey step that counts rows once read 8 titles because it ran during the page transition, when the old and new page briefly coexist; after the transition it reads 4. Waiting for the transition to settle fixed the check.
- Nothing in the product needed to change in O5.6.

## Not verified (gates remain open)

- **A physical phone**, Safari/iOS and Firefox, screen readers: the "phone" is a second desktop Edge profile. The 96 MiB timing is from a fast development machine, not the slowest device this must support (O2/O4 benchmark).
- **Progress and Cancel import** pressed in a browser (the import is too fast here), the Share sheet, and a genuine `QuotaExceededError`.
- **Reduced motion** by emulation, **two live tabs** racing an import.
- Memory beyond the JS heap reading: a package of this size is held in memory during import (documented limit 100 MiB).
- O5-B (account transfer) and O5-C (cloud AI drafts) are not started; both need decisions from you.
