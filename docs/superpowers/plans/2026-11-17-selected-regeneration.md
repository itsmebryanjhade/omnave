# Regenerate selected content

Approved continuation of the Study Desk transformation, 2026-11-17. Builds on source selection and revision tracking; no restart, local AI, hosted data migration or commits.

## Learner flow and boundaries

From a saved local card set, quiz or summary: open **Regenerate selected content**, select 1–10 cards/questions or one nonempty summary passage, choose explicit saved sources/excerpts and optionally request a change. A separate confirmation displays the selected content, exact sources and one-credit quote. The cloud receives only those choices. No opening, selecting or refreshing starts generation.

Output is a separate local draft. Compare old/new text, edit replacements, save the draft and explicitly apply it. Apply preserves the artifact title, unselected bytes/items, item IDs/order, ratings and completed attempts. It increments the artifact revision once and records the new sources only for replaced content. Existing manually edited material changes only when explicitly selected and approved. Keep historical snapshots for untouched content, including different revisions of the same source. No automatic source refresh or regeneration.

Use current source copies only after an explicit refresh. Source choice remains bounded to 5 sources / 12,000 labelled characters and at least 80 source characters. Selected content is bounded separately; one request replaces at most 10 items or one passage and costs one existing cloud draft credit. Invalid output fails/refunds through the existing ledger. No automatic retry after an uncertain response. Received output survives local-save errors with retry/download recovery. Local draft review/apply works without cloud access.

Apply is one IndexedDB transaction with artifact and draft revision checks and an applied receipt for idempotent retries. If another tab changes the artifact, keep both current content and the draft; never rebase or overwrite silently. A native v5 additive store holds regeneration drafts; prior stores remain intact. Drafts do not enter portable packages; accepted per-item/passage source snapshots do. New exports use package format v2 so older apps ask for an update rather than silently stripping replacement-source history. Current readers still accept v1 packages.

## Ordered milestones

- [x] G1 — Contract and pure rules: bounded selections, source/privacy envelope, prompts/schema/reply validation, comparison and selected-only application. Tests prove unchanged items/text, stable IDs, mismatched/duplicate output rejection, stale revisions and multi-revision provenance.
- [x] G2 — Local persistence and portable metadata: additive draft store, receive/edit/apply receipts, conflict/quota behavior, accepted source metadata validation and remapping. Verify native transactions and no history rewrites.
- [x] G3 — Authenticated cloud request: reuse existing generation engine and credit reserve/settle rules; validate before reservation, validate output before charge, handle cancellation/duplicate/invalid replies. No live provider calls during implementation checks.
- [x] G4 — Main Desk flow: saved editors expose selection, source refresh/confirmation, before/after review, draft editing/recovery and explicit apply. Preview/hosted/manual study retain their behavior. Accessible controls and narrow layout use the existing design.
- [x] G5 — Verify: focused tests, native browser create/review/apply/reopen plus peer-save revision conflict and network-blocked apply; TypeScript/lint/full suite/build. [Evidence](../../verification/2026-11-17-selected-regeneration.md) distinguishes the native conflict simulation and warm offline check from remaining physical/live release gates.

Scope: generation model/client/server route, existing native storage upgrade, editor entry points, provenance displays and portable allowed fields/remapping. Reuse `generateStructured`, credited generation, existing source picker, revision comparisons and recovery helpers. No dependencies, unselected-content cloud upload, wholesale set replacement, public deployment or live credit spend.

Completed 2026-11-17: 780 automated tests passed, one existing interoperability skip; native storage and all three sample-backed main UI paths passed. Final production build generated 121 offline assets. Live quality, deployed billing recovery and platform release checks remain separate.
