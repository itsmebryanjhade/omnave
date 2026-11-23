# Study Desk Foundation and Manual Notes Implementation Plan

> **Scope update — 2026-11-13:** This is the historical hosted-foundation slice. Its tasks/evidence remain preserved; cached drafts and authenticated APIs do not certify full offline use. Follow [the current roadmap](../../../tasks/plan.md), [current specification](../specs/2026-10-21-omnave-study-desk-design.md), and [O1 offline plan](2026-11-13-offline-notes-and-startup.md) for new work. Do not restart completed hosted tasks or follow this document's older delivery assumptions over the revised roadmap.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Establish Omnave's permanent product, design, and engineering rules, then ship the first complete Study Desk slice: responsive navigation plus user-owned manual notes with safe autosave.

**Architecture:** Work frontend-first inside one vertical slice. Define stable Desk contracts and prop-driven UI before adding an additive Supabase schema, authenticated APIs, and autosave integration; preserve all existing study-kit routes until later migration plans.

**Tech Stack:** Next.js 16.3.8 App Router, React 19.2.4, TypeScript 5, Tailwind CSS 4, Framer Motion 12, Supabase Auth/Postgres/RLS, Node built-in test runner

**Spec:** `docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md`

## Global Constraints

- Read the relevant files under `node_modules/next/dist/docs/` before changing Next.js routing, layouts, navigation, or redirects; this repository uses Next.js 16.3.8 conventions.
- Manual note creation, editing, saving, reading, and organization consume no AI credits and call no LLM.
- Nothing in this plan changes the current automatic study-kit pipeline; disabling it belongs to the AnyDoc ingestion plan.
- Preserve the existing `/upload` and `/lesson/[id]` behavior until their dedicated migration plans.
- Preserve the current mobile navigation motion and page-transition personality, with a `prefers-reduced-motion` fallback.
- Use the existing Omnave logo and identity; do not introduce a generated replacement logo or a broad visual redesign.
- The desktop sidebar becomes floating in this slice; the current sidebar is fixed and edge-to-edge.
- New user-owned data must be protected by Supabase row-level security and server-side ownership checks.
- Database changes are additive. Do not remove or rewrite existing `materials`, quiz history, storage objects, or generated content.
- Preserve unrelated working-tree changes, including the current welcome-page and welcome-theme test edits.

## Review Focus

- **Unauthenticated API requests:** create, read, or update note endpoints return `401` and disclose no workspace metadata; covered in Task 5 route/service tests.
- **Cross-account access:** a user cannot read or update another user's workspace or source even with a valid UUID; covered in Task 4 RLS tests and Task 5 not-found tests.
- **Rapid/out-of-order editing:** stale saves cannot overwrite newer source versions, and the newest local draft remains visible; covered in Task 2 reducer tests and Task 6 autosave tests.
- **Offline or failed autosave:** note text remains in the local draft, status clearly changes, and reconnect triggers one retry; covered in Task 6 tests.
- **Nested and legacy navigation:** `/desk/*`, `/lesson/*`, and `/upload` highlight Desk without breaking legacy routes, while reduced-motion users avoid movement; covered in Task 7 navigation and motion tests.

---

## Planned File Structure

### Permanent documentation

- `AGENTS.md` — mandatory repository workflow rules and links to authoritative documents.
- `docs/product/PRODUCT_RULES.md` — product promise, terminology, user-control rules, and copy rules.
- `docs/design/DESIGN_SYSTEM.md` — current Omnave identity, layout, responsive, accessibility, and motion rules.
- `docs/engineering/ENGINEERING_RULES.md` — boundaries for Next.js, Supabase, migrations, security, testing, and performance.

### Desk feature boundary

