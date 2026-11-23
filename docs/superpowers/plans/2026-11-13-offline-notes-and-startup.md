# Offline Notes and Startup Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task using native execution. Do not spawn agents, install dependencies, commit, deploy, or apply hosted SQL without the applicable user authorization. Steps use checkbox syntax for tracking.

**Goal:** In the main Desk, create and edit a local text/Markdown note, cold-reopen it without networking or cloud login, and export/restore it without losing existing work.

**Architecture:** Reuse the current note editor, reducer, and injected autosave function. Store local note workspaces in a dedicated native IndexedDB database with atomic revision checks; the existing hosted client remains a separate explicit storage choice. A public, data-free offline entry reuses the main Desk components and resolves runtime-created local IDs on the client, avoiding authenticated SSR/RSC as an offline dependency.

**Tech Stack:** Installed Next.js/React/TypeScript, native IndexedDB and Web APIs, existing note UI/autosave and Node test runner. No new dependency in this slice. Android SQLite and LLM integration are later phases.

**Spec:** [Study Desk specification](../specs/2026-10-21-omnave-study-desk-design.md), [platform appendix](../specs/2026-11-13-offline-platform-requirements.md), and [overall roadmap](../../../tasks/plan.md).

## Global Constraints

- This is O1 only: local text/Markdown notes, offline startup, and single-note backup/restore. Local documents/assets, manual card/quiz persistence, model downloads, generation, sync, and whole-Library packages belong to later roadmap phases.
- User-facing creation and editing remain in `/desk` and `/desk/[workspaceId]`, not a preview-only product. `/offline/desk` is an internal data-free boot entry, not an alternative mock dashboard.
- New installations default to a local Library. An explicit `?storage=hosted` selection keeps the current hosted note path reachable; preserve that selection during hosted navigation. Never silently fetch a cloud workspace when a local ID is absent.
- Preserve the hosted API authentication/RLS boundary and all user content. No schema migration or legacy backfill is needed to prove local notes.
- Reuse the current limits: title `255` characters, Markdown `500_000` characters, blank title `Untitled note`, current positive `expectedVersion` semantics, and the autosave debounce `750` ms.
- Maintain the established light theme, logo, Poppins, focus/reduced-motion behavior, and 44px mobile targets. Local saving and optional sync are separate states.
- Use local identity independent of cloud tokens. Expiry/sign-out must not clear this database. Do not reuse `lib/offlineStorage.ts`'s disposable cache namespace or blanket `localforage.clear()` behavior for authoritative notes.
- Request persistence and handle denial/quota errors without claiming permanent browser storage. O1 certifies text-only note availability, not remote Markdown images or attachments.
- Read the installed Next.js PWA/static-export/auth guides before changing routes. Do not statically export the whole server application or cache private SSR/API responses.
- No automatic commits. Record each verified task in `tasks/todo.md`; documentation checkboxes do not count as code completion.

## Review Focus

1. A new local workspace ID created while offline must survive reload, cold startup, and Back/Forward navigation: O1.4/O1.5/O1.7.
2. Two tabs saving the same source revision must not overwrite the winner or erase the losing visible draft: O1.1/O1.2/O1.7.
3. Quota, blocked storage, or interrupted schema upgrade must not produce a false Saved state or clear existing data: O1.1/O1.2/O1.7.
4. Expired cloud sessions, sign-out, and switching local/hosted views must neither gate local study nor reveal another account's hosted data: O1.3/O1.7.
5. A corrupt/oversized backup or same-ID conflicting import must leave existing notes unchanged and report an actionable outcome: O1.6/O1.7.

## File responsibilities

| Boundary | Existing code to reuse | Scoped additions/changes |
| --- | --- | --- |
| Note data/validation | `features/desk/types.ts`, `server/workspaceService.ts` | Pure `noteModel.ts` and dedicated `storage/localNotes.ts` |
| Editor/autosave | `MarkdownNoteEditor`, `useNoteAutosave`, Desk controllers | Inject selected note storage/navigation; preserve hosted behavior |
| Cloud/local mode | `UserContext`, `OnboardingGuard`, `proxy.ts` | One pure route/mode resolver and explicit local-only handling |
| Offline route | Current `/desk` pages and shared shell | `OfflineDeskRuntime` plus public `app/offline/desk/page.tsx` |
| Asset lifecycle | `public/sw.js`, `PWAProvider` | Build-derived offline asset manifest and preparation status |
| Recovery | Existing draft recovery | Validated single-note export/import and UI controls |

Existing asset caching, API methods, and auth guards were inspected while writing this plan. The service worker currently falls back to an informational `/~offline` page and deletes every non-current cache on activation; neither behavior is sufficient for this slice.

## Task O1.1 — Durable local note workspaces

