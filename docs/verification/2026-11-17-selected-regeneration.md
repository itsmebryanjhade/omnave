# Regenerate selected content — 2026-11-17

Plan: [G1–G5](../superpowers/plans/2026-11-17-selected-regeneration.md). Extends the completed attachment, source-selection and revision slices in the main Desk.

## Delivered

- Saved local cards, quizzes and summaries expose **Regenerate selected content**. Save ordinary edits first. Choose 1–10 cards/questions or one summary passage, explicit sources/excerpts and an optional change request. Cost review freezes those choices; generation requires a second confirmation. Only checked source text, selected material and that request leave the device.
- One request uses one existing cloud draft credit. Existing source limits remain: up to five sources, 80 source characters minimum, 12,000 labelled input characters maximum. Selected material is separately capped at 16,000 serialized characters. Exact matching replacement identities, usable content/keys and real supporting quotes are validated before charging. Insufficient/invalid output refunds; uncertain transport never retries generation automatically.
- Replacements arrive as separate native drafts, with old selected content available for comparison. Edit/save/reopen a draft and explicitly apply. The original title, unselected content, item IDs/order, ratings and completed attempts stay intact. Summary replacement preserves every character outside its saved selection offsets.
- Native database v5 adds only `regenerationDrafts`. Apply checks draft and target revisions and commits content plus an applied receipt atomically. A later edit blocks the stale draft without losing either version. Quota/transaction failure rolls back both content and receipt. Retried apply does not bump the artifact twice, and recovery can save received output without another provider request.
- Each replaced card/question stores its new source snapshot and quote-matched revision refs; untouched artifact source records remain. Summary passage creation records hold applied text and sources. Ordinary saves and portable conflict copies retain/remap those snapshots. Source discovery includes replacement sources. Manual edits do not claim newly verified evidence.
- New exports declare package format v2, preventing older clients from silently stripping replacement-source history. Version 1 remains readable; newer unsupported formats require an update. No hosted SQL change is needed; existing transfer metadata already supports later package versions.

## Verification

| Check | Observed result |
| --- | --- |
| Automated suite | 781 tests: 780 passed, 0 failed, 1 existing Python-dependent ZIP interoperability skip. |
| Focused compatibility/flow checks | 57 package import/export, transfer-client and regeneration checks passed after the package version change. Legacy v1 reads, v2 writes, future-version refusal and hostile fixtures passed. |
| TypeScript/lint | TypeScript passed; repository lint had 0 errors and 96 existing warnings. Changed production modules linted cleanly. |
| Native IndexedDB | Seven checks passed in the isolated fixture, including a real v4-to-v5 upgrade preserving an existing note. The other six also passed in the ordinary local Library using synthetic workspaces. |
| Draft/transaction behavior | Receipt/save edits do not change originals; duplicate receipt keeps edits; apply/reopen/retry increments once; a later committed material save blocks a stale apply and keeps its draft; injected quota failure after content writes rolls back content and receipt before a successful retry. |
| Study history and portability | Completed flashcard events retained their original card-text snapshots; an updated quiz kept its other question and completed attempt. Summary text around a selected passage survived, as did passage source records after manual saving and actual package export/parse. Mixed-version item snapshots followed matching source conflict copies. |
| Main cards UI | Selected the first of two cards, explicitly loaded source revision 2 and confirmed the one-credit quote. Before confirmation there were zero sample generation requests. Captured request contained one selected item and no `PRIVATE UNSELECTED` text. Editing a received replacement disabled Apply until saved. Applied the reviewed text, retained the second card exactly, then reopened the ordinary app and inspected its revision-2 snapshot. |
| Main quiz UI | Selected one of two true/false questions and a saved source. Confirmed, reviewed and applied a valid replacement/key. The other question remained `PRIVATE UNSELECTED` and the artifact still contained two questions. |
| Main summary UI | Keyboard-selected offsets 9–26 (`Energy paragraph.`). Captured request contained only that passage, without surrounding private test text. Review showed the new passage. With every sample-window fetch blocked, Apply completed locally: `Before.` and `PRIVATE UNSELECTED.` remained around the replacement; a passage source record appeared. |
| Responsive view | At 390 CSS px, document and scroll widths were both 390 px; the regeneration panel was 350 px wide. Desktop evidence was captured at 1280 px. Viewport override was reset. |

Final `npm run build` exited 0 and generated 121 offline assets, version `YKRJX8dpy14mqZWKTHNX1-71aefc28`. Temporary public fixture assets were removed before building. Scoped diff checks passed; unrelated working-tree changes were preserved.

![Reviewed replacement and unchanged second card in the ordinary Desk](assets/selected-regeneration-result.jpg)

Source revision detail: [desktop](assets/selected-regeneration-desktop.jpg). Narrow layout: [390 px](assets/selected-regeneration-mobile.jpg).

The fixture is `tests/selected-regeneration.browser.html`, built through the existing generation-check helper. UI provider/allowance responses were explicit local samples in a temporary window; no real provider or credits were used. The sample window/fixture were closed. The retained Desk tab is an ordinary app page without request overrides. Synthetic verification workspaces remain labelled. No dependency installs, hosted migrations, commits or deployment.

## Remaining release checks

Live replacement quality/factual grounding, deployed timeout/refund cleanup, physical phones, Safari/iOS, screen readers and a cold-offline run of this final build remain release gates. Concurrent-save protection was tested through committed native transactions, rather than a manually driven two-tab provider race. Blocking fetch verifies warm draft apply without network, not cold offline startup. Original generation source records remain historical; replaced items/passage records expose their newer inputs separately. Receiving devices must update Omnave before importing v2 exports.
