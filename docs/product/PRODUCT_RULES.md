# Omnave Product Rules

**Specification Reference:** [docs/superpowers/specs/2026-10-21-omnave-study-desk-design.md](../superpowers/specs/2026-10-21-omnave-study-desk-design.md)

**Revised:** 2026-11-13. Execution order and current status live in [the implementation roadmap](../../tasks/plan.md) and [its checklist](../../tasks/todo.md).

## 1. Product Promise

> You stay in control. Omnave removes the repetitive work.

Omnave is a user-controlled study workspace with a local working Library. Learners create, edit, organize, and study without requiring a model or an active cloud login. Optional local AI generates requested drafts on qualified devices; optional cloud AI generates selected materials online that can then be saved and studied offline. Android is an installed app target; Apple and laptops use the PWA first. These are target behaviors, not a statement that the current hosted build already works fully offline.

## 2. Core Governance Principles

1. **User Control First:** Nothing generates automatically. Uploading a file or creating a note never triggers an AI pipeline or consumes credits.
2. **Manual Work is Complete Work:** A manual note, flashcard deck, or quiz is a first-class, complete study artifact—not an incomplete input waiting for AI.
3. **No Hidden Costs:** Manual note creation, editing, reading, organizing, and conversion consume zero AI credits and execute no LLM calls.
4. **Explicit AI Generation:** Every AI operation requires explicit source selection, settings, execution location, and confirmation. Cloud requests show the exact credit quote; local requests consume zero cloud AI credits and disclose model/storage requirements. Never silently switch local generation to cloud.
5. **Preserve Originals:** Uploaded original files remain immutable; learners work in an editable Markdown copy.
6. **Inspectable Sources:** AI artifacts always link back to the exact source note or document version that generated them.
7. **Study Activity Over Generation:** Learner progress reflects real study sessions, reviews, and recall attempts, not the volume of generated content.
8. **Local Saving First:** A successful save means the device has durably stored the work. Cloud sync/backup is separately opt-in. Cloud AI does not automatically upload or synchronize the whole Library.
9. **Offline Study Without a Model:** Accepted cards, quizzes, summaries, sources, required assets, and study activity remain usable after disconnection. Only show **Available offline** after the full local save/download succeeds. Supported scoring and review require no inference; free-text answers may use explicit self-grading.
10. **Bounded Offline Generation:** Rules handle supported templates; local LLMs handle only evaluated tasks. Generation creates editable drafts and never fabricates items to reach a requested quantity. Model availability does not imply that every online feature works offline.
11. **Portable Materials:** A learner can generate on a laptop, explicitly transfer selected materials to a phone, and review without installing the generating model. Export/import comes before automatic sync; neither may overwrite newer local edits.
12. **Protect the Local Library:** Model removal, expired cloud sessions, and sign-out must not erase study materials as though they were a disposable cache. Provide export/restore and explain PWA storage limitations.

## 3. Standard Information Architecture

The permanent navigation structure is:
`Home · Desk · Library · Progress · Profile`

- **Home:** Resumes active study context and provides quick actions.
- **Desk:** Primary workspace providing five consistent tool tabs: `Source/Note · Summary · Flashcards · Quiz · Tutor`.
- **Library:** Unified repository for finding and organizing all study artifacts.
- **Progress:** Tracks authentic learning activity, recall metrics, and study streaks.
- **Profile:** Account management, study preferences, local-model downloads, device storage/export, optional sync/backup, and cloud AI credit balances.
