# O5.5 export and import UI: verification

**Date:** 2026-11-14. **Automated:** 393/393 tests (10 new in `tests/portable-ui.test.mjs`), `tsc` and `eslint` clean. **Browser:** dev server (`localhost:3200`), headless Edge 157, two fresh throwaway profiles standing in for the laptop (export) and the phone (import). The real file produced by the first profile's UI was imported through the second profile's UI.

## What exists

- `features/desk/portable/portableUi.ts` (pure, tested): the unencrypted notice, selection helpers, button label, export and import result wording, preview rows, and `checkPackageFile` (extension, empty, over 100 MiB) which runs before any byte is read.
- `features/desk/components/PortableExportControls.tsx`: "Include my study history" (on by default), the notice, "Export N selected", a normal download, and "Share file" only where the browser can share files. Reports what was saved and names every item left out and why.
- `features/desk/components/PortableImportPanel.tsx`: choose file, checking state, preview (summary sentence, every item with New / Already here / Kept as a copy), Import or Cancel, progress bar with "Cancel import", result lines, specific errors. Choosing a file only plans; only the Import button writes.
- `features/desk/components/LocalLibraryView.tsx`: "Select items to export" toggle, a 44 px checkbox per row, "Select all shown", the two panels. The Library reloads after an import.

## Results (real browser)

| Check | Result |
| --- | --- |
| Before selecting | No checkboxes and no export controls are shown |
| Selecting | The notice is shown; history is checked by default; Export is disabled with nothing selected; the button reads "Export 1 selected" then "Export 2 selected" |
| Keyboard | Tab from the toggle reaches a row checkbox, it shows a focus ring, Space selects it |
| Targets | Checkbox labels 44 px wide; at 375 px every visible button and checkbox is at least 44 px tall and the page does not scroll sideways |
| Export | A `.omnave` file (6,093 bytes) was downloaded; the page said "Saved 2 items as omnave-2026-11-14.omnave." |
| Import on a fresh profile | A PDF-style wrong file: "Choose a study package file ending in .omnave."; a half-copied package: "not a complete Omnave package … nothing was imported", database empty |
| Preview | "2 new items.", each item marked New, "Nothing has been stored yet"; the database was empty while it was open; Cancel closed it and stored nothing |
| Confirm | "Imported 2 new items."; 2 workspaces and 1 original stored; the Library listed both without a reload; the imported note opened with its text |
| Same file again | "Nothing to import", no Import button, nothing written |
| Network | 0 requests outside the app, 0 cloud-looking, no page errors |

## Not verified

- **Progress and Cancel import** in the browser: the import finishes too quickly to press; covered by the unit test and the markup test only.
- **Reduced motion:** the progress bar carries `motion-reduce:transition-none`, checked in source, not by emulating the setting.
- **Share file:** shown only when `navigator.canShare` accepts a file; desktop Edge did not offer it, so it is untested.
- **Screen readers, real phones, Safari/iOS, Firefox**, and the production build.
- **Large Libraries:** the selection list is not virtualised; the 100-item export limit is enforced with a message but not exercised in the browser.
- A package with conflict copies was verified through the commit layer (O5.4), not through this UI.
