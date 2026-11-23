# O1.1 — Local note storage verification

**Date:** 2026-11-13. **Scope:** [O1.1](../superpowers/plans/2026-11-13-offline-notes-and-startup.md), storage only. O1.2 editor integration and O1.3–O1.7 are still pending.

## Implemented boundary

- Shared note limits/normalization and immutable revision validation; the hosted service reuses/re-exports the same limits.
- Native IndexedDB `omnave-local-library`, version 1: stable metadata identity and library-scoped workspace/source indexes. Revision comparison, note content, and recent title/timestamp update share one read/write transaction. Successful calls resolve after transaction completion.
- Invalid identity/input, missing records, conflicts (`409`), blocked/unavailable storage, and quota failures have stable errors. No in-memory success fallback, database reset, cache clearing, cloud calls, or automatic migration.
- Browser fixture: `tests/local-note-store.browser.html`, served by `node tests/helpers/serve-local-note-store.mjs`. The loopback-only helper serves that fixture and the two production note modules, transpiled using installed TypeScript. It cannot serve environment/account files and forbids outbound fetches via CSP.

## Evidence

Environment: Windows, Node `26.12.0`, Codex in-app browser on a separate ephemeral loopback origin. All content was synthetic; the user's app/account Library was not accessed. Test servers were stopped afterward.

1. Model tests, store boundary tests, and browser import failed with missing modules before implementation.
2. `node --test --experimental-strip-types tests/local-note-model.test.mjs tests/local-note-store.test.mjs tests/workspace-service.test.mjs`: **21/21 passed**.
3. `npx --no-install tsc --noEmit`: passed.
4. Focused ESLint on the new modules/tests/helper and the hosted workspace service: passed.
5. Eight native-browser checks passed: concurrent identity creation; note creation; fresh-connection retrieval; revision/title updates; other-library isolation; invalid input; simultaneous saves from two independent iframe browsing contexts; failed-write preservation.
6. The simultaneous writers both used revision 2: exactly one committed revision 3, and the other received `SOURCE_VERSION_CONFLICT` / `409`. The final stored content matched the winner.
7. A test-only `QuotaExceededError` thrown by `IDBObjectStore.put` rejected the save and left the previous persisted record unchanged. This simulated a storage failure; it did not fill the actual disk.
8. Full page navigation reopened the committed winner's exact title, Markdown, and revision: passed. This is a storage-reopen check, not a production cold-offline startup check.

`npm test`: **180 passed, 2 failed, 182 total**. The unrelated failures remain visible:

- `tests/desk-ui-contract.test.mjs:24`: still expects the historical non-saving upload preview, while the current upload component has hosted conversion/persistence.
- `tests/welcome-light-theme.test.mjs:40`: timed out waiting for its Next.js welcome page after 45 seconds.

Neither failing test nor its UI was changed for O1.1. No full-suite rerun or unrelated fix was made.

## Pending gates

The main dashboard still uses its existing storage path. O1.2 must connect this store and verify visible draft/save behavior. Browser eviction/persistence permission, real blocked upgrades, production cold-offline startup, export/restore, platform/device testing, and build verification remain in their owning tasks. Native Android persistence, local conversion/AI, and material transfer are later phases.

No dependencies installed, hosted SQL applied, deployment made, or changes committed.
