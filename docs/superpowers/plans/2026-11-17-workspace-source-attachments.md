# Multiple source attachments

Approved 2026-11-17. Extend the existing local Desk only. Local AI is deferred beyond the first release. This slice attaches sources; selecting multiple generation inputs and selective regeneration follow separately.

- [x] A1: Persist an ordered, revision-checked list of attached note/document text snapshots on any local workspace. Old workspaces default to no attachments. Save atomically, reject self/duplicate/unfinished/foreign-library references and preserve unrelated edits. Detach never deletes the source. Pure validation and native IndexedDB checks passed.
- [x] A2: Shared Sources panel in note/document, flashcard and quiz workspaces. Multiple Library selection, search, save, inspect text, open originals, explicit source-copy refresh and detach. Main-browser note/flashcard/quiz and reload checks passed; 390 px picker had no horizontal overflow and 44 px controls.
- [x] A3: Source copies survive note backup and portable export/import. Attachment changes participate in conflict detection; references follow source conflict copies when both travel. Roundtrip, duplicate import, conflicting revision and malformed-import tests passed.
- [x] A4: 756 automated tests: 755 passed, 1 existing Python-dependent skip. TypeScript, repository lint and production build passed; 6 native browser storage checks plus main UI checks passed. [Evidence and remaining release checks](../../verification/2026-11-17-workspace-sources.md).

Use the existing IndexedDB workspace store; no hosted SQL, dependency installation, commits or deployment. Source copies are plain text, with at most five attachments and 500,000 combined text characters per workspace. Imported originals remain in their source Library items; attaching/exporting a text copy does not copy the original document file automatically. Existing generated-material provenance stays separate from these learner-managed references.
