# Graph Report - omnave  (2026-10-21)

## Corpus Check
- cluster-only mode — file stats not available

## Summary
- 745 nodes · 1760 edges · 33 communities (28 shown, 5 thin omitted)
- Extraction: 99% EXTRACTED · 1% INFERRED · 0% AMBIGUOUS · INFERRED: 18 edges (avg confidence: 0.85)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `a272cb5b`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- UserContext.tsx
- next
- DeskPreviewClient.tsx
- ai-engine.ts
- NoteAutosaveController
- workspaceRouteHandlers.ts
- app/layout.tsx
- AuthModal.tsx
- orchestrator.ts
- ref_node_assert
- framer-motion
- useUserContext
- test_db.js
- lucide-react
- package.json
- dependencies
- compilerOptions
- AssessmentEngine.tsx
- ChatPanel.tsx
- [id]/page.tsx
- react
- manifest.json
- CommunityService
- devDependencies
- StaticInfoPage.tsx
- material-status.ts
- scripts
- eslint.config.mjs
- idea-refine.sh script
- tailwindcss
- postcss.config.mjs
- sw.js

## God Nodes (most connected - your core abstractions)
1. `react` - 55 edges
2. `next` - 50 edges
3. `lucide-react` - 34 edges
4. `useUserContext()` - 31 edges
5. `requireAuthenticatedUser()` - 26 edges
6. `NoteAutosaveController` - 25 edges
7. `framer-motion` - 25 edges
8. `supabaseServer` - 16 edges
9. `compilerOptions` - 16 edges
10. `apiError()` - 15 edges

## Surprising Connections (you probably didn't know these)
- `CommandPalette()` --calls--> `useUserContext()`  [EXTRACTED]
  components/CommandPalette.tsx → context/UserContext.tsx
- `OfflineBanner()` --calls--> `useNetworkStatus()`  [EXTRACTED]
  components/OfflineBanner.tsx → hooks/useNetworkStatus.ts
- `RootLayout()` --calls--> `UserProvider()`  [EXTRACTED]
  app/layout.tsx → context/UserContext.tsx
- `ProgressPage()` --calls--> `useProgressStats()`  [EXTRACTED]
  app/progress/page.tsx → hooks/useProgressStats.ts
- `HomePage()` --calls--> `getLocalDateString()`  [EXTRACTED]
  app/home/page.tsx → lib/gamification.ts

## Import Cycles
- None detected.

## Communities (33 total, 5 thin omitted)

### Community 0 - "UserContext.tsx"
Cohesion: 0.05
Nodes (58): OfflineBanner(), Lesson, Notification, QuizScore, User, UserContext, UserContextType, UserProvider() (+50 more)

### Community 1 - "next"
Cohesion: 0.09
Nodes (43): DELETE(), POST(), DELETE(), POST(), POST(), GET(), POST(), databaseMessage() (+35 more)

### Community 2 - "DeskPreviewClient.tsx"
Cohesion: 0.08
Nodes (43): DeskPage(), metadata, DeskPreviewClient(), INITIAL_NOTE_DATA, MOCK_RECENT_WORKSPACES, MOCK_WORKSPACE_DETAIL, DeskPreviewPage(), dynamic (+35 more)

### Community 3 - "ai-engine.ts"
Cohesion: 0.06
Nodes (50): GET, maxDuration, POST, PUT, AI_PROMPT_VERSION, AI_SCHEMA_VERSION, AssessmentBatch, assessmentSchema (+42 more)

### Community 4 - "NoteAutosaveController"
Cohesion: 0.13
Nodes (15): MarkdownNoteEditorProps, DeskEditorEvent, DeskEditorState, SaveNoteInput, createInitialEditorState(), DEFAULT_DEBOUNCE_MS, DRAFT_KEY_PREFIX, KeyValueStorage (+7 more)

### Community 5 - "workspaceRouteHandlers.ts"
Cohesion: 0.11
Nodes (31): GET, handlers, GET, handlers, POST, Authenticate, AuthenticatedWorkspaceRequest, createWorkspaceCollectionHandlers() (+23 more)

### Community 6 - "app/layout.tsx"
Cohesion: 0.10
Nodes (25): metadata, poppins, RootLayout(), viewport, Template(), BottomNav(), MotionLink, NavItem() (+17 more)

### Community 7 - "AuthModal.tsx"
Cohesion: 0.10
Nodes (20): AuthModal, LandingPage(), AuthAction, AuthModal(), AuthModalProps, AuthStep, getErrorMessage(), getFriendlyAuthError() (+12 more)

### Community 8 - "orchestrator.ts"
Cohesion: 0.16
Nodes (10): AI_CONFIG, GeminiServiceProvider, getAIProvider(), AILogger, AITimer, OrchestratorServiceProvider, PromptService, RetryService (+2 more)

### Community 9 - "ref_node_assert"
Cohesion: 0.10
Nodes (6): repoRoot, repoRoot, repoRoot, repoRoot, migrationsDir, repoRoot

### Community 10 - "framer-motion"
Cohesion: 0.21
Nodes (16): HomePage(), homeStaggerVariants, LibraryPage(), ProgressPage(), DeleteLessonDialog(), DeleteLessonDialogProps, TodaysGoal(), TodaysGoalProps (+8 more)

### Community 11 - "useUserContext"
Cohesion: 0.19
Nodes (14): UploadPage(), Header(), friendlyProcessingFailure(), ProcessingJob, UploadContext, UploadContextValue, UploadProvider(), UploadStatus (+6 more)