- `features/desk/types.ts` — public Desk and manual-note DTOs.
- `features/desk/model.ts` — pure editor state transitions and source-version behavior.
- `features/desk/markdown.ts` — pure Markdown toolbar transformations.
- `features/desk/client.ts` — browser API client; no React state.
- `features/desk/useNoteAutosave.ts` — debounced single-flight persistence and local draft recovery.
- `features/desk/components/DeskLanding.tsx` — functional empty/starting state.
- `features/desk/components/DeskLandingController.tsx` — recent-workspace loading and note-creation orchestration.
- `features/desk/components/DeskWorkspace.tsx` — workspace frame and tab contract.
- `features/desk/components/NoteWorkspaceController.tsx` — owned-workspace loading, editor state, and autosave orchestration.
- `features/desk/components/MarkdownNoteEditor.tsx` — accessible Markdown-backed note editor.
- `features/desk/components/SaveStatus.tsx` — saving, saved, offline, conflict, and error feedback.
- `features/desk/server/workspaceService.ts` — authenticated application service used by route handlers.

### Routes and shared navigation

- `app/desk/page.tsx` — recent-workspace landing and note creation entry.
- `app/desk/[workspaceId]/page.tsx` — manual-note workspace route.
- `app/api/workspaces/route.ts` — list recent workspaces and create a note workspace.
- `app/api/workspaces/[id]/route.ts` — fetch one owned workspace.
- `app/api/sources/[id]/route.ts` — version-checked note update.
- `lib/navigation/appNavigation.ts` — one navigation model shared by desktop and mobile.
- `components/navigation/DesktopSidebar.tsx` — floating desktop navigation.
- `components/BottomNav.tsx` — existing mobile navigation updated to the shared model.
- `components/layout/WorkspaceShell.tsx` — layout offsets and Desk route behavior.
- `components/Header.tsx` — Desk title/actions while retaining existing route behavior.

### Persistence

- `supabase/migrations/20261021000000_study_workspace_manual_notes.sql` — additive workspace/source schema, RLS, indexes, timestamps, and transactional functions.
- `types/database.generated.ts` — regenerated Supabase database types after applying the migration.

---

### Task 1: Establish the Documentation and Test Foundation

**Files:**
- Modify: `AGENTS.md`
- Modify: `package.json`
- Create: `docs/product/PRODUCT_RULES.md`
- Create: `docs/design/DESIGN_SYSTEM.md`
- Create: `docs/engineering/ENGINEERING_RULES.md`
- Create: `tests/governance-docs.test.mjs`

**Interfaces:**
- Consumes: Approved Study Desk specification.
- Produces: The four stable rule documents every later task must follow and a repository-wide `npm test` command.

- [ ] **Step 1: Write the failing governance test**

Create `tests/governance-docs.test.mjs` using `node:test` and `node:assert/strict`. Assert that all four files exist; `AGENTS.md` retains the Next.js guide warning and links the three new documents; product rules contain “Nothing generates automatically”; design rules require the existing logo, responsive behavior, visible focus, and reduced motion; engineering rules require RLS, additive migrations, TDD, and preservation of unrelated changes.

- [ ] **Step 2: Run the governance test and verify failure**

Run: `node --test tests/governance-docs.test.mjs`

Expected: FAIL because the three `docs/*` rule files do not exist.

- [ ] **Step 3: Write the concise authoritative documents**

Keep `AGENTS.md` operational and short. Put product decisions only in `PRODUCT_RULES.md`, visual/interaction decisions only in `DESIGN_SYSTEM.md`, and implementation quality rules only in `ENGINEERING_RULES.md`. Link the approved spec from all three without duplicating the full spec.

- [ ] **Step 4: Add the repository test command**

Add `"test": "node --test --experimental-strip-types tests/*.test.mjs"` to `package.json`; do not add a test dependency.

- [ ] **Step 5: Verify the documentation contract**

Run: `npm test`

Expected: the governance test and existing auth/welcome tests pass.

- [ ] **Step 6: Commit**

```bash
git add AGENTS.md package.json docs/product/PRODUCT_RULES.md docs/design/DESIGN_SYSTEM.md docs/engineering/ENGINEERING_RULES.md tests/governance-docs.test.mjs
git commit -m "docs: establish Omnave product and engineering rules"
```

### Task 2: Define Desk Contracts and Pure Note Behavior

