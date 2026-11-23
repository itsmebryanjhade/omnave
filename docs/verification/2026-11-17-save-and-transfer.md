# Save and transfer safely — 2026-11-17

Plan: [ST1–ST3](../superpowers/plans/2026-11-17-save-and-transfer-safely.md). Continue the existing native saving and portable-package implementation. The user explicitly requested **file transfer only for now**; hosted account transfer remains O5B.7.

## Changes

Existing file export/import needed no additional product code. Package v2 already retains reviewed replacements and their sources; unaccepted regeneration drafts and apply receipts stay on the sending device.

Four failing regression checks identified transfer-client safety gaps. Invalid download sizes/checksums now fail before fetching bytes. Oversized streams are cancelled before excess chunks are accumulated, interrupted/cancelled reads return clear errors, and reader locks are released. Failed upload cleanup claims removal only when the server confirms deletion; otherwise it reports that removal could not be confirmed. These account-client changes were checked locally with fake responses, without a live account transfer.

## Observed checks

| Check | Result |
| --- | --- |
| Focused client/routes | 22 passed, including the four new safety regressions. |
| Full automated suite | 785 total: 784 passed, 0 failed, 1 existing Python-dependent ZIP interoperability skip. |
| TypeScript/changed production lint | Both passed. |
| Production build | Passed; 121 offline assets, version `qK_E1klSz1T7MXNY2h_0_-f13f5f64`. Temporary fixture assets were removed before building. |
| Native v2 export | Saved reviewed card/question/passage content exported; unaccepted drafts and receipts omitted. |
| Independent receiver | Preview wrote nothing; four workspaces imported into a separate local Library ID. Subsequent native reads retained mixed source revisions, item refs, attachments, summary passage sources, untouched content and exact original file bytes. |
| Repeated import/history | Four unchanged workspaces, no new copies; two flashcard events and one quiz attempt retained unchanged. |
| Receiver conflict | Existing private receiver text survived; imported copies remapped item refs and passage sources to the matching copied note. |
| Quota failure | Injected failure adding an original aborted that workspace's transaction; no partial document/original remained. Earlier complete workspaces remain available. |
| Real file/Library controls | Downloaded the native export as a real `.omnave` file. Main Library import first reported all four items already present. After a later synthetic source edit, preview proposed one copy and three unchanged items. Explicit Import completed with that result; Library showed both the later edit and imported copy. |

![Library retains the later edit beside the imported copy](assets/2026-11-17-save-transfer-library.jpg)

[Six native browser checks](assets/2026-11-17-save-transfer-native.jpg) use `tests/save-transfer.browser.html` and the existing temporary fixture builder. Only synthetic notes/materials were added to the ordinary Library; receiver checks used separate randomly named Library IDs in native IndexedDB. No existing material was deleted or replaced. The temporary fixture tab and public assets were removed; the ordinary Library tab remains available.

## Limits and remaining release checks

This verifies file download/import and native storage in one desktop browser with independent local Libraries. A physical laptop-to-phone transfer, Safari/iOS, storage eviction and a cold-offline run of the final build remain unverified. Receiving apps must support package v2. The exported file contains selected study content and original files without encryption; learners should store/share it privately.

Hosted O5B.7 remains unchecked at the user's request. No sign-in, account upload/delete, hosted migration, AI generation, dependency installation, commit or deployment was performed. Live generation quality and deployed recovery remain separate release gates.
