# Choose generation sources — 2026-11-17

Plan: [S1–S5](../superpowers/plans/2026-11-17-generation-source-selection.md). This extends existing cloud generation offers in a local note workspace. Selective regeneration, new offers inside standalone sets/quizzes and local inference are separate slices.

## Delivered

- One shared source picker for cloud flashcards, quizzes and summaries. Learners may include/exclude the current note, choose attached saved copies and edit continuous excerpts. Attaching alone never selects a source for a cloud request. The current note is checked initially, matching the existing single-note flow.
- One to five selected sources; at least 80 characters of actual source text and at most 12,000 combined characters including explicit source labels. There is no silent shortening. Sources longer than the envelope start with an empty excerpt requiring an explicit selection. Unsaved current-note text cannot generate, while independently saved attachments remain selectable.
- A separate confirmation freezes the selected titles, revisions, text and existing credit cost. No source choice starts AI, uploads a Library or spends credits. Empty/invalid choices fail before an allowance read. Unchecked source text is absent from the request. Manual/rules-based tools retain their labelled “from this note” behavior.
- Multi-source snapshots extend existing provenance without a database migration. Server validation checks all members, aggregate bounds, duplicate identities and supporting quotes against individual selected sources. Draft origin is separate from source origin, preserving access when only an attachment is selected.
- Received-output recovery and accepted materials retain all selected snapshots. Accepted summaries keep the combined source working copy. All contributing notes expose related materials; accepted cards, quizzes and summaries expose every selected source link and revision.
- Portable export/import preserves the source bundle. Source conflict copies are followed only when the original note identity matches; a missing old note is not silently linked to a different imported note.

## Verification

| Check | Observed result |
| --- | --- |
| Automated tests | Full suite passed with one pre-existing Python-dependent ZIP interoperability skip. The focused source/generation/credit/storage/portable run passed 137 tests. |
| TypeScript, lint, build | TypeScript and repository lint passed. Final `npm run build` exited 0 and generated 120 offline assets. |
| Native IndexedDB browser check | Six checks passed: attachment-only draft remains in its originating workspace; multi-source snapshots and per-source quotes survive acceptance; every source finds related artifacts; quiz keys/sources survive; cloud card drafts/accepted sets retain sources; portable packages retain sources and the combined summary working copy. |
| Main summary UI | Unchecked current note, selected Alpha/Beta attachments and shortened Alpha to one sentence. Empty selection made zero allowance/generation requests. Confirmation showed both revisions and the exact chosen text. A sample reply entered real local review/acceptance with both source links. |
| Main quiz UI | Selected only Beta, excluding the current note and Alpha. The captured request retained the originating workspace and only Beta's snapshot. Five sample questions entered real review/acceptance; accepted quiz linked only Beta. |
| Main cloud cards UI | Chose Alpha/Beta, confirmed the unchanged one-credit/ten-card quote, received a sample batch, reviewed and accepted it. Captured request contained both source labels and no unselected primary text; accepted set exposed both sources. |
| Explicit dispatch | The temporary UI harness observed exactly three allowance reads and three confirmed generation requests across the three tools. No unselected `PRIVATE_UNSELECTED` fixture text appeared in those generation requests. |
| Narrow view | Observed at 300 CSS px: document width remained 300 px and generation panel width 260 px. Final ordinary preview was 638 px. Viewport override was reset. Long labels use wrapping and flexible minimum widths. |

The temporary harness supplied sample allowance/provider replies in an isolated browser window; it did not call the real authenticated AI endpoints or debit real credits. Server auth, invalid-source rejection and credit settlement were checked separately with injected route dependencies. The sample window was closed and public test assets removed before production build; the retained preview is an ordinary app tab with no reply override. Synthetic verification workspaces remain clearly labelled.

![Source picker in the ordinary local Desk](assets/2026-11-17-generation-source-selection.jpg)

No dependencies were installed, no hosted schema or payment setup changed, nothing was committed and nothing was deployed.

## Remaining release checks

Live multi-source output quality, factual support and provider behavior still need representative material. Deployed timeouts/cancellation/refund scheduling, cold-offline review of the latest production build, physical devices, Safari/iOS and screen readers remain release gates. Sample replies certify the selection/review/persistence flow, not AI answer quality. Existing accepted content is never selectively replaced by this slice.