**Files:**
- Create: `features/desk/types.ts`
- Create: `features/desk/model.ts`
- Create: `features/desk/markdown.ts`
- Create: `tests/desk-model.test.mjs`
- Create: `tests/desk-markdown.test.mjs`

**Interfaces:**
- Consumes: Product and engineering rules from Task 1.
- Produces: `WorkspaceSummary`, `WorkspaceDetail`, `NoteSource`, `SaveNoteInput`, `SaveState`, `deskEditorReducer`, and `applyMarkdownCommand` for all later Desk tasks.

- [ ] **Step 1: Write failing model tests**

Test these exact transitions: editing changes `saved` to `dirty`; save start changes `dirty` to `saving`; a response for the current request updates `version` and becomes `saved`; a stale response does not change content/version; offline and conflict states retain the newest `title` and `markdown`.

- [ ] **Step 2: Run the model test and verify failure**

Run: `node --test --experimental-strip-types tests/desk-model.test.mjs`

Expected: FAIL because `features/desk/model.ts` does not exist.

- [ ] **Step 3: Define the shared types**

Use these stable shapes:

```ts
export type WorkspaceTab = 'note' | 'summary' | 'flashcards' | 'quiz' | 'tutor';
export type SaveState = 'saved' | 'dirty' | 'saving' | 'offline' | 'conflict' | 'error';
export interface NoteSource { id: string; workspaceId: string; title: string; markdown: string; version: number; updatedAt: string; }
export interface WorkspaceSummary { id: string; title: string; updatedAt: string; lastOpenedTab: WorkspaceTab; sourceType: 'note' | 'upload' | null; }
export interface WorkspaceDetail extends WorkspaceSummary { note: NoteSource | null; }
export interface CreateNoteInput { title?: string; markdown?: string; }
export interface SaveNoteInput { sourceId: string; expectedVersion: number; title: string; markdown: string; }
```

- [ ] **Step 4: Implement the pure reducer**

Export `createDeskEditorState(note: NoteSource): DeskEditorState` and `deskEditorReducer(state: DeskEditorState, event: DeskEditorEvent): DeskEditorState`. Include a monotonically increasing local edit revision and request revision so stale responses are ignored without discarding local text.

- [ ] **Step 5: Write failing Markdown command tests**

Cover heading, bold, italic, unordered list, ordered list, and inline-code commands with empty and non-empty selections. Assert returned text and selection range.

- [ ] **Step 6: Implement Markdown transformations**

Export `applyMarkdownCommand(input: MarkdownCommandInput): MarkdownCommandResult`; keep it DOM-free so it can be tested independently and used by `MarkdownNoteEditor`.

- [ ] **Step 7: Run focused and full tests**

Run: `node --test --experimental-strip-types tests/desk-model.test.mjs tests/desk-markdown.test.mjs`

Expected: PASS.

Run: `npm test`

Expected: all tests pass.

- [ ] **Step 8: Commit**

```bash
git add features/desk/types.ts features/desk/model.ts features/desk/markdown.ts tests/desk-model.test.mjs tests/desk-markdown.test.mjs
git commit -m "feat: define Study Desk note contracts"
```

### Task 3: Build the Frontend-First Desk and Note Editor

**Files:**
- Create: `features/desk/components/DeskLanding.tsx`
- Create: `features/desk/components/DeskWorkspace.tsx`
- Create: `features/desk/components/MarkdownNoteEditor.tsx`
- Create: `features/desk/components/SaveStatus.tsx`
- Create: `tests/desk-ui-contract.test.mjs`

**Interfaces:**
- Consumes: Task 2 types, reducer, and Markdown command function.
- Produces: Prop-driven UI components that do not know about Supabase or `fetch`.

- [ ] **Step 1: Write the failing UI contract test**

Read the component sources and assert: Desk landing includes functional labels for New note, Upload material, and Choose from Library; workspace tabs use all five `WorkspaceTab` values; the editor has an accessible title input, editor label, Markdown toolbar labels, and `SaveStatus`; disabled future actions are not presented as working controls.

- [ ] **Step 2: Run the UI contract test and verify failure**

