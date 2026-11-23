# O3.8 local import pipeline and Markdown review: verification

**Date:** 2026-11-13. **Automated:** 306/306 tests (new: `tests/local-import.test.mjs`, one added to `tests/desk-ui-contract.test.mjs`), `tsc` clean, `eslint` has no errors on `features/desk`. **Browser:** dev server (`localhost:3000`), headless Edge, fresh throwaway profiles, fixtures from the O3.7 spike.

## What changed

- `features/desk/import/importLogic.ts` (pure): `validateLocalImport` (PDF, DOCX, PPTX, Markdown and text only; 10 MiB maximum; empty and badly named files refused), `titleFromFileName`, `applyImportOutcome` (processing, completed, failed; a finished document is never changed by a late or repeated result).
- `importErrors.ts`: added the `too-long` and `cancelled` outcomes, `importErrorCode`, `NON_RETRYABLE_IMPORT_CODES`.
- `importService.ts`: validates, stores the original, creates the workspace at once and returns, then converts in the background one file at a time. Markdown and text are read natively; over-long results fail as "too long" and are never truncated; every failure keeps the original; cancel and retry; a retry key makes a repeated start create one workspace.
- `localStudy.ts`: `createLocalImports` writes the original Blob and the workspace in one transaction (the original is never rewritten), updates state, and returns the original. The store is shared per library for the whole session.
- `useImportService.ts`, `LocalImportSection.tsx`: a session-wide service and the status panel (Converting with Cancel, Ready, Interrupted with Continue, Needs attention with Retry only when retrying can help, Download original).
- `noteModel.ts`: a converted (completed) document is edited like a note; one still converting or failed cannot be.
- Landing and workspace controllers, `DeskLanding.tsx`: local mode now has an "Import a document" card with a file picker, and the workspace page follows import progress live.
- Worker, converter and error mapping from O3.7 are now in use.

## Browser results

| Check | Result |
| --- | --- |
| Import DOCX, PPTX, PDF | Each created a workspace at once and ended at "Ready to edit" with the converted Markdown in the editor |
| Import `.md` and `.txt` | Ready to edit, read natively with no converter |
| Scanned, encrypted, corrupt `.docx`, corrupt `.pdf` | "Needs attention" with specific guidance each time; no Retry button for causes a retry cannot fix |
| Edit after import | Typing added text and saved; stored as version 3 (created, converted, edited), still marked completed, with the original file name |
| Original is immutable | "Download original" returned 2,225 bytes whose SHA-256 equals the source file's |
| Converted text too long | The 400-page PDF (1,383,718 characters) failed with a message giving the count and the 500,000 limit; no truncation; no Retry |
| Refused before storing | An 11 MiB PDF and an `.xlsx` showed their guidance on the landing page and created no workspace |
| Cancel, then Retry | Cancel during conversion produced "Import cancelled. Your original file is kept" with Retry; Retry converted again from the stored original |
| Reload during conversion | The reloaded workspace showed "Conversion was interrupted" with Continue conversion, which then ran from the original |
| Leaving the workspace | Starting a conversion and returning to the Desk did not stop it; reopening the workspace later showed the finished result |
| Stored records | Five originals saved for five imports; imports and non-imports kept apart; no cloud requests |

## A defect the browser found and the fix

The first run reported "Conversion was interrupted" for every import. Each page opened its own local store, so the workspace page saw a different service from the one that was converting. The import store is now shared per library for the session (with a unit test), and the same checks pass.

## Not verified

- **Offline production build** with the import card (the browser runs used the dev server); O3.10 repeats the cold-offline import.
- **Quota failure** while storing an original, and a tab closed (not reloaded) mid-conversion.
- **Two imports started at once** (they run in order; the browser run started them one at a time) and importing a file that is already open elsewhere.
- **Keyboard, screen-reader and mobile layout** of the import card and status panel.
- **Library listing and search of imported documents** in the browser (unit-tested in O3.5; the document filter now has real records to show).
- **Phones and other browsers**; real-world documents beyond the synthetic fixtures.
- **Backup of imported documents:** the single-note backup still covers manual notes only, as documented in O1.6.
- A signed-in hosted upload was not rerun; only the unit suite covers the shared components.
