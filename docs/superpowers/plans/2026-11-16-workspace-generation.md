# Workspace generation and recovery

Approved in chat on 2026-11-16. Continue the existing Desk; preserve manual work, hosted tools and all unrelated changes. Payment checkout remains out of scope. Existing AI credits still require correct accounting.

## Delivery order

- [x] W1 Credit-safe retries and received-output recovery. One billing identity per job/batch, no automatic regeneration after an uncertain response, and a failed local save retains the received cards for retry/download without another AI call. Injected client/server tests include a lost response after settlement. A response lost before receipt remains uncertain and can consume the single confirmed credit.
- [x] W2 Source-linked artifacts. Keep the source revision and selected text with generated drafts; accepted cards appear from their source workspace. Preserve snapshots through local saving and portable export/import. Source edits mark dependent work outdated without replacing it. Browser links, stale status and review passed.
- [x] W3 Cloud quiz drafts. Reuse the existing AI engine, credit ledger, local quiz storage and editor. Configure 5/10 questions, difficulty and question types; confirm exact text/cost (1 credit); validate answers, duplicates and source evidence; review/edit before accepting. Browser review/edit/accept/reload/start passed using synthetic provider output. Live output quality remains a release gate.
- [x] W4 Cloud summary drafts. Configure concise/detailed/outline/custom; use the same explicit confirmation, source snapshot, safe accounting and recovery (1 credit). Review/edit and accept into a new source-linked workspace without overwriting an existing summary. Browser edit/save/reopen passed using synthetic output.
- [ ] W5 Release verification. Automated tests, TypeScript, lint, production build and browser local save/reopen checks passed ([evidence](../../verification/2026-11-16-workspace-generation.md)). Fresh production cold-offline review, live quiz/summary quality, deployed host timeouts, credit cleanup scheduler and physical-device checks remain open. Earlier flashcard provider checks do not certify these new tasks.

## Constraints

No dependencies, commits, deployment, hosted schema changes or payment-provider setup. No unprompted AI calls or whole-Library uploads. Existing generated drafts are preserved. An uncertain response must never silently authorize another billed generation. Recovery must distinguish locally saved work from work held only in the current tab.