Run: `node --test tests/desk-ui-contract.test.mjs`

Expected: FAIL because the Desk components do not exist.

- [ ] **Step 3: Implement the prop-driven landing and workspace frame**

`DeskLanding` accepts `recent: WorkspaceSummary[]`, `onCreateNote(): void`, and `creating: boolean`. Upload links to the still-functional `/upload`; Library links to `/library`. `DeskWorkspace` accepts `workspace`, `activeTab`, `onTabChange`, and a content slot. Summary, Flashcards, Quiz, and Tutor tabs render honest “Not created yet” states without invoking AI.

- [ ] **Step 4: Implement the Markdown-backed note editor**

`MarkdownNoteEditor` accepts `state: DeskEditorState`, `dispatch`, and `readOnly?: boolean`. Provide title, toolbar, textarea, and preview modes. Use the existing typography and Omnave colors; do not add an editor dependency in this slice.

- [ ] **Step 5: Implement save feedback and accessibility**

`SaveStatus` maps every `SaveState` to familiar copy. All controls need visible focus, keyboard operation, at least 44px touch targets on mobile, and reduced-motion-safe feedback.

- [ ] **Step 6: Verify the frontend contract**

Run: `npm test`

Expected: all tests pass.

Run: `npm run lint`

Expected: no new lint errors.

- [ ] **Step 7: Commit**

```bash
git add features/desk/components tests/desk-ui-contract.test.mjs
git commit -m "feat: build Study Desk note interface"
```

### Task 4: Add the Manual-Note Database Foundation

**Files:**
- Create: `supabase/migrations/20261021000000_study_workspace_manual_notes.sql`
- Modify: `types/database.generated.ts`
- Create: `tests/study-workspace-migration.test.mjs`

**Interfaces:**
- Consumes: Task 2 DTO semantics.
- Produces: `study_workspaces`, `study_sources`, `create_note_workspace`, and `update_note_source` with ownership and optimistic concurrency.

- [ ] **Step 1: Write the failing migration contract test**

Assert the migration defines both tables with UUID primary keys and cascading relationships; enables RLS; creates own-row select/insert/update/delete policies; indexes `(user_id, updated_at desc)` and `(workspace_id, updated_at desc)`; and defines the two transactional functions. Assert `update_note_source` matches `p_expected_version`, increments `version`, and raises a stable `SOURCE_VERSION_CONFLICT` error when no current row can be updated.

- [ ] **Step 2: Run the migration test and verify failure**

Run: `node --test tests/study-workspace-migration.test.mjs`

Expected: FAIL because the migration does not exist.

- [ ] **Step 3: Write the additive schema**

`study_workspaces` stores `id`, `user_id`, `title`, `last_opened_tab`, `last_position jsonb`, `created_at`, and `updated_at`. `study_sources` stores `id`, `workspace_id`, `user_id`, `source_type`, `title`, `markdown`, `version`, nullable original-file metadata, `conversion_status`, `created_at`, and `updated_at`. Restrict first-slice writes to `source_type='note'`; retain upload-ready nullable fields for the later ingestion plan.

- [ ] **Step 4: Add safe transactional functions**

`create_note_workspace(p_title text, p_markdown text)` creates the owned workspace and note source atomically. `update_note_source(p_source_id uuid, p_expected_version bigint, p_title text, p_markdown text)` updates only an owned matching version and returns the incremented row. Use `security invoker`, an empty fixed `search_path`, explicit grants, and `auth.uid()` ownership.

- [ ] **Step 5: Apply and validate the migration in the development Supabase project**

Run the repository's linked-project migration workflow, then run Supabase database linting. Do not apply the migration to production in this task.

Expected: migration succeeds; lint reports no new security or function-search-path errors.

- [ ] **Step 6: Regenerate database types**

Regenerate `types/database.generated.ts` from the migrated development schema and verify the two tables and functions are typed without handwritten `any` casts.

- [ ] **Step 7: Run focused and full tests**

Run: `node --test tests/study-workspace-migration.test.mjs`