### Community 12 - "test_db.js"
Cohesion: 0.10
Nodes (14): { createClient }, envConfig, envPath, fs, path, supabase, dotenv, envText (+6 more)

### Community 13 - "lucide-react"
Cohesion: 0.20
Nodes (13): ProfilePage(), BusyAction, SettingsPage(), Skeleton(), ToastContext, ToastCtx, ToastItem, ToastKind (+5 more)

### Community 14 - "package.json"
Cohesion: 0.11
Nodes (18): name, private, type, version, @google/generative-ai, localforage, next-themes, openai (+10 more)

### Community 15 - "dependencies"
Cohesion: 0.11
Nodes (19): dependencies, framer-motion, @google/genai, @google/generative-ai, groq-sdk, inngest, localforage, lucide-react (+11 more)

### Community 16 - "compilerOptions"
Cohesion: 0.11
Nodes (18): compilerOptions, allowJs, esModuleInterop, incremental, isolatedModules, jsx, lib, module (+10 more)

### Community 17 - "AssessmentEngine.tsx"
Cohesion: 0.19
Nodes (14): AssessmentEngine, AssessmentEngineProps, AssessmentMode, AssessmentState, IdentificationInput, IdentificationInputProps, prepareScrambledAssessment(), shuffleArray() (+6 more)

### Community 18 - "ChatPanel.tsx"
Cohesion: 0.23
Nodes (12): SummaryTab, SummaryTabProps, ChatMessage, ChatPanel, ChatPanelProps, smartSuggestions, suggestionChips, MarkdownRenderer (+4 more)

### Community 19 - "[id]/page.tsx"
Cohesion: 0.22
Nodes (12): AssessmentEngine, ChatPanel, FlashcardEngine, LessonMaterial, LessonView(), SummaryTab, FlashcardEngine, FlashcardEngineProps (+4 more)

### Community 20 - "react"
Cohesion: 0.14
Nodes (8): supabase, ExamSetupProps, CommandPalette(), CommandPaletteProps, DeviceButton(), OnboardingInstallDrawer(), ViewState, react

### Community 21 - "manifest.json"
Cohesion: 0.17
Nodes (11): background_color, description, display, icons, id, name, orientation, scope (+3 more)

### Community 22 - "CommunityService"
Cohesion: 0.26
Nodes (4): ActivityItem, CommunityService, Learner, MOCK_LEARNERS

### Community 23 - "devDependencies"
Cohesion: 0.18
Nodes (11): devDependencies, eslint, eslint-config-next, supabase, tailwindcss, @tailwindcss/postcss, @types/node, @types/pdf-parse (+3 more)

### Community 24 - "StaticInfoPage.tsx"
Cohesion: 0.46
Nodes (4): PrivacyPage(), SupportPage(), TermsPage(), StaticInfoPage()

### Community 25 - "material-status.ts"
Cohesion: 0.33
Nodes (6): isTerminalMaterialStatus(), LEGACY_STATUS_MAP, MATERIAL_STATUSES, MaterialStatus, normalizeMaterialStatus(), TERMINAL_MATERIAL_STATUSES

### Community 26 - "scripts"
Cohesion: 0.33
Nodes (6): scripts, build, dev, lint, start, test

### Community 27 - "eslint.config.mjs"
Cohesion: 0.50
Nodes (3): eslintConfig, eslint, eslint-config-next

## Knowledge Gaps
- **11 isolated node(s):** `@google/generative-ai`, `pdf-parse`, `supabase`, `@tailwindcss/postcss`, `@types/localforage` (+6 more)
  These have ≤1 connection - possible missing edges. (Counts symbols only; 279 node(s) total have ≤1 connection when file, concept and rationale nodes are included.)
- **5 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `react` to `UserContext.tsx`, `DeskPreviewClient.tsx`, `NoteAutosaveController`, `app/layout.tsx`, `AuthModal.tsx`, `framer-motion`, `useUserContext`, `lucide-react`, `package.json`, `AssessmentEngine.tsx`, `ChatPanel.tsx`, `[id]/page.tsx`, `StaticInfoPage.tsx`?**
  _High betweenness centrality (0.221) - this node is a cross-community bridge._
- **Are the 3 inferred relationships involving `requireAuthenticatedUser()` (e.g. with `sources/[id]/route.ts` and `workspaces/[id]/route.ts`) actually correct?**
  _`requireAuthenticatedUser()` has 3 INFERRED edges - model-reasoned connections that need verification._
- **What connects `@google/generative-ai`, `pdf-parse`, `supabase` to the rest of the system?**
  _11 weakly-connected nodes found - possible documentation gaps or missing edges._
- **Should `UserContext.tsx` be split into smaller, more focused modules?**
  _Cohesion score 0.05194805194805195 - nodes in this community are weakly interconnected._
- **Why does `next` connect `next` to `DeskPreviewClient.tsx`, `app/layout.tsx`, `AuthModal.tsx`, `framer-motion`, `useUserContext`, `lucide-react`, `package.json`, `[id]/page.tsx`, `react`, `StaticInfoPage.tsx`?**
  _High betweenness centrality (0.220) - this node is a cross-community bridge._
- **Should `next` be split into smaller, more focused modules?**
  _Cohesion score 0.08691834942932397 - nodes in this community are weakly interconnected._
- **Why does `@supabase/supabase-js` connect `next` to `UserContext.tsx`, `react`, `test_db.js`, `package.json`?**
  _High betweenness centrality (0.074) - this node is a cross-community bridge._