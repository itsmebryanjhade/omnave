# Multiple source attachments — 2026-11-17

Plan: [A1–A4](../superpowers/plans/2026-11-17-workspace-source-attachments.md). Scope is local source attachment, not multi-source AI generation or selective regeneration. Optional local AI is deferred beyond the first release.

## Delivered

- The main local note/document, standalone flashcard and standalone quiz workspaces share an Attached sources panel. Learners search and select existing saved notes or converted documents, save, inspect attached text, open the source, detach or explicitly update a changed copy.
- At most five attached text copies, with 500,000 combined text characters, are stored on the existing workspace record. Existing workspaces need no database upgrade. There is no dependency or hosted migration.
- Saving checks a separate attachment revision in one IndexedDB transaction. Self references, repeated sources, unavailable new sources, unfinished document conversion, foreign-library sources and stale writes are rejected. Note/card/quiz content and original documents remain intact. Detaching removes only the reference and its saved copy from that workspace.
- Source copies remain pinned to their saved revision. A later source edit is reported; only Update saved copy changes the attached snapshot. The saved text remains readable if its original is unavailable on a receiving device.
- Note backups and portable packages preserve attachments and validate their fields and size. Differing attachments produce conflict copies; source links follow imported source copies when both items travel. An attached text copy does not silently copy the source's original document file; export the source Library item separately when that original is needed.
- Attaching, reading, saving and detaching trigger no LLM calls, cloud uploads or credit changes. Existing generated-artifact provenance remains distinct from learner-managed reference attachments.

## Checks

| Check | Result |
| --- | --- |
| Full automated suite | 756 tests: 755 passed, 0 failed, 1 existing skip requiring Python for independent ZIP interoperability. |
| TypeScript, lint, build | Standalone TypeScript passed; final repository lint and `npm run build` passed. Postbuild generated 120 offline assets. |
| Native browser persistence | Six checks passed using actual storage modules: multi-source note/document persistence across adapters; note edits preserve attachments; stale and foreign-library saves rejected atomically; explicit refresh and safe detach; injected quota failure preserves committed sources; standalone flashcard attachments. |
| Main note UI | Selected/searched sources, detached and reattached a document, saved, reloaded and read its Markdown copy. Editing the original note showed a changed-copy notice; explicit refresh updated its revision and text. Primary-note editing still saved with attachments intact. |
| Standalone tools | Flashcard workspace displayed both attachments and its unchanged card. An existing synthetic quiz accepted two sources; reload preserved both without changing its five questions. |
| Phone width | At 390 px, document width was 390 px, source panel 350 px; source-picker labels, search and action controls were at least 44 px high. Viewport override was reset. |
| Portable/backups | Roundtrip without original source workspaces; unchanged re-import; attachment-only conflict; links remapped to source conflict copies; note restore conflict; malformed package/backup rejection. |

Fixtures used synthetic note text and a synthetic completed-document record; they do not re-qualify DOCX conversion. The injected quota exception checks rollback, not a physically full device. Temporary browser-check assets were removed before production build. No credentials or real provider calls were used. Nothing was committed or deployed.

![Main local workspace with two attached sources](assets/2026-11-17-workspace-sources.jpg)

## Not certified here

Physical phones, Safari/iOS, a cold offline startup of this production build, screen readers, and browser-forced storage eviction remain release checks. The browser tests exercised independent adapters and stale revisions, not a simultaneous two-live-tab editing session. Multi-source generation and selective regeneration have not been implemented by this attachment slice; the existing generation confirmation still controls its own single selected source.
