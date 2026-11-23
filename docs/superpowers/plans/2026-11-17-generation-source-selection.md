# Choose generation sources

Approved 2026-11-17. Extend existing cloud flashcard, quiz and summary generation in the main local Desk. Keep source attachment complete; selective regeneration and local AI remain separate work.

- [x] S1: Bounded, backwards-compatible multi-source snapshots and selection rules. One to five sources/excerpts, exact revisions/text, unknown/duplicate/invented selections rejected. The existing 80–12,000-character envelope is enforced without silent trimming; labels count toward the upper bound.
- [x] S2: Shared local picker in cloud flashcard, quiz and summary generation. Current note starts checked; attachments are opt-in. Empty selections fail before an allowance read. Exact frozen source text/revisions and existing credit costs precede confirm. Main browser checks passed using temporary sample replies.
- [x] S3: Server bundle/evidence validation and distinct originating workspace. Received drafts stay in that workspace even when the current note is excluded. Duplicate-request and received-output recovery checks pass.
- [x] S4: Selected snapshots survive review, acceptance and portable packages. Every contributing source exposes its related artifacts and source link. Matching source conflict copies are remapped; snapshots of missing old note identities stay independent. Existing work is preserved.
- [x] S5: Full automated suite passed with one existing Python-dependent skip; 137 focused tests passed. Six native browser persistence checks and all three main UI flows passed with sample allowance/provider replies. TypeScript, repository lint and final production build passed. [Evidence and remaining release gates](../../verification/2026-11-17-generation-source-selection.md).

No dependencies, hosted migrations, commits, deployment or payment setup. Existing rules-based “from this note” tools keep their clearly labelled scope. This slice adds selection to existing generation offers; adding/regenerating content in existing standalone sets/quizzes follows separately.
