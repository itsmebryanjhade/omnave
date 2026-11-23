# Account Transfer of Study Packages Implementation Plan (O5-B)

> **For agentic workers:** REQUIRED: `incremental-implementation`, `test-driven-development`, `security-and-hardening` (private user documents in hosted storage), `api-and-interface-design` (routes), `frontend-ui-engineering` for UI tasks. Do not install dependencies, commit, deploy, or apply hosted SQL without the user's authorization. **Nothing below is implemented. Tasks O5B.1 onward wait for the decisions in the next section.**

**Goal:** A signed-in learner who has already exported a study package (O5-A) can, **only when they choose**, put that same file in a private area of their own account, see it on another signed-in device, download it, and import it through the existing preview and commit flow. Nothing is uploaded automatically, nothing syncs, and the Library is never copied to the cloud as a whole. The downloaded bytes are **not** "available offline" until the O5-A import commits.

**What does not change:** the package format, its validation and conflict rules, and the importer (O5.3 and O5.4). O5-B only moves one opaque, already-exported file between devices. The importer still treats the downloaded file as hostile input, so a damaged, swapped or tampered file is refused exactly as a file from a USB stick would be.

**Spec and context:** [O5 plan](2026-11-14-portable-packages.md) (decisions 3 and 5, O5-B outline), [verification of O5-A](../../verification/2026-11-14-portable-packages.md), [Engineering rules](../../engineering/ENGINEERING_RULES.md) §1 (RLS, additive migrations, owner checks), the existing private bucket and policies in `supabase/migrations/20261003152202_phase1_foundation.sql` and `20261023135757_anydoc_upload_persistence.sql`, and the route-handler pattern in `features/desk/server/uploadRouteHandlers.ts`.

## What I found in the code

- A private bucket `study_materials` exists with per-user folder policies (`(storage.foldername(name))[1] = auth.uid()`), a 50 MiB ceiling, no UPDATE policy, and an insert policy that requires a database row to exist first. O5-B should copy that pattern in its own bucket rather than reuse this one (different file type, different retention).
- Route bodies are small on typical hosting (a few MiB), and packages can reach 100 MiB, so the file must go **directly to Storage through a signed upload URL**, never through a route body.
- `app/api/account/route.ts` deletes a user's `study_materials` objects when an account is deleted. A new bucket needs the same cleanup, or deleted accounts would leave documents behind.
- Handlers take injected dependencies (`authenticate`, services), which makes route tests possible without a hosted project.

## Decisions needed from you