Expected: PASS.

Run: `npm test`

Expected: all tests pass.

- [ ] **Step 8: Commit**

```bash
git add supabase/migrations/20261021000000_study_workspace_manual_notes.sql types/database.generated.ts tests/study-workspace-migration.test.mjs
git commit -m "feat: add manual note workspace schema"
```

### Task 5: Implement Authenticated Workspace APIs

**Files:**
- Create: `features/desk/server/workspaceService.ts`
- Create: `app/api/workspaces/route.ts`
- Create: `app/api/workspaces/[id]/route.ts`
- Create: `app/api/sources/[id]/route.ts`
- Create: `features/desk/client.ts`
- Create: `tests/workspace-service.test.mjs`
- Create: `tests/workspace-routes.test.mjs`

**Interfaces:**
- Consumes: Task 2 DTOs and Task 4 database functions.
- Produces: `listRecentWorkspaces(limit)`, `createNoteWorkspace(input)`, `getWorkspace(id)`, `saveNote(input)`, plus matching authenticated HTTP endpoints and browser client methods.

- [ ] **Step 1: Write failing validation and service tests**

Cover blank titles becoming `Untitled note`, title length limits, Markdown size limits, invalid UUIDs, list limit clamping, source-version conflicts mapping to `409`, absent/cross-account records mapping to `404`, and database failures mapping to stable non-sensitive errors.

- [ ] **Step 2: Run the service tests and verify failure**

Run: `node --test --experimental-strip-types tests/workspace-service.test.mjs tests/workspace-routes.test.mjs`

Expected: FAIL because the service and routes do not exist.

- [ ] **Step 3: Implement the server application service**

Export:

```ts
export type WorkspaceDbClient = Awaited<ReturnType<typeof createUserServerClient>>;
export async function listRecentWorkspaces(db: WorkspaceDbClient, userId: string, limit: number): Promise<WorkspaceSummary[]>;
export async function createNoteWorkspace(db: WorkspaceDbClient, userId: string, input: CreateNoteInput): Promise<WorkspaceDetail>;
export async function getWorkspace(db: WorkspaceDbClient, userId: string, workspaceId: string): Promise<WorkspaceDetail | null>;
export async function saveNote(db: WorkspaceDbClient, userId: string, input: SaveNoteInput): Promise<NoteSource>;
```

Receive the authenticated user-scoped Supabase client returned by `requireAuthenticatedUser()` so tests can supply a controlled client and routes do not authenticate twice. Do not use the service-role client for user CRUD.

- [ ] **Step 4: Implement thin authenticated route handlers**

Use `requireAuthenticatedUser()` and `apiError()`. Contracts:

- `GET /api/workspaces?limit=8` → `{ workspaces: WorkspaceSummary[] }`
- `POST /api/workspaces` with `{ title?, markdown? }` → `201 { workspace: WorkspaceDetail }`
- `GET /api/workspaces/:id` → `{ workspace: WorkspaceDetail }`
- `PATCH /api/sources/:id` with `SaveNoteInput` minus `sourceId` → `{ note: NoteSource }`

Return `401`, `400`, `404`, `409`, or `500` with stable error codes and no database details.

- [ ] **Step 5: Implement the browser client**

Export `listRecentWorkspaces`, `createNoteWorkspace`, `getWorkspace`, and `saveNote` with the same DTOs. Convert non-2xx responses into a typed `DeskApiError` carrying `status` and `code`.

- [ ] **Step 6: Run focused and full verification**

Run: `node --test --experimental-strip-types tests/workspace-service.test.mjs tests/workspace-routes.test.mjs`

Expected: PASS, including unauthenticated and cross-account cases.

Run: `npm test && npm run lint`

Expected: PASS.

- [ ] **Step 7: Commit**

```bash
git add features/desk/server features/desk/client.ts app/api/workspaces app/api/sources tests/workspace-service.test.mjs tests/workspace-routes.test.mjs
git commit -m "feat: add authenticated manual note APIs"
```

### Task 6: Connect Routes, Autosave, and Draft Recovery

