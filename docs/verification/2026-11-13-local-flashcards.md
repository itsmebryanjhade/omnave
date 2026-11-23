# O3.2 local manual flashcards: verification

**Date:** 2026-11-13. **Automated:** 246/246 tests (8 new in `tests/local-flashcards.test.mjs`), `tsc` clean, `eslint` clean on `features/desk`. **Browser:** dev server (`localhost:3000`), headless Edge, fresh throwaway profile for each run.

## What changed

- `features/desk/storage/flashcardLogic.ts` (pure): `normalizeFlashcardSet`, `buildReviewEvent`, `completeReviewSession`. They mirror the hosted service's rules and error codes (title and card limits, unique valid card IDs, up to 500 cards, `IDEMPOTENCY_KEY_REUSED`, `FLASHCARD_SESSION_COMPLETED`, `SESSION_INCOMPLETE`, snapshots of the rated card text).
- `features/desk/storage/flashcardStorage.ts`: the `FlashcardStorage` interface and `hostedFlashcardStorage` (the existing `client.ts` calls).
- `features/desk/storage/localStudy.ts`: `createLocalFlashcards(libraryId)`, each operation one IndexedDB transaction (`createSet` also writes the workspace row, `saveSet` updates the workspace title in the same transaction).
- `localNotes.ts`: the local note store now carries an optional `flashcards` store. Hosted mode has none and falls back to the account API, so `DeskStorageProvider.tsx` (Codex's file) was **not** edited.
- `ManualFlashcardPreview.tsx` takes an optional `storage` prop (default hosted); `DeskLandingController.tsx` and `NoteWorkspaceController.tsx` enable the flashcard actions and hydrate saved sets in local mode.
- `package.json`: aliases `#flashcard-logic`, `#local-study`.
- `tests/desk-flashcard-workspace.test.mjs`: its source-text assertions were updated to the new wiring (the contract changed on purpose; the hosted default is asserted).

## Results

| Check | Result |
| --- | --- |
| Create a set locally | "New flashcard set" opened the editor in local mode; two cards saved; the workspace and the set row were written together |
| Review | Started a session, rated both cards, "Review complete" appeared, the session was marked completed |
| Double tap on a rating | **Found a defect first:** two clicks in the same tick recorded two events per card (4 events for 2 cards) because the in-flight guard was React state. Fixed with a ref guard in `ManualFlashcardPreview.tsx` (this also applies to hosted mode). Rerun: 2 events for 2 cards |
| Cold restart | After a full browser restart the set reopened with its title and all cards |
| Edit after review | Saving a changed card raised the set to version 2; the earlier events kept their original text snapshots |
| Cloud requests | None (no Supabase or `/api/*` entries) |
| Rules | Stale revision, repeated retry key, reused key with other data, unknown card, completed session, incomplete completion: all covered by the pure tests |

## Not verified

- **Quota failure** on the flashcard stores was not forced; O3.10 covers each new store.
- **Offline production build** with the new code (the browser run used the dev server). O3.10 repeats the cold-offline check.
- **Two tabs** editing one set, and a rating retry after a failed write, were not exercised in a browser (the pure tests cover the rules).
- **Flashcards for a note workspace** (attaching cards to a note) and the Library listing of local sets belong to later tasks. The Flashcards tab of a note workspace still shows the unavailable message.
- **Hosted regression:** only the unit suite and the shared-component change were checked; a signed-in hosted flashcard run was not performed.
