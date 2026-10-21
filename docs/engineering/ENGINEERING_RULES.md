# Omnave Engineering Rules

**Specification Reference:** [docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md](../superpowers/specs/2026-10-21-omnave-study-desk-design.md)

## 1. Database and Security

- **Row-Level Security (RLS):** Every user-owned table must enable Row-Level Security with explicit policies for select, insert, update, and delete scoped to `auth.uid() = user_id`.
- **Server Ownership Verification:** Server route handlers and service functions must authenticate the user via `requireAuthenticatedUser()` and independently verify ownership before accessing or mutating data.
- **Additive Migrations Only:** All database migrations must be purely additive. Never drop, truncate, or rewrite existing tables (`materials`, quiz history, storage). Existing data remains untouched.
- **Optimistic Concurrency:** Editable sources use monotonic version checks (`expected_version`). Updates increment the version and fail with `SOURCE_VERSION_CONFLICT` (`409`) on mismatch.

## 2. Next.js 16 Architecture and Conventions

- **Next.js 16 Reference:** Heed conventions in `node_modules/next/dist/docs/`.
- **Async Parameters:** Server Components receive route params and search params as Promises (e.g. `params: Promise<{ workspaceId: string }>`).
- **No Shared Layout Client Query State:** Never invoke `useSearchParams` in root or shared layouts without explicit Suspense boundaries.
- **Thin Route Handlers:** API routes delegate business logic to dedicated, testable domain service modules.

## 3. Testing and Workflow Quality

- **Test-Driven Development (TDD):** Implement features task-by-task using TDD: write a failing test, run and verify failure, implement code, verify passing test, and commit per task.
- **Preservation of Unrelated Changes:** Never discard, modify, or commit unrelated working tree changes (such as ongoing work on `app/welcome/page.tsx` or `tests/welcome-light-theme.test.mjs`).
- **Zero AI / Credit Footprint for Core Tools:** Manual note creation, editing, and reading execute zero LLM calls and consume zero AI credits.
- **Safe Autosave and Offline Resilience:** Note edits debounce saves, guard against overlapping requests, preserve local drafts during network errors, and retry upon reconnection.