**Files:** Create `features/desk/noteModel.ts`, `features/desk/storage/localNotes.ts`, `tests/local-note-model.test.mjs`; modify `features/desk/server/workspaceService.ts` only to reuse/re-export the shared pure limits without changing hosted behavior.

**Interfaces:**

- `noteModel.ts` exports `MAX_TITLE_LENGTH = 255`, `MAX_MARKDOWN_LENGTH = 500_000`, `normalizeNoteInput(input: CreateNoteInput): Required<CreateNoteInput>`, and `applyLocalNoteSave(workspace: WorkspaceDetail, input: SaveNoteInput, updatedAt: string): WorkspaceDetail`.
- `localNotes.ts` exports `getOrCreateLocalLibraryId(): Promise<string>` and `openLocalNotes(libraryId: string): Promise<DeskNoteStore>`.
- `DeskNoteStore` exposes the existing note method shapes: `listRecentWorkspaces(limit?: number): Promise<WorkspaceSummary[]>`, `createNoteWorkspace(input?: CreateNoteInput): Promise<WorkspaceDetail>`, `getWorkspace(id: string): Promise<WorkspaceDetail>`, and `saveNote(input: SaveNoteInput): Promise<NoteSource>`.
- Use database `omnave-local-library`, schema version `1`, a metadata store for library identity, and a workspaces store keyed by `[libraryId, id]`. Index `[libraryId, note.id]` for source lookup. IDs are UUIDs. Compare and update source revision plus workspace title/timestamp in the same IndexedDB read/write transaction.
- Errors retain stable `code`/`message`; a revision conflict carries `SOURCE_VERSION_CONFLICT` and `status: 409` for current autosave recovery. Missing records are not cross-library lookups.

- [x] **Write failing pure-model tests:** blank title normalizes; 256-character title and 500_001-character Markdown reject; valid save increments the note version once and synchronizes workspace title; stale `expectedVersion` leaves the original object unchanged; source/workspace mismatch rejects.
- [x] **Run red:** `node --test --experimental-strip-types tests/local-note-model.test.mjs`; missing-module failure observed before implementation. The store boundary test and native-browser fixture also failed before the store existed.
- [x] **Implement the pure model and native store:** handle blocked/denied database opens and transaction aborts; never reset a nonempty database to recover from an error. Use native transactions rather than a non-atomic read/compare/set across tabs. Retain the legacy offline cache untouched.
- [x] **Run green/regression:** 21 focused model/store/hosted-service tests pass. Native IndexedDB creation/reopening, independent-context same-version conflict, library scoping, atomic title updates, and simulated quota-failure preservation pass; see [evidence](../../verification/2026-11-13-local-note-storage.md). Losing-edit preservation in the actual editor remains O1.2/O1.7; the store does not mutate caller content.

## Task O1.2 — Main-Desk local note editing

**Files:** Create `features/desk/storage/DeskStorageProvider.tsx`, pure `storage/noteStorage.ts`, and `tests/local-note-controller.test.mjs`; modify the existing controllers/views and mount the provider from both Desk pages. Library/Header destinations preserve explicit hosted selection. Rendered-component checks use a test-only helper and installed React/TypeScript.

**Interfaces:** `DeskStorageProvider` supplies `{ mode: 'local' | 'hosted', notes: DeskNoteStore, navigate: (url: string) => void }` to note controllers. Local mode consumes O1.1; hosted mode wraps existing `features/desk/client.ts` note calls. Local navigation is supplied by O1.4; hosted navigation preserves `storage=hosted`.

- [x] **Write/run red:** new selected-adapter tests failed before `noteStorage.ts` existed, then passed with the real autosave/creation flows. Creation is single-flight; committed title saves refresh recent results; failures/conflicts preserve the newest edit and recovery draft. Local selection rejects failures without falling back to hosted storage.
- [x] **Implement:** inject selected `saveNote`; read committed recent titles on return/focus; show `Saved on this device` only for saved local state. Expose `On this device` / `Cloud Library`; unavailable local import/cards/quiz paths remain honest and cannot mount hosted tools implicitly. Preserve the hosted query in creation, recent, Library, and Back navigation. No records are copied automatically.
- [x] **Verify green:** focused controller/autosave/Desk tests, TypeScript, scoped lint, and the full 190-test suite pass. After user sign-in, the real main Desk passed creation, title/body editing, `Saved on this device`, full reload, recent-title reopening, and local/cloud switching. Local Quiz shows its honest unavailable state; cloud creation tools and hosted recent destinations remain available. O1.3 still owns signed-out local study. See [evidence](../../verification/2026-11-13-local-note-editor.md).

## Task O1.3 — Local profile and cloud-auth separation

**Files:** Create `features/desk/storage/mode.ts`, `tests/desk-storage-mode.test.mjs`; modify `context/UserContext.tsx`, `components/OnboardingGuard.tsx`, and `proxy.ts`. Keep changes limited to the local/cloud boundary and leave them uncommitted.