**Files:**
- Create: `features/desk/useNoteAutosave.ts`
- Create: `features/desk/components/DeskLandingController.tsx`
- Create: `features/desk/components/NoteWorkspaceController.tsx`
- Create: `app/desk/page.tsx`
- Create: `app/desk/[workspaceId]/page.tsx`
- Create: `tests/note-autosave.test.mjs`
- Create: `tests/desk-routes.test.mjs`

**Interfaces:**
- Consumes: Task 2 reducer, Task 3 components, and Task 5 browser client.
- Produces: Functional create/open/edit/autosave/recover flows at `/desk` and `/desk/[workspaceId]`.

- [ ] **Step 1: Write failing autosave tests**

Test a pure scheduler/controller extracted from the hook: 750ms debounce; only one save in flight; edits during a request queue exactly one newest save; stale responses cannot replace current content; network failure stores the newest local draft; reconnect retries once; `409` enters conflict without deleting the local draft.

- [ ] **Step 2: Run the autosave test and verify failure**

Run: `node --test --experimental-strip-types tests/note-autosave.test.mjs`

Expected: FAIL because the autosave module does not exist.

- [ ] **Step 3: Implement single-flight autosave and local recovery**

Export `useNoteAutosave({ initialNote, saveNote, storage, onlineTarget })`. Persist the pending draft under `omnave:note-draft:<sourceId>`. Clear it only after the server acknowledges the matching newest revision. Expose retry and conflict callbacks to the UI.

- [ ] **Step 4: Write failing route contract tests**

Assert `/desk` loads recent workspaces, creates a note only after an explicit click, disables duplicate creation while pending, and routes to `/desk/<id>`. Assert the dynamic page loads the owned workspace and renders clear not-found/error states without losing a recovered draft.

- [ ] **Step 5: Implement the Desk routes**

Keep route pages thin. `DeskLandingController` owns recent-workspace loading, pending creation, and navigation after creation. `NoteWorkspaceController` owns workspace loading, reducer state, local-draft recovery, and `useNoteAutosave`; the visual components remain prop-driven. Do not use `useSearchParams` in a shared layout. Use the Next.js 16 async `params: Promise<{ workspaceId: string }>` contract where a Server Component receives route params.

- [ ] **Step 6: Verify editing and recovery**

Run: `npm test`

Expected: PASS.

Run: `npm run lint`

Expected: no new errors.

- [ ] **Step 7: Commit**

```bash
git add features/desk/useNoteAutosave.ts features/desk/components/DeskLandingController.tsx features/desk/components/NoteWorkspaceController.tsx app/desk tests/note-autosave.test.mjs tests/desk-routes.test.mjs
git commit -m "feat: ship manual notes in Study Desk"
```

### Task 7: Replace Upload Navigation with Desk and Float the Desktop Sidebar

**Files:**
- Create: `lib/navigation/appNavigation.ts`
- Create: `components/navigation/DesktopSidebar.tsx`
- Modify: `components/BottomNav.tsx`
- Modify: `components/layout/WorkspaceShell.tsx`
- Modify: `components/Header.tsx`
- Modify: `app/template.tsx`
- Create: `tests/app-navigation.test.mjs`
- Create: `tests/workspace-shell.test.mjs`

**Interfaces:**
- Consumes: Functional Desk routes from Task 6.
- Produces: One shared five-item navigation model and responsive application shell.

- [ ] **Step 1: Write failing navigation-model tests**

Define expected order `Home, Desk, Library, Progress, Profile`. Assert exact active matching for each primary route; nested `/desk/:id`; legacy `/lesson/:id` and `/upload` as Desk aliases; `/settings` as Profile alias; and no false positive for paths such as `/homepage`.

- [ ] **Step 2: Run the navigation test and verify failure**

Run: `node --test --experimental-strip-types tests/app-navigation.test.mjs`

Expected: FAIL because the shared model does not exist.

- [ ] **Step 3: Implement the shared navigation model**

Export:

