# Omnave Engineering Rules

**Specification Reference:** [docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md](../superpowers/specs/2026-10-21-omnave-study-desk-design.md)

**Revised:** 2026-11-13. Follow [the current roadmap](../../tasks/plan.md); older hosted feature plans are implementation history, not proof of offline support.

## 1. Database and Security

- **Row-Level Security (RLS):** Every server-exposed user-owned Supabase table must enable Row-Level Security with explicit policies for select, insert, update, and delete scoped to `auth.uid() = user_id`. Native/local data is isolated by local library/profile identity and does not require a network auth check.
- **Server Ownership Verification:** Cloud route handlers and service functions must authenticate the user via `requireAuthenticatedUser()` and independently verify ownership before accessing or mutating hosted data. Local-only study never bypasses cloud endpoint authentication; it uses local persistence instead.
- **Additive Migrations Only:** All database migrations must be purely additive. Never drop, truncate, or rewrite existing tables (`materials`, quiz history, storage). Existing data remains untouched.
- **Optimistic Concurrency:** Editable sources use monotonic version checks (`expected_version`). Updates increment the version and fail with `SOURCE_VERSION_CONFLICT` (`409`) on mismatch.

## 2. Next.js 16 Architecture and Conventions

- **Next.js 16 Reference:** Heed conventions in `node_modules/next/dist/docs/`.
- **Async Parameters:** Server Components receive route params and search params as Promises (e.g. `params: Promise<{ workspaceId: string }>`).
- **No Shared Layout Client Query State:** Never invoke `useSearchParams` in root or shared layouts without explicit Suspense boundaries.
- **Thin Route Handlers:** API routes delegate business logic to dedicated, testable domain service modules.

## 3. Testing and Workflow Quality

- **Test-Driven Development (TDD):** Implement behavior changes task-by-task using meaningful failing tests, minimal implementation, and focused verification. Do not commit changes unless the user explicitly requests a commit.
- **Preservation of Unrelated Changes:** Never discard, modify, or commit unrelated working tree changes (such as ongoing work on `app/welcome/page.tsx` or `tests/welcome-light-theme.test.mjs`).
- **Zero AI / Credit Footprint for Core Tools:** Manual work, supported conversion, rules-based operations, and saved-material review execute zero LLM calls. Local inference consumes zero cloud AI credits. Only confirmed cloud assistance participates in cloud credit reservation/settlement.
- **Safe Autosave and Offline Resilience:** Debounce saves, guard overlapping requests, preserve visible drafts on errors, and distinguish durable local saving from optional sync. Reconnection alone must not upload content or start generation.

## 4. Local Storage and Offline Execution

- **Working Library:** Use the installed `localforage`/IndexedDB capability for the web foundation in a dedicated local-library namespace, separate from legacy caches and draft keys. Android's target is native SQLite plus app-owned files; introduce the native adapter only in its scoped platform phase.
- **Durability:** Commit related record changes atomically, use stable IDs and revision checks, and report **Saved on this device** only after persistence completes. Quota errors, interrupted writes, account changes, and schema upgrades must preserve the last committed state.
- **Assets and Backups:** Store originals and required study assets locally. Validate versioned exports before import, bound untrusted package sizes, preserve conflicting revisions, and never label an incomplete transfer available offline.
- **App Shell:** Test cold startup from an installed production-like build with networking disabled. Authenticated SSR HTML, RSC responses, signed URLs, and API caches are not a safe offline app shell. Scope service-worker caches to Omnave; never delete unrelated origin caches or cache private API responses indiscriminately.
- **Packaging:** Do not apply `output: 'export'` to the entire existing server application. Dynamic routes, Proxy, server APIs, and authentication need explicit separation from any bundled Android entry. Read the installed Next.js guides before implementing the shell/route split.
- **Local Generation:** Keep conversion and inference off the UI thread, bound input/context and batch sizes, expose cancel/progress, and save completed drafts before continuing. Downloaded models require version/integrity checks, resumable/recoverable installation, and independent removal.
- **Qualification:** Device requirements are provisional until physical testing. Structural/schema checks do not certify source accuracy; qualify each generation task and advertised language using reviewed material. Cloud processing requires explicit disclosure of selected content transmission and verified retention behavior.
