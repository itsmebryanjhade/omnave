# Track multiple source revisions

Approved 2026-11-17. Extend completed source attachment/selection; no regeneration or local model work in this slice.

- [x] R1: Define validated per-item source revision references and a shared current/changed/missing/error comparison. Record quote-matched sources for generated questions and the supplied sources for new generated cards. Do not present generation inputs as verified factual support; older records retain their existing set-level provenance.
- [x] R2: Preserve item references through draft editing, acceptance, normal saving, export/import and source conflict copies. Reject references without a matching stored source snapshot. Manual edits, stable item IDs, answers, ratings and attempt history remain unchanged.
- [x] R3: Show recorded revisions for individual cards/questions plus a combined source status. Recheck on committed workspace changes in this/other tabs, browser focus and explicit request. Different revisions, missing originals and failed checks remain distinct; snapshots stay readable. No update regenerates or rewrites accepted material.
- [x] R4: Focused tests, real browser local persistence and cross-tab source-change checks, TypeScript/lint/build. Record the exact evidence and open platform/live-quality gates. No provider calls, credits, dependencies, hosted migrations, deployment or commits.

Scope reaches the source metadata helpers, generation/draft normalizers, local study saves, item editors/review displays, provenance wrapper, local workspace-change notifications and portable record validation/remapping. Reuse the existing optional metadata and IndexedDB stores; no legacy backfill or automatic source refresh.

Completed 2026-11-17: [verification](../../verification/2026-11-17-multiple-source-revisions.md). The native acceptance check also exposed a generated true/false choice-format mismatch; review normalization now converts the omitted choices to the manual editor's fixed true/false pair, covered by a regression test. Provider reply validation remains strict.
