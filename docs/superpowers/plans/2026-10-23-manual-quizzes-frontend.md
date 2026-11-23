# Manual Quizzes — Frontend Checkpoint Plan

> **Scope update — 2026-11-13:** Historical frontend checkpoint, not the current offline implementation plan. Preserve recorded tasks; reuse the question editor/attempt model under [the revised roadmap](../../../tasks/plan.md). Local saving, offline scoring, and qualified generation require their own new verification.

> **For agentic workers:** Use `superpowers:executing-plans` task-by-task. Do not commit; the user asked not to commit every change.

**Goal:** Let the learner create, edit, order, and take a manual quiz from the main Study Desk using mock-only state.

**Architecture:** Add a small pure quiz model, then a focused editor/attempt flow connected to the existing Desk landing and Quiz tab. Keep the legacy lesson quiz engine untouched; clearly label this checkpoint as preview-only and do not call Supabase.

**Tech Stack:** Existing Next.js 16 App Router, React, TypeScript, Tailwind, Node test runner; no new dependencies.

**Spec:** `docs/superpowers/specs/2026-10-23-manual-quizzes-design.md`

## Global Constraints

- Follow `AGENTS.md`, `docs/product/PRODUCT_RULES.md`, `docs/design/DESIGN_SYSTEM.md`, and `docs/engineering/ENGINEERING_RULES.md`.
- Manual work executes zero LLM calls and consumes zero AI credits.
- Keep the light-only Omnave design, keyboard access, visible focus, mobile 44×44px controls, reduced-motion behavior, and responsive breakpoints.
- Preserve all existing dirty and untracked work; do not commit, install dependencies, alter database migrations, or contact hosted Supabase.
- Follow the spec's short-answer self-check decision; do not infer correctness from answer-string matching.

## Review Focus

1. Empty/partial questions must not be preview-saved — model validation tests require a title, at least one complete question, and valid answers.
2. Multiple-choice questions need at least two non-empty options and one selected correct option — validation test covers missing and incomplete options.
3. Type changes must not accidentally score stale option data — model scoring tests cover all three supported types.
4. Short-answer correctness is learner-selected after reveal — score test verifies no automatic string comparison.
5. Reordering at either boundary must preserve each question's content and order — move test covers first/last and invalid indexes.

---

### Task 1: Define and test the manual quiz model

**Files:**
- Create: `features/desk/quizzes/model.ts`
- Test: `tests/manual-quizzes.test.mjs`

**Interfaces:**
- `ManualQuizQuestion = { id: string; type: ManualQuizQuestionType; prompt: string; options: string[]; correctAnswer: string; explanation: string; difficulty: ManualQuizDifficulty }`.
- `ManualQuiz = { id: string; title: string; questions: ManualQuizQuestion[] }`.
- `ManualQuizResult = { correct: number; total: number; autoScored: number; selfScored: number }`.
- `validateManualQuiz(quiz: ManualQuiz): string | null`, `moveManualQuizQuestion(questions: ManualQuizQuestion[], fromIndex: number, toIndex: number): ManualQuizQuestion[]`, and `scoreManualQuiz(quiz: ManualQuiz, answers: Record<string, string>, selfGrades: Record<string, boolean>): ManualQuizResult`.
- Question types: `multiple-choice`, `true-false`, `short-answer`; difficulty: `easy`, `moderate`, `hard`.
- Multiple choice requires at least two non-empty options and one correct option; true/false uses the fixed values `true` and `false`; short answer requires a non-empty expected answer and a learner self-grade during an attempt.

- [ ] Write `manual quiz validation rejects empty titles and incomplete questions`, `multiple-choice validation requires two options and a selected answer`, `question reorder preserves content and ignores invalid indexes`, and `quiz scoring auto-scores objective answers but uses self-grades for short answers` in `tests/manual-quizzes.test.mjs`.
- [ ] Run `node --test tests/manual-quizzes.test.mjs`; confirm failures are due to missing model exports.
- [ ] Implement the minimum model functions to satisfy those tests.
- [ ] Re-run the focused test; confirm all cases pass.

### Task 2: Connect the manual quiz flow to the main Desk

**Files:**
- Create: `features/desk/components/ManualQuizFlow.tsx` (mode/state coordinator)
- Create: `features/desk/components/ManualQuizEditor.tsx` (question authoring)
- Create: `features/desk/components/ManualQuizAttempt.tsx` (attempt and result)
- Modify: `features/desk/components/DeskLanding.tsx`
- Modify: `features/desk/components/DeskLandingController.tsx`
- Modify: `features/desk/components/DeskWorkspace.tsx`
- Modify: `features/desk/components/NoteWorkspaceController.tsx`
- Test: manual interaction check in the existing local app; model tests from Task 1 cover validation, order, and scoring.

**Interfaces:**
- Consumes the Task 1 quiz types, validation, ordering, and result functions.
- `ManualQuizFlow({ onBack }: { onBack?: () => void })` owns its editor/attempt state and makes no network request.
- `DeskWorkspace` accepts `quiz?: React.ReactNode` and keeps it mounted while hidden on inactive tabs so switching tabs does not discard this in-memory draft.
- Desk landing's **New practice quiz** action opens the flow; a note workspace's Quiz tab provides the same manual create/take flow.

- [ ] Make **New practice quiz** keyboard-operable and open the manual quiz editor from `/desk`.
- [ ] Implement editable title, question type/content, choices/correct answer, explanation, difficulty, add/delete/reorder, required-field feedback, and the clear status **Preview only — not saved to your account**; leaving Desk resets the mock quiz.
- [ ] Implement one-question-at-a-time quiz attempts: MC/TF auto-score, short answer reveals the expected answer and asks the learner to self-grade, then show a result that distinguishes those score sources.
- [ ] Wire the Quiz tab to the same flow without changing the existing note, flashcard, upload, or lesson-quiz behavior.
- [ ] Manually verify create/edit/order/take/finish and leaving a draft at 320px, 768px, 1024px, and 1440px; check keyboard focus and reduced motion.
- [ ] Run `npm test`, `npm run lint`, and `npm run build`; report any pre-existing failures separately.

**Frontend checkpoint boundary:** No account persistence, backend routes, SQL, production migration, or migration-history repair. Those belong to a later backend phase after the learner reviews this main-Dashboard flow.