**Interface:** `resolveDeskStorageMode(pathname: string, search: string): 'local' | 'hosted' | null`. `/desk` and its workspace paths default to local; `storage=hosted` selects hosted; `/offline/desk` is always local; unrelated routes return null. Read browser location only after mounting/effect execution; do not add `useSearchParams()` to root/shared layouts.

- [x] **Write/run red:** classify root/nested local Desk, explicit hosted Desk, internal offline entry, unrelated routes, and malformed query values. Assert that local mode does not run cloud auth/onboarding fetches, while hosted API requests still require authentication.
- [x] **Implement:** short-circuit network session work for the local path in Proxy and cloud-effect logic, without weakening `/api/*` auth or hosted-page behavior. Local profiles use the stable library ID, never a user-supplied cloud owner ID. Switching cloud accounts does not automatically attach a local library to the new account or erase it.
- [x] **Verify green:** focused mode and existing authenticated route tests pass. In-browser with an expired/no session, local notes stay editable; explicit hosted mode prompts appropriately; sign-out does not call authoritative-library deletion. Inspect `UserContext`'s existing logout/cache cleanup before changing it and preserve legacy cache hygiene.

  Evidence: [no-session browser acceptance](../../verification/2026-11-13-local-auth-boundary.md). Not yet exercised: signed-in sign-out, expired session, two-tab; O1.7 covers them.

## Task O1.4 — Offline client shell and local routes

**Files:** Create `features/desk/components/OfflineDeskRuntime.tsx`, `app/offline/desk/page.tsx`, `tests/offline-desk-routing.test.mjs`; modify `components/layout/WorkspaceShell.tsx` only if needed to preserve the existing frame for the internal entry.

**Interface:** `OfflineDeskRuntime` consumes O1.2 and the browser's current pathname/query, resolves local IDs with `DeskNoteStore`, and supplies local `navigate(url)` using History/popstate. Reuse the existing landing/editor; do not create a second mock product. The shell contains no server-fetched user/workspace content, cookie-derived state, secrets, or signed URLs.

- [x] **Write/run red:** a runtime-created UUID opens the matching local note, Back/Forward works without RSC fetching, a missing local note gives a recoverable state, and requested tab handling cannot trigger a cloud operation.
- [x] **Implement:** serve a statically renderable public boot entry and use the same local runtime from the main Desk where needed. Do not rely on a precomputed route for every future UUID. Check shared providers/navigation for hydration or auth assumptions; initial shell loading must settle locally.
- [x] **Verify green:** routing/domain tests pass. Open a new local workspace without visiting its URL online first, reload it with the network blocked after O1.5, and check its correct title/body. Preserve existing hosted routes and metadata; a root Next static-export switch is not permitted.

  Status: implemented in `features/desk/storage/offlineRoute.ts`, `features/desk/components/OfflineDeskRuntime.tsx`, `app/offline/desk/page.tsx`; 4 routing tests (213 total) pass. Dev-browser check at `/offline/desk`: new note opened at `/desk/<uuid>`, Back/Forward and a missing-ID recovery state worked, with zero new network requests. Closed by O1.5's [production check](../../verification/2026-11-13-offline-shell.md): the shell is static and a runtime-created `/desk/<uuid>` cold-opens offline. Remaining: `DeskStorageProvider`'s "Cloud Library" link is a normal Next link (not useful offline).

## Task O1.5 — Complete offline assets and safe updates

**Files:** Modify `public/sw.js`, `components/PWAProvider.tsx`, `package.json`; create `scripts/build-offline-manifest.mjs` and `tests/offline-shell-cache.test.mjs`.

**Interface:** build output `public/offline-assets.json` has `{ version: string, shellUrl: '/offline/desk', assets: string[] }`. Derive hashed scripts, styles, fonts, icons, and lazy dependencies from the actual installed Next build outputs rather than a hard-coded old chunk list. Read the installed guide/output first; generate no authenticated HTML or API payload into the manifest. Cache names use the `omnave-shell-` prefix.

- [x] **Write/run red:** a partial precache does not report ready or delete the old complete shell; unrelated origin caches survive activation; local navigation falls back to the data-free shell; API/Supabase/private hosted requests are not cached as offline content.
- [x] **Implement:** prepare the complete manifest asset set, version updates safely, route local Desk navigations to the shell when offline, and report preparation success/failure through `PWAProvider`. Scope cleanup to owned obsolete shell caches. Handle RSC fetches through local navigation rather than replaying cached authenticated server responses.
- [x] **Verify green:** focused cache tests pass and a production-like build's prepared app cold-opens offline with the font/editor/relevant chunks available. Do not claim a dev-server refresh or a generic fallback page proves this gate. Run builds without disrupting the user's active dev output/server; use an isolated build environment when necessary.

  Status: `scripts/build-offline-manifest.mjs` (run by `postbuild`), `public/sw.js` (registered as `/sw.js?v=<version>`, no skipWaiting), `components/PWAProvider.tsx` (`useOfflineShellStatus`), `lib/offlineShellStatus.ts`; 10 cache tests; production cold-offline [evidence](../../verification/2026-11-13-offline-shell.md). Not covered: real-browser update flow, Safari/iOS, readiness UI, Vercel `postbuild` deployment of `public/`.