```ts
export type AppNavKey = 'home' | 'desk' | 'library' | 'progress' | 'profile';
export interface AppNavItem { key: AppNavKey; href: string; label: string; activePrefixes: readonly string[]; }
export const APP_NAV_ITEMS: readonly AppNavItem[];
export function isAppNavItemActive(item: AppNavItem, pathname: string): boolean;
```

- [ ] **Step 4: Extract and float the desktop sidebar**

Move `DesktopSidebar` out of `WorkspaceShell`. At `md` and above, position it with visible space on all four sides, rounded surface corners, a restrained shadow/border, the existing `/icon.png`, and the current Omnave palette. Update the main-content offset so laptop widths do not overlap or waste excessive space.

- [ ] **Step 5: Update mobile navigation and shell behavior**

Render both desktop and mobile navigation from `APP_NAV_ITEMS`; replace Upload with Desk; preserve mobile tap motion, safe-area padding, active states, and focus rings. Keep legacy lesson/upload routes operational and mark Desk active on them.

- [ ] **Step 6: Update Header and page transitions**

Add explicit Desk title/action behavior. Treat `/desk` as part of the Home–Library–Desk transition family. Add reduced-motion variants that preserve opacity feedback without translation.

- [ ] **Step 7: Verify navigation and responsive shell**

Run: `npm test && npm run lint && npm run build`

Expected: all tests pass and the Next.js production build succeeds.

Manually verify at approximately 390px, 768px, 1024px, and 1440px widths: no header overlap; mobile bottom navigation remains reachable; desktop sidebar floats; keyboard focus is visible; `/upload` and `/lesson/:id` still work; Desk is active for their compatibility period.

- [ ] **Step 8: Commit**

```bash
git add lib/navigation/appNavigation.ts components/navigation/DesktopSidebar.tsx components/BottomNav.tsx components/layout/WorkspaceShell.tsx components/Header.tsx app/template.tsx tests/app-navigation.test.mjs tests/workspace-shell.test.mjs
git commit -m "feat: make Study Desk the primary workspace"
```

### Task 8: Final Slice Verification and Handoff

**Files:**
- Modify only if verification reveals a defect in files owned by Tasks 1–7.
- Create: `docs/verification/study-desk-foundation-manual-notes.md`

**Interfaces:**
- Consumes: All previous tasks.
- Produces: Evidence that the first slice is safe to review and that later plans can build on its contracts.

- [ ] **Step 1: Run the complete automated suite**

Run: `npm test`

Expected: all tests pass.

Run: `npm run lint`

Expected: no new lint errors.

Run: `npm run build`

Expected: production build succeeds.

- [ ] **Step 2: Exercise the end-to-end manual-note flow**

Verify: sign in → Desk → New note → edit title/body → observe Saving/Saved → reload → content remains → disconnect → edit → local draft remains → reconnect → one retry saves → Library and Upload remain accessible → legacy lesson still opens.

- [ ] **Step 3: Exercise isolation and conflict behavior**

Verify: unauthenticated requests return `401`; a second account cannot read/update the first account's UUIDs; two-tab conflicting edits preserve the newest local draft and show conflict instead of silently overwriting.

- [ ] **Step 4: Record evidence and known deferrals**

Document commands, results, responsive checks, Supabase migration environment, and explicit deferrals: manual flashcards, manual quizzes, AnyDoc, AI generation, upload/lesson redirects, and real progress remain separate future plans.

- [ ] **Step 5: Commit**

```bash
git add docs/verification/study-desk-foundation-manual-notes.md
git commit -m "docs: verify Study Desk manual notes slice"
```

---

## Subsequent Plans

The original subsequent hosted slices were manual flashcards, manual quizzes, Library, and AnyDoc; their implementations and recorded progress remain in their dated plans. The execution order is now maintained in [tasks/plan.md](../../../tasks/plan.md) and [tasks/todo.md](../../../tasks/todo.md): local notes/startup, early model/packaging feasibility, local import/manual study, qualified local generation, portable materials/optional cloud assistance, opt-in sync/Progress, and release qualification. Do not treat hosted completion as offline completion or introduce bulk legacy migration.