1. **Where files live (blocks O5B.1).** Proposed: a new private bucket `study_transfers`, path `<user id>/<transfer id>.omnave`, with its own row-level-security policies. Not public, never a public URL.
2. **Retention (blocks O5B.1 and the wording in O5B.6).** The outline proposed 30 days. I recommend **7 days plus "Delete now"**, and an offer to delete after a successful import: these are copies of the learner's private documents, the transfer use case is "today or this week", and a shorter default means less to explain and less to leak. Say which you prefer, and who may delete (proposed: only the owner, plus automatic expiry).
3. **Size limit (blocks O5B.1).** Hosted Storage has its own per-file cap per plan (the free tier's is 50 MiB; the existing bucket is capped at 50 MiB). Proposed: **50 MiB per transfer** unless you confirm your project's plan allows more, with the message "For larger packages, send the file yourself (USB, AirDrop, a drive)". The local package limit stays 100 MiB.
4. **Quota (blocks O5B.1).** Proposed: at most **5 active transfers and 150 MiB in total per account**, enforced in the route, not just the UI. Say if paid and free plans should differ.
5. **Encryption.** The file is stored privately and encrypted at rest by the storage provider, but **the service could read it**. Proposed: say so plainly in the send dialog; leave a learner-chosen passphrase (WebCrypto, shared with O5 decision 5) for later. Say if you want it in O5-B instead; it adds a passphrase prompt on both devices and makes a forgotten passphrase unrecoverable.
6. **Expiry mechanism.** Proposed: expired transfers are hidden and refused immediately (checked on every read), and cleaned up by a scheduled database job where `pg_cron` is available, plus opportunistically on every list or create. Say if enabling `pg_cron` on your project is acceptable; without it, cleanup relies on the opportunistic path alone.
7. **Retention wording shown to the learner.** I will draft it and show you before it is used. It must be true: where it is stored, who can read it (the learner, and the service), how long, and how to delete.
8. **Hosted verification.** O5B.7 needs a hosted test project with the SQL applied by you and a **signed-in session that you create** (I will not enter passwords). It also needs a second account to prove another user cannot see or fetch a transfer; tell me whether you will provide one, or accept a database-level policy test instead.

## Answers recorded (2026-11-14: "Approve defaults")

1. Bucket: new private `study_transfers`, path `<user id>/<transfer id>.omnave`.
2. Retention: **7 days** plus Delete now; the importer offers to delete after a successful import. Only the owner can delete; otherwise automatic expiry.
3. Size: **50 MiB per transfer** (matches the existing bucket cap). Still to confirm: that your hosted plan's per-file Storage cap is at least 50 MiB.
4. Quota: **5 active transfers and 150 MiB per account**, enforced in the database and in the route. One limit for all plans for now.
5. Encryption: none in O5-B; the send dialog says plainly that the service can read the file.
6. Expiry: expired transfers are invisible and refused at once. **Correction found while writing the SQL:** deleting rows from `storage.objects` with SQL does not remove the stored file, so cleanup cannot be a pure database job. Cleanup therefore uses the Storage API: opportunistically for the owner on every list and create, plus a sweep route called by a scheduler and protected by a secret (O5B.4). This needs one decision from you later: which scheduler (Supabase cron calling the route, or your host's cron) and a `CRON_SECRET` value you set; without it, only active accounts get cleaned up.
7. Retention wording: drafted in O5B.2 and shown to you before it is used.
8. Verification: policy isolation is covered by a database test (`supabase/tests/study_transfers_test.sql`); a live second account is optional and still welcome. A hosted test project and your own sign-in are needed for O5B.7.

## Global constraints

- **Explicit and visible.** Every send and every download is a deliberate button press with a confirm step. No background upload, no sync, no upload on reconnect. Offline, the transfer controls are disabled with an explanation; local work is never blocked or slowed by them.
- **Zero AI and zero credit footprint.** No model, no usage ledger entry.
- **Owner-only.** Every route calls `requireAuthenticatedUser()` and filters by `user_id`; row-level security is the second lock. A transfer ID of another account returns 404, not 403.
- **Not reachable from local-mode routes.** The routes live under `/api/transfers`, require a hosted session, and are never called by the `?storage=local` code paths; the Library panel for hosted transfer renders only when a signed-in hosted session exists.
- **The file stays untrusted.** After download the SHA-256 recorded at send time is checked, and then the whole O5-A validation still runs; the row's hash protects against transport damage, not against a malicious owner, and nothing relies on it for safety.
- **Additive migration only**, written by me for you to review and apply; no existing table, policy or bucket is changed.
- **Nothing becomes "available offline" because it was downloaded.** The download lives in memory (or a temporary object that is discarded) until the importer commits; closing the tab loses nothing the learner had.
- Preserve visual identity, 44 px targets, focus rings and reduced motion; no new dependency.

## Design

```
Device A                         Server                         Device B
export (O5.2)  ──confirm──▶  POST /api/transfers           
file in memory                 validate size/limits/quota
                               insert row (pending), return
                               signed upload URL ─────────▶
PUT file to Storage ◀────────  (path <uid>/<id>.omnave)
POST …/complete  ───────────▶  check object exists and size,
                               row → ready, expires_at set
                                                            GET /api/transfers   (list own, unexpired)
                                                            GET …/download → short-lived signed URL
                                                            fetch → Blob → SHA-256 vs row
                                                            parsePackage → preview → import (O5.3/O5.4)
                               DELETE /api/transfers/[id]  ◀ "Delete now" / after import
```

**Table `study_transfers`** (owner-scoped RLS: select and delete own rows; inserts and status changes only through the routes' service role or a security-definer function): `id uuid`, `user_id`, `file_name`, `size_bytes`, `sha256`, `package_schema_version`, `workspace_count`, `record_count`, `original_count`, `includes_history`, `status` (`pending`, `ready`), `created_at`, `expires_at`, `completed_at`. No workspace titles or content are stored in the row; the list shows file name, date, size and counts only.

**Storage policies** (bucket `study_transfers`, private, `file_size_limit` from decision 3): select and delete only inside the owner's folder; insert only inside the owner's folder, only the extension `omnave`, and only when a `pending` row for that exact path exists; **no update policy**, so a file cannot be replaced after upload.

## File responsibilities

| Boundary | Existing code to reuse | Scoped additions |
| --- | --- | --- |
| Rules | `portable/portableUi.ts` limits, `DEFAULT_PACKAGE_LIMITS` | `features/desk/transfer/transferRules.ts` (limits, quota, expiry, status, wording; pure) |
| Schema | Policy pattern of `study_materials` | `supabase/migrations/<timestamp>_study_transfers.sql` (written for review, applied by you) |
| Server | `uploadRouteHandlers.ts` injection pattern, `requireAuthenticatedUser` | `features/desk/server/transferService.ts`, `transferRouteHandlers.ts`, thin `app/api/transfers/...` routes |
| Account deletion | `app/api/account/route.ts` | Remove the owner's `study_transfers` objects too |
| Client | `fetch`, `crypto.subtle`, O5-A `parsePackage` | `features/desk/transfer/transferClient.ts` (upload with progress, list, download and verify, delete) |
| UI | `PortableExportControls`, `PortableImportPanel` | `TransferSendPanel.tsx`, `TransferInboxPanel.tsx`, shown in the Library only for a hosted signed-in session |

## Tasks

### O5B.1 — Decisions, schema and policies
**Description:** Record your answers to decisions 1 to 8; write the additive migration (table, RLS, bucket, storage policies, optional expiry job) for you to review and apply.
**Acceptance criteria:**
- [x] Decisions recorded in this plan with your answers.
- [x] The SQL only adds objects; every table has RLS with explicit select, insert, update and delete behavior; storage policies match the Global constraints.
- [x] Static schema tests (like `tests/library-schema.test.mjs`) assert RLS enabled, owner scoping, no update policy, extension and path checks, and no `drop` of existing objects.
- [x] You applied `supabase/migrations/20261114120000_study_transfers.sql` on the hosted project (the SQL editor reported success and the `study_transfers` table is listed).
- [x] You applied the guard fix `20261114130000_study_transfers_guard_fix.sql` and re-ran `supabase/tests/study_transfers_test.sql` on the hosted project: **all 13 checks passed** (2026-11-14), including completion, immutability, other-account isolation and the quota.
- [x] Storage cap: the hosted dashboard shows the `study_transfers` bucket as 50 MB with 3 policies (select, insert, delete), and the organization is on the Free plan, whose per-file maximum is 50 MB. The project-wide Settings value was not shown; a glance at Storage > Settings is optional.
- **Note:** the Free plan includes 1 GB of storage in total (0.191 GB used now), shared by every account's materials and transfers; the 150 MiB per-account transfer quota can add up if many accounts use it.
- **Found by the first real run of the database test (2026-11-14):** the completion guard read the new row's `storage_path`, a stored generated column that PostgreSQL computes after row triggers, so completing a transfer could never find the uploaded file. The fix migration reads the old row's value. Three test checks also passed the message where pgTAP expects the error code; corrected. The other rules (bounds, quota, other-account isolation) passed on the first real run.
**Verification:** schema tests pass; you review the SQL and apply it (I do not). **Dependencies:** your decisions. **Files:** the migration, `tests/transfer-schema.test.mjs`. **Scope:** S.

### O5B.2 — Pure transfer rules
**Description:** Limits, quota arithmetic, expiry, status transitions and the exact retention and notice wording.
**Acceptance criteria:**
- [x] Refuses a size above the limit, a file name not ending in `.omnave`, a hash that is not 64 hex characters, counts above the O5 limits, and a quota overrun (count and bytes), each with a specific message.
- [x] `isExpired(row, now)` and "visible to the owner" agree at the boundary; status can only go `pending` → `ready`.
- [x] The wording states storage location, who can read it, the retention period from decision 2 and how to delete.
**Verification:** `tests/transfer-rules.test.mjs`. **Dependencies:** O5B.1. **Files:** `transferRules.ts`, the test. **Scope:** S.

  Status: done. 7 tests in `tests/transfer-rules.test.mjs`; the wording is `TRANSFER_NOTICE` in `features/desk/transfer/transferRules.ts` for your review before it is shown to anyone.

### O5B.3 — Server service and routes
**Description:** `POST /api/transfers` (validate, check quota, insert `pending`, return a signed upload URL), `POST /api/transfers/[id]/complete` (check the stored object's existence and size, mark `ready`, set `expires_at`), `GET /api/transfers`, `GET /api/transfers/[id]/download` (short-lived signed URL), `DELETE /api/transfers/[id]`.
**Acceptance criteria:**
- [x] Unauthenticated: 401. Another account's ID: 404. Expired or `pending` transfers are never downloadable.
- [x] Quota and size are enforced server-side; a `complete` call whose object is missing or of a different size fails and leaves the row `pending`.
- [x] `DELETE` removes the object and the row; a failure of either is reported and retryable, never silent.
- [x] Stale `pending` rows (an upload that never completed) and expired rows are removed, objects first and rows second, on list and create.
**Verification:** `tests/transfer-routes.test.mjs` with injected fakes (pattern of `anydoc-upload-routes.test.mjs`); `tsc`; eslint. **Dependencies:** O5B.2. **Files:** service, handlers, 3 route files, test. **Scope:** M.

  Status: done against fakes. 10 tests in `tests/transfer-routes.test.mjs`. The service and routes have not yet run against the hosted project: the Supabase store (`transferSupabaseStore.ts`) is type-checked only, and `createSignedUploadUrl`, the completion trigger and the real quota are first exercised in O5B.7. The upload itself (browser to signed URL) is O5B.5.

### Checkpoint: after O5B.1 to O5B.3
- [ ] Schema, rules and routes tested; you have reviewed and applied the SQL on the hosted test project; no UI yet; `tsc`, eslint and the full suite pass.

### O5B.4 — Account deletion and expiry cleanup
**Description:** Account deletion also removes the owner's transfer objects; the sweep route for decision 6 (Storage API, not SQL), protected by a secret and callable only by the scheduler.
**Acceptance criteria:**
- [x] The account route removes `study_transfers` objects in batches, and reports a failure rather than ignoring it, as it does for `study_materials`.
- [x] A test proves the removal list covers all of the owner's paths and none of another account's.
**Verification:** extend the existing account route test; schema test for the job if enabled. **Dependencies:** O5B.3. **Files:** `app/api/account/route.ts`, its test, migration addendum. **Scope:** S.

  Status: done against fakes. `transferCleanup.ts`, `transferSweepHandler.ts`, `transferAdminStore.ts`, the account route and `app/api/transfers/sweep`. 7 tests in `tests/transfer-cleanup.test.mjs`. The sweep route answers 503 until `CRON_SECRET` (24+ characters) is set and something calls it with `Authorization: Bearer <secret>`: **you still need to choose the scheduler and set the secret.** The account route's change is checked as text, not run, and nothing has run against the hosted project.

### O5B.5 — Client service
**Description:** Upload the exported blob with progress and cancel, list, download with progress, verify the hash, delete.
**Acceptance criteria:**
- [x] A failed or cancelled upload leaves no `ready` row; the learner is told, and nothing local changes.
- [x] A downloaded file whose SHA-256 differs from the recorded one is rejected before `parsePackage` runs.
- [x] Offline or signed-out calls fail fast with an explanation and no request is sent.
**Verification:** `tests/transfer-client.test.mjs` with a fake `fetch`. **Dependencies:** O5B.3. **Files:** `transferClient.ts`, the test. **Scope:** S.

  Status: done against a fake `fetch`. 8 tests in `tests/transfer-client.test.mjs`. The real browser upload (an XMLHttpRequest PUT of the form the signed upload URL expects, `browserTransferDeps`) is the one part not exercised until O5B.7.

### O5B.6 — Send and receive UI
**Description:** After an export, "Send to my account" opens a confirm showing the notice, retention and size; the Inbox lists unexpired transfers with Download and import, and Delete now; after a successful import it offers to delete the transfer.
**Acceptance criteria:**
- [x] Nothing is uploaded before the confirm; nothing is downloaded before the press; both show progress with Cancel; the Library lists imported items only after the O5.4 commit.
- [x] Hidden for local-only use and signed-out sessions; disabled offline with an explanation; keyboard, 44 px and reduced motion preserved.
**Verification:** source-contract tests plus browser checks in O5B.7. **Dependencies:** O5B.5. **Files:** two panels, `LocalLibraryView.tsx`, a test. **Scope:** M.

  Status: done for everything that needs no hosted session. 5 contract tests in `tests/transfer-ui.test.mjs`; in a real browser (the dev server on port 3000, signed out) the Library made no account request on load or on opening the panel, Fetch made exactly one request and showed a clear "not signed in" message with a sign-in link, the confirm step stated the retention and the missing encryption, Cancel sent nothing, and a signed-out Send was refused at registration with no upload and no change to the Library; layout and 44 px targets hold at 375 px.
  **Design change from the plan:** the account controls are collapsed behind one button (`AccountTransferPanel`) and make no request until it is used, instead of being hidden for signed-out sessions, because even a silent session check on load would be an unrequested cloud request from the local Library. A download reuses the O5.5 import preview (`PortableImportPanel`, opened through a handle) and, after a clean import, the transfer's row offers "Delete from my account".
  **Not verified until O5B.7:** any signed-in behavior, the real upload and download, Send/Fetch while offline, and the delete flows.

### O5B.7 — Verify account transfer end to end
**Description:** Two browser profiles signed in to the same hosted test account (your sign-in).
**Acceptance criteria and checks:**
- [ ] Export on profile A, send, see it on profile B, download, preview, import, restart, and review offline with the server stopped; no request carries Library content other than the one file.
- [ ] Hash mismatch (a changed object), expired, deleted and quota-exceeded transfers each show a specific message and change nothing locally.
- [ ] Another account cannot list, download or delete the transfer (a second account, or a database-level policy test).
- [ ] Account deletion removes the objects; "Delete now" removes the object and row.
- [ ] Evidence recorded in `docs/verification/<date>-account-transfer.md` with every gate not covered; nothing committed.
**Dependencies:** O5B.1 to O5B.6 and your hosted environment. **Scope:** M.

## Risks and mitigations

| Risk | Impact | Mitigation |
| --- | --- | --- |
| Private documents held in the cloud | High | Opt-in per send, short default retention, delete-now, owner-only RLS, plain wording, expiry cleanup, account-deletion cleanup |
| Orphaned files (upload without `complete`, deleted account) | Medium | Row-first insert policy, opportunistic and scheduled cleanup, O5B.4 |
| Plan upload cap below the package limit | Medium | Transfer limit follows the hosted cap (decision 3) and the message points to manual transfer |
| A tampered object | Low | Hash check plus the full O5-A validation; nothing trusts the file |
| Confusing "downloaded" with "available offline" | Medium | Download stays temporary; the Library lists only committed imports; wording says so |
| Cost of storage | Low | Quota, expiry, size cap |

## Open questions

- Which of the decisions above do you want to change? The defaults I recommend are in each item.
- Is the hosted verification project the same one used for the existing hosted path?