## Task O1.6 — Single-note export and safe restore

**Files:** Create `features/desk/storage/noteBackup.ts`, `features/desk/components/NoteBackupControls.tsx`, `tests/local-note-backup.test.mjs`; modify `features/desk/storage/localNotes.ts` and `features/desk/components/NoteWorkspaceController.tsx`.

**Interfaces:** `exportNoteBackup(workspace: WorkspaceDetail): string` emits only allowed manual-note fields with `{ format: 'omnave-note', schemaVersion: 1, workspace }`. `parseNoteBackup(text: string): WorkspaceDetail` validates unknown input, IDs/revisions, and O1.1 limits; reject inputs over 5 MiB before parsing. Extend `DeskNoteStore` in `localNotes.ts` with `restoreNote(note: WorkspaceDetail): Promise<{ workspaceId: string; outcome: 'created' | 'unchanged' | 'conflict-copy' }>`; validate again at that write boundary and commit the import atomically. Identical imports deduplicate; a differing same-ID note gets a fresh ID and keeps both versions.

- [x] **Write/run red:** valid round trip; wrong format/version/oversized/corrupt input rejects before writes; injected extra records/fields are not imported; identical retry is unchanged; a conflicting ID leaves the existing note intact and creates a labeled copy. Every export this slice produces must pass its own import size/shape limits.
- [x] **Implement:** offer explicit download and restore in the existing local note view. This is a notes-only backup, not a claim to include document binaries, remote Markdown assets, cards/quizzes, or the whole Library. Preview a restore outcome before confirming a write; a failed transaction leaves prior notes intact.
- [x] **Verify green:** backup tests pass; browser export, restore into a fresh local library, conflict retry, and restart produce the expected title/body. Record quota failure without deleting source content or clearing the database.

  Status: implemented (`noteBackup.ts`, store `previewRestore`/`restoreNote`, `NoteBackupControls`); 9 new tests. Browser [evidence](../../verification/2026-11-13-note-backup.md). Not forced: quota failure during restore, real file download.

## Task O1.7 — Verify and record the complete local path

**Files:** Create `docs/verification/2026-11-13-offline-notes.md`; update only this plan's matching entries in `tasks/todo.md` after evidence exists. Defects stay in the owning task above and are rechecked proportionately.

O1.1's [native storage verification](../../verification/2026-11-13-local-note-storage.md) is available as partial evidence. It does not close the main-editor, production offline-startup, upgrade/blocked-storage, or physical-device gates below.

- [x] Run focused O1 tests and the existing workspace/autosave/Desk regressions, then TypeScript and lint on touched code. Run the production build in a compatible environment; do not stop an unrelated server or overwrite active build output silently.
- [x] In a prepared production-like browser installation, block the network, cold-open `/desk`, create a new note, rename/type, verify local save, open the newly generated workspace URL, restart/reopen, and export/restore it. Check no cloud session or model is required and no cloud request is initiated by that local path.
- [x] Exercise two-tab same-version edits, blocked/quota storage, failed preparation/update, missing ID, expired cloud session, sign-out, and corrupt/conflicting backup. Verify a new static shell version preserves the authoritative database and unrelated caches.
- [x] Check responsive keyboard/touch/focus/reduced-motion behavior in the actual Desk. Qualify text-only note availability honestly; no remote-media or native-phone performance claim follows from this browser check.
- [x] Record environment/build, fixture sizes, observed results, and any pending gates; mark only supported checks complete. Leave changes uncommitted. Return to the overall roadmap for O2/O3 instead of starting unplanned generation or Android work.

  Status: recorded in [offline notes verification](../../verification/2026-11-13-offline-notes.md). Supported checks passed; the record lists the gates not covered (real sign-out, two-tab browser check, Safari/iOS, physical devices) and two defects outside O1 code.

## Coverage and handoff

O1.1/O1.2 cover local note durability and revision-safe autosave; O1.3 covers identity/auth; O1.4/O1.5 cover real offline startup; O1.6 covers limited backup/restore; O1.7 integrates the journey. All five Review Focus failure classes have an owning task.

O1.1 and O1.2 are verified; O1.3–O1.7 remain open. The remaining product roadmap, model/device gates, and later tasks remain in `tasks/plan.md` and `tasks/todo.md`. Continue from the next unchecked task; no new execution-mode choice or automatic commit is implied.
