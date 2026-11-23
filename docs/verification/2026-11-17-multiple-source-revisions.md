# Multiple source revisions — 2026-11-17

Plan: [R1–R4](../superpowers/plans/2026-11-17-multiple-source-revisions.md). Extends completed attachment/selection flows. No selective regeneration or local inference in this slice.

## Delivered

- Optional per-card/question `{workspaceId,noteId,version}` references resolve against the artifact's frozen source bundle. The same five-source bound applies. Generated question references derive from validated supporting quotes, ignoring model-supplied references. Cards record the supplied inputs without claiming factual support. Rules-based and selected cloze drafts retain their source, with cloze references limited to the text actually selected.
- References survive draft review, acceptance, manual saves, export/import and matching source conflict copies. Dangling/malformed references fail validation before storage/import. Manual additions and older items gain no invented provenance. Existing IDs, answers and history formats are preserved.
- Artifact-level snapshots remain readable above the editor/review, with individual recorded sources available in disclosures. Current, changed, missing original and storage-check failure stay distinct. A changed or divergent revision never rewrites accepted content. Manual edits keep creation records rather than claiming newly verified evidence.
- Revision reads refresh after committed local workspace transactions, including cross-tab BroadcastChannel notices, focus/visibility and explicit retry. Broadcast messages contain only the event name. Read-only/aborted transactions do not announce a saved change. Unsupported broadcasts fall back to focus/retry; notification failure cannot turn a successful save into a reported failure.
- Fixed a discovered generated true/false acceptance mismatch: review normalization supplies the editor's fixed true/false pair when the validated generation reply omits choices. It retains question identity, answer and revisions. Provider response rules were not loosened.

## Verification

| Check | Observed result |
| --- | --- |
| Full suite | 773 tests: 772 passed, 0 failed, 1 existing Python-dependent ZIP interoperability skip. |
| TypeScript/lint | `tsc --noEmit` passed. Repository lint passed with 96 existing warnings and no errors; changed production files linted cleanly. |
| Production build | `npm run build` exited 0; offline manifest generated 120 assets, version `KKNKOMdC9YQ36ykhsE096-21f1d91a`. Temporary browser fixture output removed before building. |
| Reference/quote rules | Valid/invalid IDs, revisions, bounds, duplicate refs, unmatched snapshots, model-supplied ref rejection, quote-matched refs, older/newer/equal-divergent copies, missing source versus storage failure. |
| Portability | Exact edited cards/questions survive export/parse; imported source conflict copies remap snapshots and per-item references together, keeping answer/identity; dangling refs rejected as `PACKAGE_INVALID`. |
| Native IndexedDB | Five browser checks passed: committed notifications versus read/abort; edited card refs after reopening; question refs through draft save/acceptance; unchanged snapshots/content/keys after status reads; actual portable export/parse. Real local modules and storage, synthetic notes/replies only. |
| Main Desk/cross-tab | Cards initially tracked Alpha revision 1 (now 2) and Beta revision 1 (current). Editing/saving Beta in another app tab updated the already-open cards to two changed sources. An unsaved card-front edit and its answer remained intact, then saved successfully; review showed that edited card and its recorded sources. |
| Active quiz | Accepted true/false quiz exposed only Beta in each question's recorded refs. With a practice answer selected, a second Beta edit updated its current revision to 3 without resetting the selected answer. Read-only DOM inspection confirmed `answer: true`; source snapshot still held Beta revision 1 text. |
| Summary/desktop | Accepted summary showed both changed sources, original Beta snapshot and unchanged summary text. Desktop document width and scroll width both 1280 CSS px. |

![Recorded question source remains revision 1 while Beta is revision 3; the selected answer is retained](assets/multiple-source-revisions-desktop.jpg)

The temporary fixture is `tests/source-revisions.browser.html`, built with the existing `tests/helpers/build-generation-check.mjs`. It creates clearly named synthetic local workspaces and uses no provider/network overrides. Temporary public files and verification tabs were removed; the retained Desk tab is the ordinary app. No dependencies, hosted migrations, credit use, commits or deployment.

## Open gates

Live multi-source factual quality, physical phones, Safari/iOS, assistive technology and a cold-offline run of this final production build remain release checks. Missing/error comparisons are covered by injected storage failures, not an actual disk failure. This slice does not certify selective regeneration or rewrite older artifacts' provenance. Existing broader release gates remain in their plans.
