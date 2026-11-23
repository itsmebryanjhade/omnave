# Workspace generation and recovery — 2026-11-16

Implementation plan: [W1–W5](../superpowers/plans/2026-11-16-workspace-generation.md). These checks cover the main local Desk. They do not certify a deployment, payment processing or a local model.

## Implemented behavior

- Flashcard transport retries use the original job/batch billing identity. A lost response never automatically starts a fresh paid attempt. Received output that cannot enter IndexedDB remains available for save retry or download, with a tab-close warning and a best-effort session copy. Saving recovery uses no provider call. A response lost before receipt can still consume the one authorized credit; the client reports that uncertainty.
- Quiz and summary generation are explicit actions in a saved note's Study tools. Configuration and a separate selected-text/credit confirmation precede the request. Quiz offers 5/10 questions, question types and difficulty; summary offers concise/detailed/outline/custom. Each completed draft uses one existing AI draft credit. No new hosted migration or checkout integration was introduced.
- Server authentication, bounded request bodies, shared reservation/settlement, strict output validation and supporting source quotes protect the new route. Invalid generated output is refunded. An exact supporting quote is a structural check, not proof that every claim is correct; learners still review the output.
- Received drafts persist locally before review. Edits use revision checks. Acceptance atomically creates a new study workspace and deletes the accepted draft; repeated acceptance cannot create a duplicate. Original notes and existing manual artifacts remain intact.
- Accepted work retains its selected source text and revision through local storage and portable packages. Source tabs link to related cards, quizzes and summaries. A later source edit marks dependent work out of date without replacing it. The source snapshot stays readable if its original note is absent on the receiving device.

## Verification

| Check | Observed result |
| --- | --- |
| Full automated suite before the final small validation/navigation edits | 747 tests: 746 passed, 0 failed, 1 skipped. The skip requires Python for an independent ZIP-tool interoperability check. |
| Final focused generation, credits, storage, source and portable tests | 126 passed, 0 failed, including duplicate question identities and accepted-summary note titles. |
| TypeScript and lint | Standalone TypeScript/lint passed; final repository lint passed; production build also passed type checking. |
| Production build | `npm run build` passed with normal host access. The first restricted attempt could not resolve the Google Fonts host or write generated files. The successful postbuild generated 120 offline assets. |
| Native IndexedDB browser fixture | 9 checks passed: v3→v4 preservation, new-adapter persistence, optimistic conflict rejection, atomic acceptance, repeated-accept deduplication, related lookup, portable snapshot roundtrip, quiz keys and source-linked cards. |
| Main-origin store fixture | All 8 applicable checks passed; the existing database was already v4. |
| Main Desk summary | Opened saved synthetic draft, edited it, saved, accepted, reloaded and observed the edited summary. The original source remained available. |
| Main Desk quiz | Opened a five-question synthetic draft, edited question 1, accepted, reloaded and started the saved quiz with the edited prompt. |
| Main Desk cards/source | Source Flashcards tab linked the accepted set. Editing the source showed Out of date on related material. Opening the set preserved the card and the earlier source revision; Start review opened the reveal-answer screen. |

Browser fixtures used actual storage modules and synthetic AI replies. No live provider calls or real AI credits were used for this verification. Synthetic workspaces are clearly named as verification materials. Temporary public fixture files were removed before the build; the repeatable browser fixture remains under `tests/`.

The welcome-theme test now checks component styling without starting a competing development server. That is a static theme contract, not fresh authenticated onboarding verification.

## Remaining release gates

1. Run live quiz and summary generation on representative study sources; review factual support, keys, duplicates, counts, styles, language and latency. Existing live flashcard evidence does not cover these tasks.
2. Verify deployed provider timeout behavior, cancellation and credit recovery. Configure and exercise the existing authenticated credit sweep scheduler; code presence alone does not prove scheduled refunds run. Check current provider terms for the actual accounts in use.
3. Test saved generated-material review after a cold offline start from this production build, plus real storage-full recovery, interrupted browser closure and two-tab conflicts. Test devices, accessibility and mobile layout under the broader release plan.

No dependencies were installed, no hosted database was changed, no payment provider was configured, nothing was deployed and nothing was committed. Pro checkout remains Coming soon.
